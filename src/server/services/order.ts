import { TRPCError } from "@trpc/server";
import type { PaymentStatus, Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateOrderNo } from "@/lib/utils";
import { createPromptPayQr } from "@/lib/promptpay";
import { postWalletTx, releasePending } from "./wallet";

/** ค่าส่งต่อร้าน (สตางค์) — เฟสถัดไปคำนวณตามโซน/น้ำหนัก */
export const SHIPPING_FEE_PER_SHOP = 4000;
/** อัตราค่าคอมมิชชั่นเริ่มต้น ถ้าไม่ได้ตั้ง CommissionRule */
const DEFAULT_COMMISSION_PCT = 10;

async function getCommissionRate(db: PrismaClient | Prisma.TransactionClient) {
  const rule = await db.commissionRule.findFirst({
    where: { scope: "GLOBAL", isActive: true },
    orderBy: { createdAt: "desc" },
  });
  return rule?.ratePct ?? DEFAULT_COMMISSION_PCT;
}

async function getNumberSetting(
  db: PrismaClient | Prisma.TransactionClient,
  key: string,
  fallback: number,
) {
  const setting = await db.setting.findUnique({ where: { key } });
  const value = Number(setting?.value ?? fallback);
  return Number.isFinite(value) ? value : fallback;
}

const DAY_MS = 24 * 60 * 60 * 1000;

type PayoutReleaseResult = {
  released: boolean;
  holdDays: number;
  releaseAt?: Date;
  reason?: "NOT_FOUND" | "NOT_COMPLETED" | "ALREADY_RELEASED" | "NO_PAYOUT" | "MISSING_DELIVERED_AT" | "NOT_DUE";
};

export async function releaseDuePayoutForSubOrder(
  tx: Prisma.TransactionClient,
  subOrderId: string,
  now = new Date(),
): Promise<PayoutReleaseResult> {
  const holdDays = await getNumberSetting(tx, "payout_hold_days", 0);
  const subOrder = await tx.subOrder.findUnique({
    where: { id: subOrderId },
    select: {
      id: true,
      shopId: true,
      status: true,
      payoutAmount: true,
      payoutReleased: true,
      shipment: { select: { deliveredAt: true } },
    },
  });

  if (!subOrder) return { released: false, holdDays, reason: "NOT_FOUND" };
  if (subOrder.status !== "COMPLETED") return { released: false, holdDays, reason: "NOT_COMPLETED" };
  if (subOrder.payoutReleased) return { released: false, holdDays, reason: "ALREADY_RELEASED" };
  if (subOrder.payoutAmount <= 0) return { released: false, holdDays, reason: "NO_PAYOUT" };
  if (!subOrder.shipment?.deliveredAt) {
    return { released: false, holdDays, reason: "MISSING_DELIVERED_AT" };
  }

  const releaseAt = new Date(subOrder.shipment.deliveredAt.getTime() + holdDays * DAY_MS);
  if (releaseAt.getTime() > now.getTime()) {
    return { released: false, holdDays, releaseAt, reason: "NOT_DUE" };
  }

  const locked = await tx.subOrder.updateMany({
    where: {
      id: subOrder.id,
      status: "COMPLETED",
      payoutReleased: false,
      payoutAmount: { gt: 0 },
    },
    data: { payoutReleased: true },
  });
  if (locked.count === 0) {
    return { released: false, holdDays, releaseAt, reason: "ALREADY_RELEASED" };
  }

  const wallet = await tx.wallet.upsert({
    where: { shopId: subOrder.shopId },
    update: {},
    create: { shopId: subOrder.shopId },
  });
  await releasePending(tx, wallet.id, subOrder.payoutAmount, subOrder.id);

  return { released: true, holdDays, releaseAt };
}

export async function releaseDuePayouts(now = new Date()) {
  const holdDays = await getNumberSetting(prisma, "payout_hold_days", 0);
  const dueBefore = new Date(now.getTime() - holdDays * DAY_MS);
  const candidates = await prisma.subOrder.findMany({
    where: {
      status: "COMPLETED",
      payoutReleased: false,
      payoutAmount: { gt: 0 },
      shipment: { deliveredAt: { lte: dueBefore } },
    },
    take: 100,
    select: { id: true },
  });

  let released = 0;
  for (const candidate of candidates) {
    const result = await prisma.$transaction((tx) =>
      releaseDuePayoutForSubOrder(tx, candidate.id, now),
    );
    if (result.released) released += 1;
  }

  return { released, scanned: candidates.length, holdDays };
}

type ShipInput = { recipient: string; phone: string; address: string };
type CheckoutAdjustments = {
  couponCode?: string;
  pointUse?: number;
};
type CreateOrderInput = ShipInput &
  CheckoutAdjustments & {
    addressId?: string;
  };

type CancelOrderOptions = {
  actorId?: string;
  reason: "CUSTOMER_CANCEL" | "ADMIN_CANCEL" | "EXPIRED_UNPAID";
  note?: string;
};

async function getCartTotals(db: PrismaClient | Prisma.TransactionClient, userId: string) {
  const cart = await db.cart.findFirst({ where: { userId } });
  const items = cart
    ? await db.cartItem.findMany({
        where: { cartId: cart.id },
        include: {
          product: {
            include: {
              shop: { select: { status: true } },
              variants: { select: { id: true } },
            },
          },
          variant: true,
        },
      })
    : [];

  if (!cart || items.length === 0) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "ตะกร้าว่างเปล่า" });
  }

  const groups = new Map<string, typeof items>();
  for (const it of items) {
    if (it.product.status !== "ACTIVE" || it.product.shop.status !== "APPROVED") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `สินค้า "${it.product.name}" ยังไม่พร้อมขาย`,
      });
    }
    if (it.product.variants.length > 0 && !it.variant) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `กรุณาเลือกตัวเลือกของสินค้า "${it.product.name}"`,
      });
    }

    const sid = it.product.shopId;
    if (!groups.has(sid)) groups.set(sid, []);
    groups.get(sid)!.push(it);
  }

  let subtotal = 0;
  for (const it of items) {
    const unit = it.variant?.price ?? it.product.basePrice;
    subtotal += unit * it.quantity;
  }

  return {
    cart,
    items,
    groups,
    subtotal,
    shippingFee: groups.size * SHIPPING_FEE_PER_SHOP,
  };
}

async function resolveShippingSnapshot(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
  input: CreateOrderInput,
): Promise<ShipInput> {
  if (!input.addressId) return input;

  const address = await db.address.findFirst({
    where: { id: input.addressId, userId },
    include: { zone: { select: { name: true } } },
  });
  if (!address) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "ไม่พบที่อยู่จัดส่งที่เลือก" });
  }

  const addressText = [
    address.line1,
    address.subdistrict,
    address.zone?.name,
    address.postcode,
  ].filter(Boolean).join(" ");

  return {
    recipient: address.recipient,
    phone: address.phone,
    address: addressText,
  };
}

async function calculateCheckoutAdjustments(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
  input: CheckoutAdjustments,
  totals: { subtotal: number; shippingFee: number },
) {
  const now = new Date();
  const grossTotal = totals.subtotal + totals.shippingFee;
  const couponCode = input.couponCode?.trim().toUpperCase();
  let couponDiscount = 0;
  let coupon:
    | {
        id: string;
        code: string;
        type: string;
        value: number;
      }
    | null = null;

  if (couponCode) {
    const found = await db.coupon.findUnique({ where: { code: couponCode } });
    if (
      !found ||
      !found.isActive ||
      found.startsAt > now ||
      found.endsAt < now ||
      found.minSpend > totals.subtotal ||
      (found.quota !== null && found.usedCount >= found.quota)
    ) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "คูปองนี้ใช้ไม่ได้หรือหมดอายุแล้ว" });
    }

    if (found.type === "FREE_SHIPPING") {
      couponDiscount = totals.shippingFee;
    } else if (found.type === "PERCENT") {
      couponDiscount = Math.round((totals.subtotal * found.value) / 100);
      if (found.maxDiscount) couponDiscount = Math.min(couponDiscount, found.maxDiscount);
    } else {
      couponDiscount = found.value;
    }
    couponDiscount = Math.min(couponDiscount, Math.max(0, grossTotal - 100));
    coupon = {
      id: found.id,
      code: found.code,
      type: found.type,
      value: found.value,
    };
  }

  const pointAccount = await db.pointAccount.findUnique({
    where: { userId },
    select: { id: true, balance: true },
  });
  const requestedPoints = Math.max(0, Math.floor(input.pointUse ?? 0));
  if (requestedPoints > (pointAccount?.balance ?? 0)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "แต้มสะสมไม่เพียงพอ" });
  }
  const maxPointDiscount = Math.max(0, grossTotal - couponDiscount - 100);
  const pointUse = Math.min(requestedPoints, Math.floor(maxPointDiscount / 100));
  const pointDiscount = pointUse * 100;

  return {
    coupon,
    couponDiscount,
    pointAccount,
    pointUse,
    pointDiscount,
    discount: couponDiscount + pointDiscount,
    grandTotal: grossTotal - couponDiscount - pointDiscount,
    pointBalance: pointAccount?.balance ?? 0,
  };
}

export async function getCheckoutSummary(userId: string, input: CheckoutAdjustments = {}) {
  const totals = await getCartTotals(prisma, userId);
  const adjustments = await calculateCheckoutAdjustments(prisma, userId, input, totals);

  return {
    subtotal: totals.subtotal,
    shippingFee: totals.shippingFee,
    couponDiscount: adjustments.couponDiscount,
    pointDiscount: adjustments.pointDiscount,
    discount: adjustments.discount,
    pointUse: adjustments.pointUse,
    pointBalance: adjustments.pointBalance,
    grandTotal: adjustments.grandTotal,
    coupon: adjustments.coupon,
  };
}

/**
 * สร้างคำสั่งซื้อจากตะกร้า — แยก SubOrder ตามร้าน, สร้าง Payment + QR PromptPay
 */
export async function createOrderFromCart(userId: string, input: CreateOrderInput) {
  const order = await prisma.$transaction(async (tx) => {
    const { cart, items, groups, subtotal, shippingFee } = await getCartTotals(tx, userId);
    const ship = await resolveShippingSnapshot(tx, userId, input);
    const adjustments = await calculateCheckoutAdjustments(tx, userId, input, {
      subtotal,
      shippingFee,
    });
    const { grandTotal } = adjustments;
    const { payload } = await createPromptPayQr(grandTotal);

    for (const it of items) {
      const beforeStock = it.variantId
        ? await tx.productVariant.findUniqueOrThrow({
            where: { id: it.variantId },
            select: { stock: true },
          })
        : await tx.product.findUniqueOrThrow({
            where: { id: it.productId },
            select: { stock: true },
          });

      const result = it.variantId
        ? await tx.productVariant.updateMany({
            where: { id: it.variantId, stock: { gte: it.quantity } },
            data: { stock: { decrement: it.quantity } },
          })
        : await tx.product.updateMany({
            where: { id: it.productId, stock: { gte: it.quantity } },
            data: { stock: { decrement: it.quantity } },
          });
      if (result.count === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `สินค้า "${it.product.name}" ในสต็อกไม่เพียงพอ`,
        });
      }
      await tx.inventoryMovement.create({
        data: {
          productId: it.productId,
          variantId: it.variantId,
          type: "SALE",
          quantity: -it.quantity,
          balanceAfter: beforeStock.stock - it.quantity,
          actorId: userId,
          note: "ตัด stock จากการสร้างคำสั่งซื้อ",
        },
      });
    }

    const created = await tx.order.create({
      data: {
        orderNo: generateOrderNo(),
        userId,
        subtotal,
        shippingFee,
        discount: adjustments.discount,
        pointUsed: adjustments.pointUse,
        grandTotal,
        shipRecipient: ship.recipient,
        shipPhone: ship.phone,
        shipAddress: ship.address,
        subOrders: {
          create: [...groups.entries()].map(([shopId, list]) => {
            const sub = list.reduce(
              (s, it) =>
                s + (it.variant?.price ?? it.product.basePrice) * it.quantity,
              0,
            );
            return {
              shopId,
              subtotal: sub,
              shippingFee: SHIPPING_FEE_PER_SHOP,
              items: {
                create: list.map((it) => ({
                  productId: it.productId,
                  variantId: it.variantId,
                  productName: it.product.name,
                  unitPrice: it.variant?.price ?? it.product.basePrice,
                  quantity: it.quantity,
                  sourceClipId: it.sourceClipId,
                  sourceLiveId: it.sourceLiveId,
                })),
              },
            };
          }),
        },
      },
    });

    await tx.payment.create({
      data: { orderId: created.id, amount: grandTotal, promptpayQr: payload },
    });

    if (adjustments.coupon) {
      await tx.coupon.update({
        where: { id: adjustments.coupon.id },
        data: { usedCount: { increment: 1 } },
      });
    }

    if (adjustments.pointUse > 0) {
      if (!adjustments.pointAccount) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "ไม่พบบัญชีแต้มสะสม" });
      }
      const updated = await tx.pointAccount.updateMany({
        where: { id: adjustments.pointAccount.id, balance: { gte: adjustments.pointUse } },
        data: { balance: { decrement: adjustments.pointUse } },
      });
      if (updated.count === 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "แต้มสะสมไม่เพียงพอ" });
      }
      await tx.pointTransaction.create({
        data: {
          accountId: adjustments.pointAccount.id,
          amount: -adjustments.pointUse,
          reason: "REDEEM",
          refId: created.id,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "ORDER_CREATED",
        entity: "Order",
        entityId: created.id,
        detail: {
          orderNo: created.orderNo,
          couponId: adjustments.coupon?.id,
          couponCode: adjustments.coupon?.code,
          couponDiscount: adjustments.couponDiscount,
          pointUsed: adjustments.pointUse,
          grandTotal,
        },
      },
    });

    // ล้างตะกร้า
    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    return created;
  });

  return order;
}

async function restoreOrderHold(
  tx: Prisma.TransactionClient,
  order: Prisma.OrderGetPayload<{
    include: {
      payment: true;
      subOrders: { include: { items: true } };
    };
  }>,
  opts: CancelOrderOptions,
) {
  if (order.payment?.status === "CONFIRMED") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "ออเดอร์ที่ชำระเงินยืนยันแล้วต้องทำรายการคืนเงิน ไม่สามารถยกเลิกแบบคืน stock ตรงนี้ได้",
    });
  }
  if (["CANCELLED", "REFUNDED", "COMPLETED"].includes(order.status)) {
    return order;
  }

  for (const subOrder of order.subOrders) {
    for (const item of subOrder.items) {
      const updated = item.variantId
        ? await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
            select: { stock: true },
          })
        : await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
            select: { stock: true },
          });

      await tx.inventoryMovement.create({
        data: {
          productId: item.productId,
          variantId: item.variantId,
          type: "RETURN",
          quantity: item.quantity,
          balanceAfter: updated.stock,
          actorId: opts.actorId ?? order.userId,
          note: opts.note ?? `คืน stock จากการยกเลิกออเดอร์ ${order.orderNo}`,
        },
      });
    }
  }

  if (order.pointUsed > 0) {
    const pointAccount = await tx.pointAccount.upsert({
      where: { userId: order.userId },
      update: { balance: { increment: order.pointUsed } },
      create: { userId: order.userId, balance: order.pointUsed, lifetime: 0 },
    });
    await tx.pointTransaction.create({
      data: {
        accountId: pointAccount.id,
        amount: order.pointUsed,
        reason: "REDEEM_REFUND",
        refId: order.id,
      },
    });
  }

  const createLog = await tx.auditLog.findFirst({
    where: { entity: "Order", entityId: order.id, action: "ORDER_CREATED" },
    orderBy: { createdAt: "asc" },
  });
  const detail =
    createLog?.detail && typeof createLog.detail === "object" && !Array.isArray(createLog.detail)
      ? createLog.detail
      : null;
  const couponId = typeof detail?.couponId === "string" ? detail.couponId : null;
  if (couponId) {
    await tx.coupon.updateMany({
      where: { id: couponId, usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });
  }

  await tx.order.update({
    where: { id: order.id },
    data: { status: "CANCELLED" },
  });
  await tx.subOrder.updateMany({
    where: { orderId: order.id },
    data: { status: "CANCELLED" },
  });
  if (order.payment) {
    await tx.payment.update({
      where: { id: order.payment.id },
      data: { status: "REJECTED" },
    });
  }

  await tx.auditLog.create({
    data: {
      actorId: opts.actorId,
      action: opts.reason,
      entity: "Order",
      entityId: order.id,
      detail: {
        orderNo: order.orderNo,
        restoredItems: order.subOrders.reduce((sum, subOrder) => sum + subOrder.items.length, 0),
        pointRestored: order.pointUsed,
        couponRestored: couponId,
        note: opts.note,
      },
    },
  });

  return tx.order.findUniqueOrThrow({
    where: { id: order.id },
    include: { payment: true },
  });
}

export async function cancelUnpaidOrder(
  orderId: string,
  opts: CancelOrderOptions,
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        payment: true,
        subOrders: { include: { items: true } },
      },
    });
    return restoreOrderHold(tx, order, opts);
  });
}

export async function expireUnpaidOrders(now = new Date()) {
  const ttlMinutes = await getNumberSetting(prisma, "unpaid_order_ttl_minutes", 60);
  const expiresBefore = new Date(now.getTime() - ttlMinutes * 60_000);
  const candidates = await prisma.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      createdAt: { lt: expiresBefore },
      payment: { status: { in: ["AWAITING_SLIP", "REJECTED"] } },
    },
    take: 50,
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  let expired = 0;
  for (const candidate of candidates) {
    await cancelUnpaidOrder(candidate.id, {
      reason: "EXPIRED_UNPAID",
      note: `หมดเวลาชำระเงิน ${ttlMinutes} นาที`,
    });
    expired += 1;
  }

  return { expired, ttlMinutes };
}

/**
 * แอดมินยืนยันการชำระเงิน — อัปเดตสถานะ + เข้าเงิน (pending) ให้ร้านค้า
 */
export async function confirmPayment(
  paymentId: string,
  adminId: string,
  options?: { allowedStatuses?: PaymentStatus[] },
) {
  const allowedStatuses = options?.allowedStatuses ?? ["UNDER_REVIEW"];
  await prisma.$transaction(async (tx) => {
    const locked = await tx.payment.updateMany({
      where: { id: paymentId, status: { in: allowedStatuses } },
      data: { status: "CONFIRMED", confirmedAt: new Date(), confirmedBy: adminId },
    });
    if (locked.count === 0) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "รายการนี้ไม่อยู่ในสถานะรอตรวจสอบหรือถูกดำเนินการแล้ว",
      });
    }

    const payment = await tx.payment.findUniqueOrThrow({
      where: { id: paymentId },
      include: {
        order: {
          include: {
            subOrders: {
              include: {
                items: { select: { productId: true, quantity: true } },
                shop: { select: { name: true, ownerId: true } },
              },
            },
          },
        },
      },
    });
    const ratePct = await getCommissionRate(tx);
    const pointEarnPer100 = await getNumberSetting(tx, "point_earn_per_100", 1);

    await tx.order.update({
      where: { id: payment.orderId },
      data: { status: "PAID" },
    });

    for (const sub of payment.order.subOrders) {
      const base = sub.subtotal + sub.shippingFee;
      const commission = Math.round((sub.subtotal * ratePct) / 100);
      const payout = base - commission;

      await tx.subOrder.update({
        where: { id: sub.id },
        data: { status: "PAID", commission, payoutAmount: payout },
      });

      // สร้างกระเป๋าร้านถ้ายังไม่มี แล้วเข้าเงินเป็นยอดรอปล่อย
      const wallet = await tx.wallet.upsert({
        where: { shopId: sub.shopId },
        update: {},
        create: { shopId: sub.shopId },
      });
      await postWalletTx(tx, {
        walletId: wallet.id,
        type: "SALE_INCOME",
        amount: payout,
        target: "pending",
        refType: "SubOrder",
        refId: sub.id,
        note: `รายได้จากออเดอร์ ${payment.order.orderNo}`,
      });

      await tx.notification.create({
        data: {
          userId: sub.shop.ownerId,
          title: "มีออเดอร์ที่ชำระเงินแล้ว",
          body: `ออเดอร์ ${payment.order.orderNo} พร้อมให้ร้าน ${sub.shop.name} จัดส่ง`,
          iconName: "PackageCheck",
          link: "/seller/orders",
        },
      });
    }

    const soldByProduct = new Map<string, number>();
    for (const sub of payment.order.subOrders) {
      for (const item of sub.items) {
        soldByProduct.set(
          item.productId,
          (soldByProduct.get(item.productId) ?? 0) + item.quantity,
        );
      }
    }
    for (const [productId, quantity] of soldByProduct) {
      await tx.product.update({
        where: { id: productId },
        data: { soldCount: { increment: quantity } },
      });
    }

    const earnPoints = Math.max(0, Math.floor((payment.order.grandTotal / 10000) * pointEarnPer100));
    if (earnPoints > 0) {
      const pointAccount = await tx.pointAccount.upsert({
        where: { userId: payment.order.userId },
        update: {
          balance: { increment: earnPoints },
          lifetime: { increment: earnPoints },
        },
        create: {
          userId: payment.order.userId,
          balance: earnPoints,
          lifetime: earnPoints,
        },
      });
      await tx.pointTransaction.create({
        data: {
          accountId: pointAccount.id,
          amount: earnPoints,
          reason: "PURCHASE",
          refId: payment.orderId,
        },
      });
    }

    await tx.notification.create({
      data: {
        userId: payment.order.userId,
        title: "ยืนยันการชำระเงินแล้ว",
        body: `ออเดอร์ ${payment.order.orderNo} ชำระเงินเรียบร้อย ร้านค้าจะเริ่มจัดเตรียมสินค้า`,
        iconName: "CheckCircle2",
        link: `/order/${payment.order.id}`,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "CONFIRM_PAYMENT",
        entity: "Payment",
        entityId: paymentId,
        detail: {
          orderNo: payment.order.orderNo,
          soldProducts: soldByProduct.size,
          soldQuantity: Array.from(soldByProduct.values()).reduce((sum, quantity) => sum + quantity, 0),
        },
      },
    });
  });
}
