import { z } from "zod";
import { TRPCError } from "@trpc/server";
import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { router, adminProcedure } from "@/server/trpc";
import {
  cancelUnpaidOrder,
  confirmPayment,
  expireUnpaidOrders,
  releaseDuePayoutForSubOrder,
} from "@/server/services/order";
import { postWalletTx } from "@/server/services/wallet";

function slugify(s: string) {
  return (
    s.trim().replace(/\s+/g, "-").toLowerCase() +
    "-" +
    Math.random().toString(36).slice(2, 6)
  );
}

const productStatusSchema = z.enum(["DRAFT", "ACTIVE", "HIDDEN", "OUT_OF_STOCK"]);
const productApprovalStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);
const orderStatusSchema = z.enum([
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
]);
const paymentStatusSchema = z.enum([
  "AWAITING_SLIP",
  "UNDER_REVIEW",
  "CONFIRMED",
  "REJECTED",
]);
const imageFilterSchema = z.enum(["ALL", "WITH_IMAGE", "WITHOUT_IMAGE"]);
const shopStatusFilterSchema = z.enum([
  "ALL",
  "PENDING",
  "APPROVED",
  "SUSPENDED",
  "REJECTED",
]);
const shopStatusSchema = z.enum(["PENDING", "APPROVED", "SUSPENDED", "REJECTED"]);
const withdrawalStatusFilterSchema = z.enum([
  "ALL",
  "REQUESTED",
  "APPROVED",
  "PAID",
  "REJECTED",
]);
const settingDefinitions = {
  promptpay_account_name: { type: "string" },
  point_earn_per_100: { type: "number", min: 0, max: 1000 },
  payout_hold_days: { type: "number", min: 0, max: 365 },
  unpaid_order_ttl_minutes: { type: "number", min: 5, max: 10080 },
  referral_reward_point: { type: "number", min: 0, max: 100000 },
} as const;
type SettingKey = keyof typeof settingDefinitions;

function normalizeSettingValue(key: string, value: string) {
  const definition = settingDefinitions[key as SettingKey];
  if (!definition) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "ไม่รองรับคีย์ตั้งค่านี้" });
  }
  if (definition.type === "string") {
    return value.trim();
  }
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "ค่าตั้งค่านี้ต้องเป็นตัวเลข" });
  }
  if (numberValue < definition.min || numberValue > definition.max) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `ค่าต้องอยู่ระหว่าง ${definition.min} ถึง ${definition.max}`,
    });
  }
  return numberValue;
}

const productVariantSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1),
  sku: z.string().trim().optional(),
  costPrice: z.number().int().min(0).optional(),
  price: z.number().int().min(1),
  listPrice: z.number().int().min(0).optional(),
  taxRatePct: z.number().min(0).max(100).optional(),
  stock: z.number().int().min(0),
});

const productImageSchema = z.object({
  id: z.string().optional(),
  url: z.string().trim().min(1),
  sortOrder: z.number().int().min(0).optional(),
  isCover: z.boolean().optional(),
});

const productAttributeSchema = z.object({
  id: z.string().optional(),
  definitionId: z.string().optional(),
  name: z.string().trim().min(1),
  value: z.string().trim().min(1),
});

const productFormSchema = z.object({
  name: z.string().trim().min(2),
  sku: z.string().trim().optional(),
  barcode: z.string().trim().optional(),
  gtin: z.string().trim().optional(),
  brand: z.string().trim().optional(),
  model: z.string().trim().optional(),
  unit: z.string().trim().min(1).default("ชิ้น"),
  slug: z.string().trim().optional(),
  seoTitle: z.string().trim().optional(),
  seoDescription: z.string().trim().optional(),
  weightGram: z.number().int().min(0).optional(),
  lengthCm: z.number().min(0).optional(),
  widthCm: z.number().min(0).optional(),
  heightCm: z.number().min(0).optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  publishStartsAt: z.coerce.date().optional(),
  publishEndsAt: z.coerce.date().optional(),
  approvalStatus: productApprovalStatusSchema.optional(),
  shopId: z.string().min(1),
  categoryId: z.string().min(1),
  description: z.string().trim().min(1),
  basePrice: z.number().int().min(1),
  stock: z.number().int().min(0).optional(),
  costPrice: z.number().int().min(0).optional(),
  listPrice: z.number().int().min(0).optional(),
  taxRatePct: z.number().min(0).max(100).optional(),
  discountType: z.enum(["PERCENT", "FIXED"]).optional(),
  discountValue: z.number().int().min(0).optional(),
  discountStartsAt: z.coerce.date().optional(),
  discountEndsAt: z.coerce.date().optional(),
  imageUrl: z.string().trim().optional(),
  images: z.array(productImageSchema).max(20).optional(),
  status: productStatusSchema,
  variants: z.array(productVariantSchema).max(50).optional(),
  attributes: z.array(productAttributeSchema).max(50).optional(),
});

const productCsvRowSchema = z.object({
  name: z.string().trim().min(2),
  shopId: z.string().min(1),
  categoryId: z.string().min(1),
  description: z.string().trim().optional(),
  basePrice: z.number().int().min(1),
  stock: z.number().int().min(0).default(0),
  sku: z.string().trim().optional(),
  barcode: z.string().trim().optional(),
  gtin: z.string().trim().optional(),
  brand: z.string().trim().optional(),
  model: z.string().trim().optional(),
  unit: z.string().trim().min(1).default("ชิ้น"),
  costPrice: z.number().int().min(0).optional(),
  listPrice: z.number().int().min(0).optional(),
  taxRatePct: z.number().min(0).max(100).optional(),
  status: productStatusSchema.default("ACTIVE"),
  imageUrl: z.string().trim().optional(),
});

function auditProductData(
  action: string,
  actorId: string,
  productId: string,
  detail: Prisma.InputJsonValue,
) {
  return {
    actorId,
    action,
    entity: "Product",
    entityId: productId,
    detail,
  };
}

async function replaceProductAttributes(
  tx: Prisma.TransactionClient,
  productId: string,
  attributes: z.infer<typeof productAttributeSchema>[] | undefined,
) {
  if (!attributes) return;
  await tx.productAttributeValue.deleteMany({ where: { productId } });
  for (const attribute of attributes) {
    const definition = await tx.productAttributeDefinition.upsert({
      where: { name: attribute.name },
      update: {},
      create: { name: attribute.name },
    });
    await tx.productAttributeValue.create({
      data: {
        productId,
        definitionId: definition.id,
        value: attribute.value,
      },
    });
  }
}

async function logInventoryMovement(
  tx: Prisma.TransactionClient,
  input: {
    productId: string;
    variantId?: string;
    before: number;
    after: number;
    actorId: string;
    note?: string;
  },
) {
  const diff = input.after - input.before;
  if (diff === 0) return;
  await tx.inventoryMovement.create({
    data: {
      productId: input.productId,
      variantId: input.variantId,
      type: "ADJUSTMENT",
      quantity: diff,
      balanceAfter: input.after,
      actorId: input.actorId,
      note: input.note,
    },
  });
}

export const adminRouter = router({
  // ============ คิวยืนยันสลิป ============
  pendingSlips: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.payment.findMany({
      where: { status: "UNDER_REVIEW" },
      orderBy: { createdAt: "asc" },
      include: {
        slips: { orderBy: { createdAt: "desc" } },
        order: {
          select: {
            id: true,
            orderNo: true,
            grandTotal: true,
            shipRecipient: true,
            shipPhone: true,
            createdAt: true,
            user: { select: { name: true, phone: true } },
          },
        },
      },
    });
  }),

  confirmSlip: adminProcedure
    .input(z.object({ paymentId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await confirmPayment(input.paymentId, ctx.session.user.id);
      return { ok: true };
    }),

  rejectSlip: adminProcedure
    .input(z.object({ paymentId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const result = await tx.payment.updateMany({
          where: { id: input.paymentId, status: "UNDER_REVIEW" },
          data: { status: "REJECTED" },
        });
        if (result.count === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "รายการนี้ไม่อยู่ในสถานะรอตรวจสอบหรือถูกดำเนินการแล้ว",
          });
        }
        return tx.payment.findUniqueOrThrow({ where: { id: input.paymentId } });
      });
    }),

  // ============ คิวอนุมัติร้านค้า ============
  pendingShops: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.shop.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: { zone: true, owner: { select: { name: true, phone: true } } },
    });
  }),

  reviewShop: adminProcedure
    .input(z.object({ shopId: z.string(), approve: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.shop.update({
        where: { id: input.shopId },
        data: { status: input.approve ? "APPROVED" : "REJECTED" },
      });
    }),

  shops: adminProcedure
    .input(
      z.object({
        search: z.string().trim().optional(),
        status: shopStatusFilterSchema.default("ALL"),
        zoneId: z.string().optional(),
      }).optional(),
    )
    .query(async ({ ctx, input }) => {
      const search = input?.search?.trim();
      return ctx.prisma.shop.findMany({
        where: {
          ...(input?.status && input.status !== "ALL" ? { status: input.status } : {}),
          ...(input?.zoneId ? { zoneId: input.zoneId } : {}),
          ...(search
            ? {
                OR: [
                  { name: { contains: search, mode: "insensitive" } },
                  { slug: { contains: search, mode: "insensitive" } },
                  { owner: { name: { contains: search, mode: "insensitive" } } },
                  { owner: { phone: { contains: search } } },
                  { zone: { name: { contains: search, mode: "insensitive" } } },
                ],
              }
            : {}),
        },
        orderBy: { updatedAt: "desc" },
        include: {
          zone: true,
          owner: { select: { id: true, name: true, phone: true, email: true, role: true } },
          wallet: { select: { balance: true, pending: true } },
          _count: { select: { products: true, subOrders: true, withdrawals: true } },
        },
      });
    }),

  updateShop: adminProcedure
    .input(
      z.object({
        shopId: z.string(),
        name: z.string().trim().min(2),
        description: z.string().trim().optional(),
        zoneId: z.string().min(1),
        logoUrl: z.string().trim().optional(),
        coverUrl: z.string().trim().optional(),
        status: shopStatusSchema,
        isOtopCertified: z.boolean(),
        ownerName: z.string().trim().min(1),
        ownerPhone: z.string().trim().min(9).optional(),
        ownerEmail: z.union([z.string().trim().email(), z.literal("")]).optional(),
        kycIdCard: z.string().trim().optional(),
        kycDocUrl: z.string().trim().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const clean = (value?: string) => {
        const next = value?.trim();
        return next ? next : null;
      };
      const shop = await ctx.prisma.shop.findUniqueOrThrow({
        where: { id: input.shopId },
        select: { ownerId: true },
      });
      const [zone, phoneOwner, emailOwner] = await Promise.all([
        ctx.prisma.zone.findUnique({ where: { id: input.zoneId }, select: { id: true } }),
        input.ownerPhone
          ? ctx.prisma.user.findUnique({ where: { phone: input.ownerPhone }, select: { id: true } })
          : null,
        input.ownerEmail
          ? ctx.prisma.user.findUnique({ where: { email: input.ownerEmail }, select: { id: true } })
          : null,
      ]);
      if (!zone) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "ไม่พบอำเภอที่เลือก" });
      }
      if (phoneOwner && phoneOwner.id !== shop.ownerId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "เบอร์โทรนี้ถูกใช้แล้ว" });
      }
      if (emailOwner && emailOwner.id !== shop.ownerId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "อีเมลนี้ถูกใช้แล้ว" });
      }

      return ctx.prisma.$transaction(async (tx) => {
        const updated = await tx.shop.update({
          where: { id: input.shopId },
          data: {
            name: input.name.trim(),
            description: clean(input.description),
            zoneId: input.zoneId,
            logoUrl: clean(input.logoUrl),
            coverUrl: clean(input.coverUrl),
            status: input.status,
            isOtopCertified: input.isOtopCertified,
            kycIdCard: clean(input.kycIdCard),
            kycDocUrl: clean(input.kycDocUrl),
          },
          include: {
            zone: true,
            owner: { select: { id: true, name: true, phone: true, email: true, role: true } },
            wallet: { select: { balance: true, pending: true } },
            _count: { select: { products: true, subOrders: true, withdrawals: true } },
          },
        });
        await tx.user.update({
          where: { id: shop.ownerId },
          data: {
            name: input.ownerName.trim(),
            phone: clean(input.ownerPhone),
            email: clean(input.ownerEmail),
            ...(input.status === "APPROVED" ? { role: "SELLER" } : {}),
          },
        });
        return updated;
      });
    }),

  deleteShop: adminProcedure
    .input(z.object({ shopId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const shop = await tx.shop.findUniqueOrThrow({
          where: { id: input.shopId },
          select: {
            id: true,
            ownerId: true,
            _count: { select: { products: true, subOrders: true, withdrawals: true } },
            wallet: {
              select: {
                id: true,
                balance: true,
                pending: true,
                _count: { select: { transactions: true } },
              },
            },
          },
        });
        const hasOperationalData =
          shop._count.products > 0 ||
          shop._count.subOrders > 0 ||
          shop._count.withdrawals > 0 ||
          (shop.wallet?._count.transactions ?? 0) > 0 ||
          (shop.wallet?.balance ?? 0) !== 0 ||
          (shop.wallet?.pending ?? 0) !== 0;
        if (hasOperationalData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "ลบร้านที่มีสินค้า ออเดอร์ การเงิน หรือประวัติ wallet แล้วไม่ได้ ให้เปลี่ยนสถานะเป็นระงับแทน",
          });
        }
        if (shop.wallet) {
          await tx.wallet.delete({ where: { id: shop.wallet.id } });
        }
        await tx.shop.delete({ where: { id: shop.id } });
        const owner = await tx.user.findUnique({
          where: { id: shop.ownerId },
          select: { role: true },
        });
        if (owner?.role === "SELLER") {
          await tx.user.update({ where: { id: shop.ownerId }, data: { role: "CUSTOMER" } });
        }
        return { ok: true };
      });
    }),

  // ============ คิวถอนเงิน ============
  pendingWithdrawals: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.withdrawal.findMany({
      where: { status: { in: ["REQUESTED", "APPROVED"] } },
      orderBy: { requestedAt: "asc" },
      include: { shop: { select: { name: true } } },
    });
  }),

  withdrawals: adminProcedure
    .input(
      z
        .object({
          search: z.string().trim().optional(),
          status: withdrawalStatusFilterSchema.default("ALL"),
          requestedFrom: z.coerce.date().optional(),
          requestedTo: z.coerce.date().optional(),
          processedFrom: z.coerce.date().optional(),
          processedTo: z.coerce.date().optional(),
          limit: z.number().int().min(1).max(1000).default(300),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const baseWhere: Prisma.WithdrawalWhereInput = {};
      const search = input?.search?.trim();
      if (search) {
        baseWhere.OR = [
          { shop: { name: { contains: search, mode: "insensitive" } } },
          { bankName: { contains: search, mode: "insensitive" } },
          { bankAccount: { contains: search, mode: "insensitive" } },
          { bankAccName: { contains: search, mode: "insensitive" } },
          { note: { contains: search, mode: "insensitive" } },
        ];
      }
      if (input?.requestedFrom || input?.requestedTo) {
        baseWhere.requestedAt = {
          ...(input.requestedFrom ? { gte: input.requestedFrom } : {}),
          ...(input.requestedTo ? { lt: input.requestedTo } : {}),
        };
      }
      if (input?.processedFrom || input?.processedTo) {
        baseWhere.processedAt = {
          ...(input.processedFrom ? { gte: input.processedFrom } : {}),
          ...(input.processedTo ? { lt: input.processedTo } : {}),
        };
      }

      const where: Prisma.WithdrawalWhereInput = {
        ...baseWhere,
        ...(input?.status && input.status !== "ALL" ? { status: input.status } : {}),
      };

      const [items, totalItems, totalAmount, statusRows] = await Promise.all([
        ctx.prisma.withdrawal.findMany({
          where,
          orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
          take: input?.limit ?? 300,
          include: { shop: { select: { id: true, name: true, ownerId: true } } },
        }),
        ctx.prisma.withdrawal.count({ where }),
        ctx.prisma.withdrawal.aggregate({ where, _sum: { amount: true } }),
        ctx.prisma.withdrawal.groupBy({
          by: ["status"],
          where: baseWhere,
          _count: true,
          _sum: { amount: true },
        }),
      ]);

      const countByStatus = {
        REQUESTED: 0,
        APPROVED: 0,
        PAID: 0,
        REJECTED: 0,
      };
      const amountByStatus = {
        REQUESTED: 0,
        APPROVED: 0,
        PAID: 0,
        REJECTED: 0,
      };
      for (const row of statusRows) {
        countByStatus[row.status] = row._count;
        amountByStatus[row.status] = row._sum.amount ?? 0;
      }

      return {
        items,
        totalItems,
        totalAmount: totalAmount._sum.amount ?? 0,
        countByStatus,
        amountByStatus,
        limit: input?.limit ?? 300,
      };
    }),

  markWithdrawalPaid: adminProcedure
    .input(
      z.object({
        withdrawalId: z.string(),
        proofUrl: z.string().trim().min(1, "กรุณาแนบหลักฐานการโอน"),
        note: z.string().trim().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const withdrawal = await tx.withdrawal.findFirst({
          where: { id: input.withdrawalId, status: { in: ["REQUESTED", "APPROVED"] } },
          include: { shop: { select: { ownerId: true, name: true } } },
        });
        if (!withdrawal) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "คำขอนี้ถูกดำเนินการแล้วหรือไม่อยู่ในสถานะรอดำเนินการ",
          });
        }
        const result = await tx.withdrawal.updateMany({
          where: { id: withdrawal.id, status: { in: ["REQUESTED", "APPROVED"] } },
          data: {
            status: "PAID",
            proofUrl: input.proofUrl,
            note: input.note || undefined,
            processedAt: new Date(),
            processedBy: ctx.session.user.id,
          },
        });
        if (result.count === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "คำขอนี้ถูกดำเนินการแล้วหรือไม่อยู่ในสถานะรอดำเนินการ",
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "WITHDRAWAL_PAID",
            entity: "Withdrawal",
            entityId: withdrawal.id,
            detail: { amount: withdrawal.amount, shopId: withdrawal.shopId, proofUrl: input.proofUrl },
          },
        });
        await tx.notification.create({
          data: {
            userId: withdrawal.shop.ownerId,
            title: "โอนเงินถอนให้ร้านแล้ว",
            body: `คำขอถอนเงินของร้าน ${withdrawal.shop.name} ได้รับการโอนแล้ว`,
            iconName: "Banknote",
            link: "/seller/wallet",
          },
        });
        return tx.withdrawal.findUniqueOrThrow({ where: { id: withdrawal.id } });
      });
    }),

  rejectWithdrawal: adminProcedure
    .input(z.object({ withdrawalId: z.string(), note: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const w = await tx.withdrawal.findFirst({
          where: { id: input.withdrawalId, status: { in: ["REQUESTED", "APPROVED"] } },
        });
        if (!w) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "คำขอนี้ถูกดำเนินการแล้วหรือไม่อยู่ในสถานะรอดำเนินการ",
          });
        }

        const result = await tx.withdrawal.updateMany({
          where: { id: w.id, status: { in: ["REQUESTED", "APPROVED"] } },
          data: {
            status: "REJECTED",
            note: input.note,
            processedAt: new Date(),
            processedBy: ctx.session.user.id,
          },
        });
        if (result.count === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "คำขอนี้ถูกดำเนินการแล้วหรือไม่อยู่ในสถานะรอดำเนินการ",
          });
        }

        const updated = await tx.withdrawal.findUniqueOrThrow({
          where: { id: w.id },
        });
        const wallet = await tx.wallet.findUniqueOrThrow({
          where: { shopId: w.shopId },
        });
        await postWalletTx(tx, {
          walletId: wallet.id,
          type: "WITHDRAWAL",
          amount: w.amount,
          target: "balance",
          refType: "Withdrawal",
          refId: w.id,
          note: "คืนเงินจากคำขอถอนที่ถูกปฏิเสธ",
        });
        const shop = await tx.shop.findUnique({
          where: { id: w.shopId },
          select: { ownerId: true, name: true },
        });
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "WITHDRAWAL_REJECTED",
            entity: "Withdrawal",
            entityId: w.id,
            detail: { amount: w.amount, shopId: w.shopId, note: input.note },
          },
        });
        if (shop) {
          await tx.notification.create({
            data: {
              userId: shop.ownerId,
              title: "คำขอถอนเงินถูกปฏิเสธ",
              body: input.note
                ? `คำขอถอนเงินของร้าน ${shop.name} ถูกปฏิเสธ: ${input.note}`
                : `คำขอถอนเงินของร้าน ${shop.name} ถูกปฏิเสธ และยอดเงินถูกคืนเข้ากระเป๋าแล้ว`,
              iconName: "WalletCards",
              link: "/seller/wallet",
            },
          });
        }
        return updated;
      });
    }),

  // ============ ผู้ใช้งาน ============
  users: adminProcedure
    .input(z.object({ search: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.prisma.user.findMany({
        where: input?.search
          ? {
              OR: [
                { name: { contains: input.search, mode: "insensitive" } },
                { phone: { contains: input.search } },
                { email: { contains: input.search, mode: "insensitive" } },
              ],
            }
          : undefined,
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          avatarUrl: true,
          role: true,
          createdAt: true,
          _count: {
            select: {
              orders: true,
              videoClips: true,
              liveStreams: true,
              reviews: true,
              wishlist: true,
              notifications: true,
              addresses: true,
              carts: true,
            },
          },
          shop: { select: { id: true, name: true, status: true } },
          wallet: { select: { id: true, balance: true, pending: true, _count: { select: { transactions: true } } } },
          pointAccount: { select: { id: true, balance: true, lifetime: true } },
          referralCode: { select: { id: true, _count: { select: { uses: true } } } },
          referredBy: { select: { id: true, rewarded: true } },
        },
      });
    }),

  setUserRole: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        role: z.enum(["CUSTOMER", "SELLER", "ADMIN", "STAFF"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== "ADMIN") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "เฉพาะผู้ดูแลระบบหลักที่เปลี่ยนบทบาทผู้ใช้ได้",
        });
      }
      return ctx.prisma.$transaction(async (tx) => {
        const target = await tx.user.findUniqueOrThrow({
          where: { id: input.userId },
          select: { role: true },
        });
        if (target.role === "ADMIN" && input.role !== "ADMIN") {
          const adminCount = await tx.user.count({ where: { role: "ADMIN" } });
          if (adminCount <= 1) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "ไม่สามารถลดสิทธิ์ผู้ดูแลระบบคนสุดท้ายได้",
            });
          }
        }
        return tx.user.update({
          where: { id: input.userId },
          data: { role: input.role },
        });
      });
    }),

  updateUser: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        name: z.string().trim().min(1),
        phone: z.string().trim().optional(),
        email: z.union([z.string().trim().email(), z.literal("")]).optional(),
        avatarUrl: z.string().trim().optional(),
        role: z.enum(["CUSTOMER", "SELLER", "ADMIN", "STAFF"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const clean = (value?: string) => {
        const next = value?.trim();
        return next ? next : null;
      };
      const [target, phoneOwner, emailOwner] = await Promise.all([
        ctx.prisma.user.findUniqueOrThrow({ where: { id: input.userId }, select: { role: true } }),
        input.phone
          ? ctx.prisma.user.findUnique({ where: { phone: input.phone }, select: { id: true } })
          : null,
        input.email
          ? ctx.prisma.user.findUnique({ where: { email: input.email }, select: { id: true } })
          : null,
      ]);
      if (ctx.session.user.role !== "ADMIN" && target.role !== input.role) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "เฉพาะผู้ดูแลระบบหลักที่เปลี่ยนบทบาทผู้ใช้ได้",
        });
      }
      if (target.role === "ADMIN" && input.role !== "ADMIN") {
        const adminCount = await ctx.prisma.user.count({ where: { role: "ADMIN" } });
        if (adminCount <= 1) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "ไม่สามารถลดสิทธิ์ผู้ดูแลระบบคนสุดท้ายได้",
          });
        }
      }
      if (phoneOwner && phoneOwner.id !== input.userId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "เบอร์โทรนี้ถูกใช้แล้ว" });
      }
      if (emailOwner && emailOwner.id !== input.userId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "อีเมลนี้ถูกใช้แล้ว" });
      }
      return ctx.prisma.user.update({
        where: { id: input.userId },
        data: {
          name: input.name.trim(),
          phone: clean(input.phone),
          email: clean(input.email),
          avatarUrl: clean(input.avatarUrl),
          role: input.role,
        },
      });
    }),

  resetUserPassword: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        password: z.string().min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== "ADMIN") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "เฉพาะผู้ดูแลระบบหลักที่เปลี่ยนรหัสผ่านผู้ใช้ได้",
        });
      }
      const target = await ctx.prisma.user.findUniqueOrThrow({
        where: { id: input.userId },
        select: { id: true, name: true, role: true },
      });
      const passwordHash = await bcrypt.hash(input.password, 10);
      await ctx.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: target.id },
          data: { passwordHash },
        });
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "ADMIN_RESET_USER_PASSWORD",
            entity: "User",
            entityId: target.id,
            detail: { name: target.name, role: target.role },
          },
        });
      });
      return { ok: true };
    }),

  deleteUser: adminProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== "ADMIN") {
        throw new TRPCError({ code: "FORBIDDEN", message: "เฉพาะผู้ดูแลระบบหลักที่ลบผู้ใช้ได้" });
      }
      if (ctx.session.user.id === input.userId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้" });
      }
      return ctx.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUniqueOrThrow({
          where: { id: input.userId },
          select: {
            role: true,
            _count: {
              select: {
                orders: true,
                videoClips: true,
                liveStreams: true,
                reviews: true,
                wishlist: true,
              },
            },
            shop: { select: { id: true } },
            wallet: {
              select: {
                id: true,
                balance: true,
                pending: true,
                _count: { select: { transactions: true } },
              },
            },
            pointAccount: { select: { id: true, balance: true, lifetime: true } },
            referralCode: { select: { id: true, _count: { select: { uses: true } } } },
            referredBy: { select: { id: true, rewarded: true } },
          },
        });
        if (user.role === "ADMIN") {
          const adminCount = await tx.user.count({ where: { role: "ADMIN" } });
          if (adminCount <= 1) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "ไม่สามารถลบผู้ดูแลระบบคนสุดท้ายได้" });
          }
        }
        const hasOperationalData =
          Boolean(user.shop) ||
          user._count.orders > 0 ||
          user._count.videoClips > 0 ||
          user._count.liveStreams > 0 ||
          user._count.reviews > 0 ||
          user._count.wishlist > 0 ||
          (user.wallet?._count.transactions ?? 0) > 0 ||
          (user.wallet?.balance ?? 0) !== 0 ||
          (user.wallet?.pending ?? 0) !== 0 ||
          (user.pointAccount?.balance ?? 0) !== 0 ||
          (user.pointAccount?.lifetime ?? 0) !== 0 ||
          (user.referralCode?._count.uses ?? 0) > 0 ||
          Boolean(user.referredBy?.rewarded);
        if (hasOperationalData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "ลบผู้ใช้ที่มีร้านค้า ออเดอร์ คอนเทนต์ wallet คะแนน หรือประวัติสำคัญแล้วไม่ได้",
          });
        }
        await tx.session.deleteMany({ where: { userId: input.userId } });
        await tx.account.deleteMany({ where: { userId: input.userId } });
        await tx.notification.deleteMany({ where: { userId: input.userId } });
        await tx.address.deleteMany({ where: { userId: input.userId } });
        await tx.cart.deleteMany({ where: { userId: input.userId } });
        if (user.wallet) {
          await tx.wallet.delete({ where: { id: user.wallet.id } });
        }
        if (user.pointAccount) {
          await tx.pointAccount.delete({ where: { id: user.pointAccount.id } });
        }
        if (user.referralCode) {
          await tx.referral.delete({ where: { id: user.referralCode.id } });
        }
        if (user.referredBy) {
          await tx.referralUse.delete({ where: { id: user.referredBy.id } });
        }
        await tx.user.delete({ where: { id: input.userId } });
        return { ok: true };
      });
    }),

  // ============ สินค้า ============
  productOptions: adminProcedure
    .input(
      z
        .object({
          shopSearch: z.string().trim().optional(),
          selectedShopId: z.string().optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
    const shopWhere: Prisma.ShopWhereInput | undefined =
      input?.shopSearch || input?.selectedShopId
        ? {
            OR: [
              input.selectedShopId ? { id: input.selectedShopId } : undefined,
              input.shopSearch
                ? { name: { contains: input.shopSearch, mode: "insensitive" } }
                : undefined,
            ].filter(Boolean) as Prisma.ShopWhereInput[],
          }
        : undefined;
    const [shops, categories, attributes] = await Promise.all([
      ctx.prisma.shop.findMany({
        where: shopWhere,
        orderBy: { name: "asc" },
        take: 30,
        select: { id: true, name: true, status: true },
      }),
      ctx.prisma.category.findMany({
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true },
      }),
      ctx.prisma.productAttributeDefinition.findMany({
        orderBy: { name: "asc" },
        take: 100,
        select: { id: true, name: true },
      }),
    ]);
    return { shops, categories, attributes };
  }),

  products: adminProcedure
    .input(
      z
        .object({
          search: z.string().trim().optional(),
          status: productStatusSchema.or(z.literal("ALL")).optional(),
          approvalStatus: productApprovalStatusSchema.or(z.literal("ALL")).optional(),
          shopId: z.string().optional(),
          shopStatus: shopStatusFilterSchema.optional(),
          categoryId: z.string().optional(),
          minPrice: z.number().int().min(0).optional(),
          maxPrice: z.number().int().min(0).optional(),
          createdFrom: z.coerce.date().optional(),
          createdTo: z.coerce.date().optional(),
          imageFilter: imageFilterSchema.optional(),
          lowStockOnly: z.boolean().optional(),
          page: z.number().int().min(1).default(1),
          pageSize: z.number().int().min(10).max(100).default(20),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      await expireUnpaidOrders();
      const page = input?.page ?? 1;
      const pageSize = input?.pageSize ?? 20;
      const where: Prisma.ProductWhereInput = {
        name: input?.search
          ? { contains: input.search, mode: "insensitive" as const }
          : undefined,
        status:
          input?.status && input.status !== "ALL" ? input.status : undefined,
        approvalStatus:
          input?.approvalStatus && input.approvalStatus !== "ALL"
            ? input.approvalStatus
            : undefined,
        shopId: input?.shopId || undefined,
        shop:
          input?.shopStatus && input.shopStatus !== "ALL"
            ? { status: input.shopStatus }
            : undefined,
        categoryId: input?.categoryId || undefined,
        basePrice:
          input?.minPrice !== undefined || input?.maxPrice !== undefined
            ? {
                gte: input.minPrice,
                lte: input.maxPrice,
              }
            : undefined,
        createdAt:
          input?.createdFrom || input?.createdTo
            ? {
                gte: input.createdFrom,
                lte: input.createdTo,
              }
            : undefined,
        images:
          input?.imageFilter === "WITH_IMAGE"
            ? { some: {} }
            : input?.imageFilter === "WITHOUT_IMAGE"
              ? { none: {} }
              : undefined,
        OR: input?.lowStockOnly
          ? [{ stock: { lte: 5 } }, { variants: { some: { stock: { lte: 5 } } } }]
          : undefined,
      };
      const [items, filteredTotal, statusRows, totalValue] = await Promise.all([
        ctx.prisma.product.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: {
            images: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }] },
            variants: { orderBy: { name: "asc" } },
            attributes: { include: { definition: true }, orderBy: { definition: { name: "asc" } } },
            shop: { select: { name: true, status: true } },
            category: { select: { name: true } },
            _count: {
              select: {
                variants: true,
                orderItems: true,
                cartItems: true,
              },
            },
          },
        }),
        ctx.prisma.product.count({ where }),
        ctx.prisma.product.groupBy({
          by: ["status"],
          where: {
            name: where.name,
            shopId: where.shopId,
            shop: where.shop,
            approvalStatus: where.approvalStatus,
            categoryId: where.categoryId,
            basePrice: where.basePrice,
            createdAt: where.createdAt,
            images: where.images,
            variants: where.variants,
          },
          _count: true,
        }),
        ctx.prisma.product.aggregate({
          where,
          _sum: { basePrice: true },
        }),
      ]);
      return {
        items,
        page,
        pageSize,
        totalItems: filteredTotal,
        totalPages: Math.max(1, Math.ceil(filteredTotal / pageSize)),
        stats: {
          total: statusRows.reduce((sum, row) => sum + row._count, 0),
          active: statusRows.find((row) => row.status === "ACTIVE")?._count ?? 0,
          hidden: statusRows.find((row) => row.status === "HIDDEN")?._count ?? 0,
          draft: statusRows.find((row) => row.status === "DRAFT")?._count ?? 0,
          outOfStock:
            statusRows.find((row) => row.status === "OUT_OF_STOCK")?._count ?? 0,
          filteredValue: totalValue._sum.basePrice ?? 0,
        },
      };
    }),

  productDetail: adminProcedure
    .input(z.object({ productId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.product.findUniqueOrThrow({
        where: { id: input.productId },
        include: {
          images: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }] },
          variants: { orderBy: { name: "asc" } },
          attributes: {
            include: { definition: true },
            orderBy: { definition: { name: "asc" } },
          },
          shop: { select: { name: true, status: true } },
          category: { select: { name: true } },
        },
      });
    }),

  createProduct: adminProcedure
    .input(productFormSchema)
    .mutation(async ({ ctx, input }) => {
      const images =
        input.images?.length
          ? input.images
          : input.imageUrl?.trim()
            ? [{ url: input.imageUrl.trim(), sortOrder: 0, isCover: true }]
            : [];
      return ctx.prisma.$transaction(async (tx) => {
        const product = await tx.product.create({
          data: {
            shopId: input.shopId,
            categoryId: input.categoryId,
            name: input.name,
            sku: input.sku || undefined,
            barcode: input.barcode || undefined,
            gtin: input.gtin || undefined,
            brand: input.brand || undefined,
            model: input.model || undefined,
            unit: input.unit || "ชิ้น",
            slug: input.slug || slugify(input.name),
            seoTitle: input.seoTitle || undefined,
            seoDescription: input.seoDescription || undefined,
            weightGram: input.weightGram,
            lengthCm: input.lengthCm,
            widthCm: input.widthCm,
            heightCm: input.heightCm,
            lowStockThreshold: input.lowStockThreshold ?? 0,
            publishStartsAt: input.publishStartsAt,
            publishEndsAt: input.publishEndsAt,
            approvalStatus: input.approvalStatus ?? "APPROVED",
            reviewedAt: input.approvalStatus === "APPROVED" ? new Date() : undefined,
            reviewedBy: input.approvalStatus === "APPROVED" ? ctx.session.user.id : undefined,
            description: input.description,
            basePrice: input.basePrice,
            stock: input.stock ?? 0,
            costPrice: input.costPrice ?? 0,
            listPrice: input.listPrice,
            taxRatePct: input.taxRatePct ?? 0,
            discountType: input.discountType,
            discountValue: input.discountValue,
            discountStartsAt: input.discountStartsAt,
            discountEndsAt: input.discountEndsAt,
            status: input.status,
            images: images.length
              ? {
                  create: images.map((image, index) => ({
                    url: image.url,
                    sortOrder: image.sortOrder ?? index,
                    isCover: image.isCover ?? index === 0,
                  })),
                }
              : undefined,
            variants: input.variants?.length
              ? {
                  create: input.variants.map((variant) => ({
                    name: variant.name,
                    sku: variant.sku || undefined,
                    costPrice: variant.costPrice ?? 0,
                    price: variant.price,
                    listPrice: variant.listPrice,
                    taxRatePct: variant.taxRatePct,
                    stock: variant.stock,
                  })),
                }
              : undefined,
          },
        });
        await replaceProductAttributes(tx, product.id, input.attributes);
        await tx.auditLog.create({
          data: auditProductData("PRODUCT_CREATED", ctx.session.user.id, product.id, {
            name: product.name,
            status: product.status,
            sku: product.sku,
            unit: product.unit,
          }),
        });
        return product;
      });
    }),

  updateProduct: adminProcedure
    .input(productFormSchema.extend({ productId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const imageUrl = input.imageUrl?.trim();
      const images =
        input.images?.length
          ? input.images
          : input.imageUrl !== undefined && imageUrl
            ? [{ url: imageUrl, sortOrder: 0, isCover: true }]
            : input.imageUrl !== undefined
              ? []
              : undefined;
      return ctx.prisma.$transaction(async (tx) => {
        const before = await tx.product.findUniqueOrThrow({
          where: { id: input.productId },
          include: { variants: true, images: true },
        });
        const product = await tx.product.update({
          where: { id: input.productId },
          data: {
            shopId: input.shopId,
            categoryId: input.categoryId,
            name: input.name,
            sku: input.sku || undefined,
            barcode: input.barcode || undefined,
            gtin: input.gtin || undefined,
            brand: input.brand || undefined,
            model: input.model || undefined,
            unit: input.unit || "ชิ้น",
            slug: input.slug || before.slug,
            seoTitle: input.seoTitle || undefined,
            seoDescription: input.seoDescription || undefined,
            weightGram: input.weightGram,
            lengthCm: input.lengthCm,
            widthCm: input.widthCm,
            heightCm: input.heightCm,
            lowStockThreshold: input.lowStockThreshold ?? 0,
            publishStartsAt: input.publishStartsAt,
            publishEndsAt: input.publishEndsAt,
            approvalStatus: input.approvalStatus ?? before.approvalStatus,
            reviewedAt:
              input.approvalStatus && input.approvalStatus !== before.approvalStatus
                ? new Date()
                : before.reviewedAt,
            reviewedBy:
              input.approvalStatus && input.approvalStatus !== before.approvalStatus
                ? ctx.session.user.id
                : before.reviewedBy,
            description: input.description,
            basePrice: input.basePrice,
            stock: input.stock ?? 0,
            costPrice: input.costPrice ?? 0,
            listPrice: input.listPrice,
            taxRatePct: input.taxRatePct ?? 0,
            discountType: input.discountType,
            discountValue: input.discountValue,
            discountStartsAt: input.discountStartsAt,
            discountEndsAt: input.discountEndsAt,
            status: input.status,
          },
        });
        if (images !== undefined) {
          await tx.productImage.deleteMany({ where: { productId: product.id } });
          if (images.length > 0) {
            await tx.productImage.createMany({
              data: images.map((image, index) => ({
                productId: product.id,
                url: image.url,
                sortOrder: image.sortOrder ?? index,
                isCover: image.isCover ?? index === 0,
              })),
            });
          }
        }
        if (input.variants) {
          const incomingIds = input.variants.flatMap((variant) => (variant.id ? [variant.id] : []));
          const existingVariants = await tx.productVariant.findMany({
            where: { productId: product.id },
            select: { id: true },
          });
          const removedIds = existingVariants
            .map((variant) => variant.id)
            .filter((id) => !incomingIds.includes(id));
          if (removedIds.length > 0) {
            const linked = await tx.productVariant.count({
              where: {
                id: { in: removedIds },
                OR: [{ cartItems: { some: {} } }, { orderItems: { some: {} } }],
              },
            });
            if (linked > 0) {
              throw new TRPCError({
                code: "BAD_REQUEST",
                message:
                  "ลบ variant ที่มีประวัติตะกร้าหรือคำสั่งซื้อไม่ได้ ให้ปรับ stock เป็น 0 แทน",
              });
            }
            await tx.productVariant.deleteMany({
              where: { id: { in: removedIds }, productId: product.id },
            });
          }
          for (const variant of input.variants) {
            if (variant.id) {
              const beforeVariant = await tx.productVariant.findUniqueOrThrow({
                where: { id: variant.id },
                select: { stock: true },
              });
              await tx.productVariant.update({
                where: { id: variant.id },
                data: {
                  name: variant.name,
                  sku: variant.sku || undefined,
                  costPrice: variant.costPrice ?? 0,
                  price: variant.price,
                  listPrice: variant.listPrice,
                  taxRatePct: variant.taxRatePct,
                  stock: variant.stock,
                },
              });
              await logInventoryMovement(tx, {
                productId: product.id,
                variantId: variant.id,
                before: beforeVariant.stock,
                after: variant.stock,
                actorId: ctx.session.user.id,
                note: "ปรับ stock จากหน้า admin product",
              });
            } else {
              const createdVariant = await tx.productVariant.create({
                data: {
                  productId: product.id,
                  name: variant.name,
                  sku: variant.sku || undefined,
                  costPrice: variant.costPrice ?? 0,
                  price: variant.price,
                  listPrice: variant.listPrice,
                  taxRatePct: variant.taxRatePct,
                  stock: variant.stock,
                },
              });
              await logInventoryMovement(tx, {
                productId: product.id,
                variantId: createdVariant.id,
                before: 0,
                after: createdVariant.stock,
                actorId: ctx.session.user.id,
                note: "เพิ่ม variant ใหม่",
              });
            }
          }
        }
        await replaceProductAttributes(tx, product.id, input.attributes);
        await tx.auditLog.create({
          data: auditProductData("PRODUCT_UPDATED", ctx.session.user.id, product.id, {
            before: {
              name: before.name,
              status: before.status,
              basePrice: before.basePrice,
              costPrice: before.costPrice,
              listPrice: before.listPrice,
              taxRatePct: before.taxRatePct,
              unit: before.unit,
              categoryId: before.categoryId,
              shopId: before.shopId,
              variants: before.variants.length,
              images: before.images.length,
            },
            after: {
              name: product.name,
              status: product.status,
              basePrice: product.basePrice,
              costPrice: product.costPrice,
              listPrice: product.listPrice,
              taxRatePct: product.taxRatePct,
              unit: product.unit,
              categoryId: product.categoryId,
              shopId: product.shopId,
              variants: input.variants?.length,
              images: images?.length,
            },
          }),
        });
        return product;
      });
    }),

  deleteProduct: adminProcedure
    .input(z.object({ productId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const orderItems = await tx.orderItem.count({
          where: { productId: input.productId },
        });
        if (orderItems > 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "ลบถาวรไม่ได้เพราะสินค้านี้มีประวัติคำสั่งซื้อแล้ว ให้เปลี่ยนสถานะเป็นซ่อนแทน",
          });
        }
        await tx.cartItem.deleteMany({ where: { productId: input.productId } });
        await tx.wishlist.deleteMany({ where: { productId: input.productId } });
        await tx.review.deleteMany({ where: { productId: input.productId } });
        await tx.clipProduct.deleteMany({ where: { productId: input.productId } });
        await tx.liveProduct.deleteMany({ where: { productId: input.productId } });
        await tx.productImage.deleteMany({ where: { productId: input.productId } });
        await tx.productVariant.deleteMany({ where: { productId: input.productId } });
        const deleted = await tx.product.delete({ where: { id: input.productId } });
        await tx.auditLog.create({
          data: auditProductData("PRODUCT_DELETED", ctx.session.user.id, input.productId, {
            name: deleted.name,
          }),
        });
        return deleted;
      });
    }),

  setProductStatus: adminProcedure
    .input(
      z.object({
        productId: z.string(),
        status: productStatusSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const before = await tx.product.findUniqueOrThrow({
          where: { id: input.productId },
          select: { status: true },
        });
        const product = await tx.product.update({
          where: { id: input.productId },
          data: { status: input.status },
        });
        await tx.auditLog.create({
          data: auditProductData("PRODUCT_STATUS_CHANGED", ctx.session.user.id, product.id, {
            before: before.status,
            after: product.status,
          }),
        });
        return product;
      });
    }),

  bulkProductAction: adminProcedure
    .input(
      z.object({
        productIds: z.array(z.string()).min(1).max(200),
        status: productStatusSchema.optional(),
        categoryId: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!input.status && !input.categoryId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "ต้องเลือกสถานะหรือหมวดหมู่ที่ต้องการเปลี่ยน",
        });
      }
      return ctx.prisma.$transaction(async (tx) => {
        const result = await tx.product.updateMany({
          where: { id: { in: input.productIds } },
          data: {
            status: input.status,
            categoryId: input.categoryId,
          },
        });
        await tx.auditLog.createMany({
          data: input.productIds.map((id) =>
            auditProductData("PRODUCT_BULK_UPDATED", ctx.session.user.id, id, {
              status: input.status,
              categoryId: input.categoryId,
            }),
          ),
        });
        return { count: result.count };
      });
    }),

  importProductsCsv: adminProcedure
    .input(z.object({ rows: z.array(productCsvRowSchema).min(1).max(300) }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const createdIds: string[] = [];
        for (const row of input.rows) {
          const imageUrl = row.imageUrl?.trim();
          const product = await tx.product.create({
            data: {
              shopId: row.shopId,
              categoryId: row.categoryId,
              name: row.name,
              sku: row.sku || undefined,
              barcode: row.barcode || undefined,
              gtin: row.gtin || undefined,
              brand: row.brand || undefined,
              model: row.model || undefined,
              unit: row.unit || "ชิ้น",
              slug: slugify(row.name),
              description: row.description || row.name,
              basePrice: row.basePrice,
              stock: row.stock,
              costPrice: row.costPrice ?? 0,
              listPrice: row.listPrice,
              taxRatePct: row.taxRatePct ?? 0,
              status: row.status,
              images: imageUrl ? { create: { url: imageUrl, sortOrder: 0, isCover: true } } : undefined,
            },
          });
          createdIds.push(product.id);
        }
        await tx.auditLog.createMany({
          data: createdIds.map((id) =>
            auditProductData("PRODUCT_IMPORTED", ctx.session.user.id, id, {
              source: "CSV",
            }),
          ),
        });
        return { count: createdIds.length };
      });
    }),

  productAuditLogs: adminProcedure
    .input(z.object({ productId: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.prisma.auditLog.findMany({
        where: {
          entity: "Product",
          entityId: input?.productId,
        },
        orderBy: { createdAt: "desc" },
        take: input?.productId ? 20 : 12,
        select: {
          id: true,
          actorId: true,
          action: true,
          entityId: true,
          detail: true,
          createdAt: true,
        },
      });
    }),

  auditLogs: adminProcedure
    .input(
      z
        .object({
          search: z.string().trim().optional(),
          action: z.string().trim().optional(),
          entity: z.string().trim().optional(),
          actorId: z.string().trim().optional(),
          createdFrom: z.coerce.date().optional(),
          createdTo: z.coerce.date().optional(),
          limit: z.number().int().min(1).max(1000).default(300),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const search = input?.search?.trim();
      const createdAt: Prisma.DateTimeFilter | undefined =
        input?.createdFrom || input?.createdTo
          ? {
              ...(input.createdFrom ? { gte: input.createdFrom } : {}),
              ...(input.createdTo ? { lt: input.createdTo } : {}),
            }
          : undefined;
      const where: Prisma.AuditLogWhereInput = {
        ...(input?.action ? { action: { contains: input.action, mode: "insensitive" } } : {}),
        ...(input?.entity ? { entity: { contains: input.entity, mode: "insensitive" } } : {}),
        ...(input?.actorId ? { actorId: input.actorId } : {}),
        ...(createdAt ? { createdAt } : {}),
        ...(search
          ? {
              OR: [
                { action: { contains: search, mode: "insensitive" } },
                { entity: { contains: search, mode: "insensitive" } },
                { entityId: { contains: search, mode: "insensitive" } },
                { actorId: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      };

      const [items, totalItems, entityRows, actionRows] = await Promise.all([
        ctx.prisma.auditLog.findMany({
          where,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: input?.limit ?? 300,
          select: {
            id: true,
            actorId: true,
            action: true,
            entity: true,
            entityId: true,
            detail: true,
            createdAt: true,
          },
        }),
        ctx.prisma.auditLog.count({ where }),
        ctx.prisma.auditLog.groupBy({
          by: ["entity"],
          where: createdAt ? { createdAt } : undefined,
          _count: true,
          orderBy: { _count: { entity: "desc" } },
          take: 8,
        }),
        ctx.prisma.auditLog.groupBy({
          by: ["action"],
          where: createdAt ? { createdAt } : undefined,
          _count: true,
          orderBy: { _count: { action: "desc" } },
          take: 8,
        }),
      ]);

      return {
        items,
        totalItems,
        topEntities: entityRows.map((row) => ({ entity: row.entity, count: row._count })),
        topActions: actionRows.map((row) => ({ action: row.action, count: row._count })),
        limit: input?.limit ?? 300,
      };
    }),

  productInventoryMovements: adminProcedure
    .input(z.object({ productId: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.prisma.inventoryMovement.findMany({
        where: { productId: input?.productId },
        orderBy: { createdAt: "desc" },
        take: input?.productId ? 30 : 12,
        include: {
          product: { select: { name: true } },
          variant: { select: { name: true, sku: true } },
        },
      });
    }),

  // ============ คำสั่งซื้อ ============
  orders: adminProcedure
    .input(
      z
        .object({
          search: z.string().trim().optional(),
          status: orderStatusSchema.or(z.literal("ALL")).optional(),
          paymentStatus: paymentStatusSchema.or(z.literal("ALL")).optional(),
          createdFrom: z.coerce.date().optional(),
          createdTo: z.coerce.date().optional(),
          page: z.number().int().min(1).default(1),
          pageSize: z.number().int().min(10).max(100).default(20),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const page = input?.page ?? 1;
      const pageSize = input?.pageSize ?? 20;
      const where: Prisma.OrderWhereInput = {
        OR: input?.search
          ? [
              { orderNo: { contains: input.search, mode: "insensitive" } },
              { user: { name: { contains: input.search, mode: "insensitive" } } },
              { shipRecipient: { contains: input.search, mode: "insensitive" } },
              { shipPhone: { contains: input.search } },
              {
                subOrders: {
                  some: {
                    shop: { name: { contains: input.search, mode: "insensitive" } },
                  },
                },
              },
            ]
          : undefined,
        status:
          input?.status && input.status !== "ALL" ? input.status : undefined,
        payment:
          input?.paymentStatus && input.paymentStatus !== "ALL"
            ? { status: input.paymentStatus }
            : undefined,
        createdAt:
          input?.createdFrom || input?.createdTo
            ? { gte: input.createdFrom, lte: input.createdTo }
            : undefined,
      };
      const [items, totalItems, statusRows, paymentRows, totals] = await Promise.all([
        ctx.prisma.order.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: {
            user: { select: { name: true, phone: true } },
            payment: { select: { status: true, amount: true, confirmedAt: true, slips: { select: { id: true }, take: 1 } } },
            subOrders: {
              include: {
                shop: { select: { name: true } },
                shipment: { select: { carrier: true, trackingNo: true, status: true } },
                _count: { select: { items: true } },
              },
              orderBy: { id: "asc" },
            },
            _count: { select: { subOrders: true } },
          },
        }),
        ctx.prisma.order.count({ where }),
        ctx.prisma.order.groupBy({
          by: ["status"],
          where: {
            OR: where.OR,
            payment: where.payment,
            createdAt: where.createdAt,
          },
          _count: true,
        }),
        ctx.prisma.payment.groupBy({
          by: ["status"],
          where: {
            order: {
              OR: where.OR,
              status: where.status,
              createdAt: where.createdAt,
            },
          },
          _count: true,
        }),
        ctx.prisma.order.aggregate({
          where,
          _sum: { grandTotal: true },
          _avg: { grandTotal: true },
        }),
      ]);
      return {
        items,
        page,
        pageSize,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / pageSize)),
        stats: {
          total: statusRows.reduce((sum, row) => sum + row._count, 0),
          pendingPayment: statusRows.find((row) => row.status === "PENDING_PAYMENT")?._count ?? 0,
          paid: statusRows.find((row) => row.status === "PAID")?._count ?? 0,
          processing: statusRows.find((row) => row.status === "PROCESSING")?._count ?? 0,
          shipped: statusRows.find((row) => row.status === "SHIPPED")?._count ?? 0,
          completed: statusRows.find((row) => row.status === "COMPLETED")?._count ?? 0,
          cancelled: statusRows.find((row) => row.status === "CANCELLED")?._count ?? 0,
          refunded: statusRows.find((row) => row.status === "REFUNDED")?._count ?? 0,
          awaitingSlip: paymentRows.find((row) => row.status === "AWAITING_SLIP")?._count ?? 0,
          underReview: paymentRows.find((row) => row.status === "UNDER_REVIEW")?._count ?? 0,
          confirmed: paymentRows.find((row) => row.status === "CONFIRMED")?._count ?? 0,
          rejected: paymentRows.find((row) => row.status === "REJECTED")?._count ?? 0,
          filteredValue: totals._sum.grandTotal ?? 0,
          averageValue: Math.round(totals._avg.grandTotal ?? 0),
        },
      };
    }),

  orderDetail: adminProcedure
    .input(z.object({ orderId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.order.findUniqueOrThrow({
        where: { id: input.orderId },
        include: {
          user: { select: { name: true, phone: true, email: true } },
          payment: { include: { slips: { orderBy: { createdAt: "desc" } } } },
          subOrders: {
            include: {
              shop: { select: { name: true } },
              shipment: true,
              items: {
                include: {
                  product: { select: { sku: true, unit: true } },
                  variant: { select: { name: true, sku: true } },
                },
                orderBy: { id: "asc" },
              },
            },
            orderBy: { id: "asc" },
          },
        },
      });
    }),

  updateOrderStatus: adminProcedure
    .input(z.object({ orderId: z.string(), status: orderStatusSchema }))
    .mutation(async ({ ctx, input }) => {
      if (input.status === "CANCELLED") {
        const order = await ctx.prisma.order.findUnique({
          where: { id: input.orderId },
          select: { status: true, payment: { select: { status: true } } },
        });
        if (order?.status === "PENDING_PAYMENT" && order.payment?.status !== "CONFIRMED") {
          return cancelUnpaidOrder(input.orderId, {
            actorId: ctx.session.user.id,
            reason: "ADMIN_CANCEL",
            note: "แอดมินยกเลิกออเดอร์ก่อนชำระเงิน",
          });
        }
      }
      return ctx.prisma.$transaction(async (tx) => {
        const order = await tx.order.update({
          where: { id: input.orderId },
          data: { status: input.status },
        });
        await tx.subOrder.updateMany({
          where: { orderId: input.orderId },
          data: { status: input.status },
        });
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "ORDER_STATUS_UPDATED",
            entity: "Order",
            entityId: input.orderId,
            detail: { status: input.status },
          },
        });
        return order;
      });
    }),

  updatePaymentStatus: adminProcedure
    .input(z.object({ orderId: z.string(), status: paymentStatusSchema }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.payment.findUnique({
        where: { orderId: input.orderId },
        select: { id: true, status: true },
      });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบรายการชำระเงิน" });
      }
      if (input.status === "CONFIRMED") {
        await confirmPayment(existing.id, ctx.session.user.id, {
          allowedStatuses: ["AWAITING_SLIP", "UNDER_REVIEW"],
        });
        return ctx.prisma.payment.findUniqueOrThrow({
          where: { id: existing.id },
        });
      }
      if (existing.status === "CONFIRMED") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "รายการที่ยืนยันแล้วไม่สามารถเปลี่ยนสถานะได้โดยไม่ทำรายการคืนเงิน",
        });
      }
      return ctx.prisma.$transaction(async (tx) => {
        const payment = await tx.payment.update({
          where: { orderId: input.orderId },
          data: {
            status: input.status,
            confirmedAt: input.status === "CONFIRMED" ? new Date() : null,
            confirmedBy: input.status === "CONFIRMED" ? ctx.session.user.id : null,
          },
        });
        if (input.status === "CONFIRMED") {
          await tx.order.update({
            where: { id: input.orderId },
            data: { status: "PAID" },
          });
          await tx.subOrder.updateMany({
            where: { orderId: input.orderId },
            data: { status: "PAID" },
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "ORDER_PAYMENT_STATUS_UPDATED",
            entity: "Order",
            entityId: input.orderId,
            detail: { paymentStatus: input.status },
          },
        });
        return payment;
      });
    }),

  updateShipment: adminProcedure
    .input(
      z.object({
        subOrderId: z.string(),
        carrier: z.string().trim().optional(),
        trackingNo: z.string().trim().optional(),
        status: z.enum(["PREPARING", "PICKED_UP", "IN_TRANSIT", "DELIVERED", "FAILED"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const subOrder = await tx.subOrder.findUniqueOrThrow({
          where: { id: input.subOrderId },
          select: {
            id: true,
            orderId: true,
            shopId: true,
            status: true,
            payoutAmount: true,
            payoutReleased: true,
            shop: { select: { name: true, ownerId: true } },
            order: { select: { id: true, orderNo: true, userId: true } },
          },
        });
        if (input.status === "DELIVERED" && !subOrder.payoutReleased && subOrder.payoutAmount <= 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "ยังไม่มียอดเงินร้านให้ปล่อย กรุณายืนยันการชำระเงินก่อน",
          });
        }

        const now = new Date();
        const shipment = await tx.shipment.upsert({
          where: { subOrderId: input.subOrderId },
          create: {
            subOrderId: input.subOrderId,
            carrier: input.carrier || undefined,
            trackingNo: input.trackingNo || undefined,
            status: input.status,
            shippedAt: ["PICKED_UP", "IN_TRANSIT", "DELIVERED"].includes(input.status)
              ? now
              : undefined,
            deliveredAt: input.status === "DELIVERED" ? now : undefined,
          },
          update: {
            carrier: input.carrier || undefined,
            trackingNo: input.trackingNo || undefined,
            status: input.status,
            shippedAt: ["PICKED_UP", "IN_TRANSIT", "DELIVERED"].includes(input.status)
              ? now
              : undefined,
            deliveredAt: input.status === "DELIVERED" ? now : undefined,
          },
        });

        const nextSubOrderStatus =
          input.status === "DELIVERED"
            ? "COMPLETED"
            : ["PICKED_UP", "IN_TRANSIT"].includes(input.status)
              ? "SHIPPED"
              : input.status === "PREPARING"
                ? "PROCESSING"
                : undefined;
        if (nextSubOrderStatus) {
          await tx.subOrder.update({
            where: { id: input.subOrderId },
            data: { status: nextSubOrderStatus },
          });
        }

        const payoutRelease =
          input.status === "DELIVERED"
            ? await releaseDuePayoutForSubOrder(tx, input.subOrderId, now)
            : null;

        const remainingOpenSubOrders = await tx.subOrder.count({
          where: {
            orderId: subOrder.orderId,
            status: { notIn: ["COMPLETED", "CANCELLED", "REFUNDED"] },
          },
        });
        if (remainingOpenSubOrders === 0) {
          await tx.order.update({
            where: { id: subOrder.orderId },
            data: { status: "COMPLETED" },
          });
        }

        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "ORDER_SHIPMENT_UPDATED",
            entity: "SubOrder",
            entityId: input.subOrderId,
            detail: {
              carrier: input.carrier,
              trackingNo: input.trackingNo,
              status: input.status,
            },
          },
        });

        await tx.notification.create({
          data: {
            userId: subOrder.order.userId,
            title: input.status === "DELIVERED" ? "จัดส่งสำเร็จแล้ว" : "อัปเดตการจัดส่ง",
            body: input.trackingNo
              ? `ออเดอร์ ${subOrder.order.orderNo} มีเลขพัสดุ ${input.trackingNo}`
              : `ออเดอร์ ${subOrder.order.orderNo} อัปเดตสถานะจัดส่งแล้ว`,
            iconName: "Truck",
            link: `/order/${subOrder.order.id}`,
          },
        });
        if (input.status === "DELIVERED") {
          await tx.notification.create({
            data: {
              userId: subOrder.shop.ownerId,
              title: "ออเดอร์จัดส่งสำเร็จ",
              body: payoutRelease?.released
                ? `ออเดอร์ ${subOrder.order.orderNo} ของร้าน ${subOrder.shop.name} ถูกปิดงานและปล่อยยอดขายแล้ว`
                : `ออเดอร์ ${subOrder.order.orderNo} ของร้าน ${subOrder.shop.name} ถูกปิดงานแล้ว ยอดขายจะปล่อยหลังครบกำหนด ${payoutRelease?.holdDays ?? 0} วัน`,
              iconName: "PackageCheck",
              link: "/seller/wallet",
            },
          });
        }
        return shipment;
      });
    }),

  deleteOrder: adminProcedure
    .input(z.object({ orderId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const order = await tx.order.findUniqueOrThrow({
          where: { id: input.orderId },
          include: {
            subOrders: { select: { id: true } },
            _count: { select: { subOrders: true } },
          },
        });
        if (order.status === "COMPLETED" || order.status === "REFUNDED") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "ลบออเดอร์ที่สำเร็จหรือคืนเงินแล้วไม่ได้",
          });
        }
        const subOrderIds = order.subOrders.map((subOrder) => subOrder.id);
        const walletTransactions = await tx.walletTransaction.count({
          where: { refType: "SubOrder", refId: { in: subOrderIds } },
        });
        const commissionTransactions = await tx.commissionTransaction.count({
          where: { orderItem: { subOrderId: { in: subOrderIds } } },
        });
        if (walletTransactions > 0 || commissionTransactions > 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "ออเดอร์นี้มีรายการการเงินหรือค่าคอมมิชชั่นแล้ว ให้เปลี่ยนสถานะเป็นยกเลิกแทน",
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "ORDER_DELETED",
            entity: "Order",
            entityId: order.id,
            detail: { orderNo: order.orderNo },
          },
        });
        await tx.order.delete({ where: { id: input.orderId } });
        return { ok: true };
      });
    }),

  // ============ ค่าคอมมิชชั่น ============
  commissionRules: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.commissionRule.findMany({
      orderBy: { createdAt: "desc" },
    });
  }),

  createCommissionRule: adminProcedure
    .input(
      z.object({
        name: z.string().min(1),
        scope: z.enum(["GLOBAL", "CATEGORY", "SHOP"]),
        refId: z.string().optional(),
        ratePct: z.number().min(0).max(100),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const exists = await ctx.prisma.commissionRule.findFirst({
        where: { name: input.name.trim() },
        select: { id: true },
      });
      if (exists) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "มีกฎชื่อนี้อยู่แล้ว" });
      }
      return ctx.prisma.commissionRule.create({
        data: { ...input, name: input.name.trim() },
      });
    }),

  toggleCommissionRule: adminProcedure
    .input(z.object({ id: z.string(), isActive: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.commissionRule.update({
        where: { id: input.id },
        data: { isActive: input.isActive },
      });
    }),

  updateCommissionRule: adminProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1),
        scope: z.enum(["GLOBAL", "CATEGORY", "SHOP"]),
        refId: z.string().trim().optional(),
        ratePct: z.number().min(0).max(100),
        isActive: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const name = input.name.trim();
      const duplicate = await ctx.prisma.commissionRule.findFirst({
        where: { name, id: { not: input.id } },
        select: { id: true },
      });
      if (duplicate) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "มีกฎชื่อนี้อยู่แล้ว" });
      }
      return ctx.prisma.commissionRule.update({
        where: { id: input.id },
        data: {
          name,
          scope: input.scope,
          refId: input.refId?.trim() || null,
          ratePct: input.ratePct,
          isActive: input.isActive,
        },
      });
    }),

  deleteCommissionRule: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.prisma.commissionRule.delete({ where: { id: input.id } });
      return { ok: true };
    }),

  // ============ โปรโมชั่น / คูปอง ============
  coupons: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.coupon.findMany({ orderBy: { endsAt: "desc" } });
  }),

  createCoupon: adminProcedure
    .input(
      z.object({
        code: z.string().min(3),
        description: z.string().optional(),
        type: z.enum(["PERCENT", "FIXED", "FREE_SHIPPING"]),
        value: z.number().min(0),
        minSpend: z.number().min(0).default(0),
        quota: z.number().optional(),
        startsAt: z.coerce.date(),
        endsAt: z.coerce.date(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.endsAt <= input.startsAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "วันหมดอายุต้องอยู่หลังวันเริ่มต้น" });
      }
      const code = input.code.trim().toUpperCase();
      const exists = await ctx.prisma.coupon.findUnique({
        where: { code },
        select: { id: true },
      });
      if (exists) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "รหัสคูปองนี้ถูกใช้แล้ว" });
      }
      return ctx.prisma.coupon.create({
        data: { ...input, code },
      });
    }),

  toggleCoupon: adminProcedure
    .input(z.object({ id: z.string(), isActive: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.coupon.update({
        where: { id: input.id },
        data: { isActive: input.isActive },
      });
    }),

  updateCoupon: adminProcedure
    .input(
      z.object({
        id: z.string(),
        code: z.string().trim().min(3),
        description: z.string().trim().optional(),
        type: z.enum(["PERCENT", "FIXED", "FREE_SHIPPING"]),
        value: z.number().min(0),
        minSpend: z.number().min(0),
        quota: z.number().int().min(1).optional(),
        startsAt: z.coerce.date().optional(),
        endsAt: z.coerce.date(),
        isActive: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const code = input.code.trim().toUpperCase();
      const startsAt = input.startsAt ?? new Date();
      if (input.endsAt <= startsAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "วันหมดอายุต้องอยู่หลังวันเริ่มต้น" });
      }
      const duplicate = await ctx.prisma.coupon.findFirst({
        where: { code, id: { not: input.id } },
        select: { id: true },
      });
      if (duplicate) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "รหัสคูปองนี้ถูกใช้แล้ว" });
      }
      return ctx.prisma.coupon.update({
        where: { id: input.id },
        data: {
          code,
          description: input.description?.trim() || null,
          type: input.type,
          value: input.value,
          minSpend: input.minSpend,
          quota: input.quota,
          startsAt,
          endsAt: input.endsAt,
          isActive: input.isActive,
        },
      });
    }),

  deleteCoupon: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const coupon = await ctx.prisma.coupon.findUniqueOrThrow({
        where: { id: input.id },
        select: { usedCount: true },
      });
      if (coupon.usedCount > 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "ลบคูปองที่ถูกใช้งานแล้วไม่ได้ ให้ปิดใช้งานแทน",
        });
      }
      await ctx.prisma.coupon.delete({ where: { id: input.id } });
      return { ok: true };
    }),

  // ============ โซน / อำเภอ ============
  zones: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.zone.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { shops: true, addresses: true } } },
    });
  }),

  createZone: adminProcedure
    .input(
      z.object({
        name: z.string().trim().min(2),
        imageUrl: z.string().trim().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const name = input.name.trim();
      const exists = await ctx.prisma.zone.findUnique({
        where: { name },
        select: { id: true },
      });
      if (exists) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "มีอำเภอนี้อยู่แล้ว" });
      }
      const count = await ctx.prisma.zone.count();
      return ctx.prisma.zone.create({
        data: {
          name,
          slug: slugify(name),
          imageUrl: input.imageUrl?.trim() || null,
          sortOrder: count,
        },
      });
    }),

  updateZone: adminProcedure
    .input(
      z.object({
        zoneId: z.string(),
        name: z.string().trim().min(2),
        imageUrl: z.string().trim().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const name = input.name.trim();
      const duplicate = await ctx.prisma.zone.findFirst({
        where: { name, id: { not: input.zoneId } },
        select: { id: true },
      });
      if (duplicate) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "มีอำเภอนี้อยู่แล้ว" });
      }
      return ctx.prisma.zone.update({
        where: { id: input.zoneId },
        data: {
          name,
          imageUrl: input.imageUrl?.trim() || null,
        },
        include: { _count: { select: { shops: true, addresses: true } } },
      });
    }),

  deleteZone: adminProcedure
    .input(z.object({ zoneId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const zone = await tx.zone.findUniqueOrThrow({
          where: { id: input.zoneId },
          include: { _count: { select: { shops: true, addresses: true } } },
        });
        if (zone._count.shops > 0 || zone._count.addresses > 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "ลบโซนที่มีร้านค้าหรือที่อยู่ใช้งานอยู่ไม่ได้",
          });
        }
        await tx.zone.delete({ where: { id: input.zoneId } });
        return { ok: true };
      });
    }),

  // ============ หมวดหมู่ ============
  categories: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.category.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { products: true } } },
    });
  }),

  createCategory: adminProcedure
    .input(z.object({ name: z.string().trim().min(2), iconName: z.string().trim().optional() }))
    .mutation(async ({ ctx, input }) => {
      const name = input.name.trim();
      const exists = await ctx.prisma.category.findFirst({
        where: { name },
        select: { id: true },
      });
      if (exists) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "มีหมวดหมู่นี้อยู่แล้ว" });
      }
      const count = await ctx.prisma.category.count();
      return ctx.prisma.category.create({
        data: {
          name,
          slug: slugify(name),
          iconName: input.iconName?.trim() || null,
          sortOrder: count,
        },
      });
    }),

  updateCategory: adminProcedure
    .input(
      z.object({
        categoryId: z.string(),
        name: z.string().trim().min(2),
        iconName: z.string().trim().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const name = input.name.trim();
      const duplicate = await ctx.prisma.category.findFirst({
        where: { name, id: { not: input.categoryId } },
        select: { id: true },
      });
      if (duplicate) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "มีหมวดหมู่นี้อยู่แล้ว" });
      }
      return ctx.prisma.category.update({
        where: { id: input.categoryId },
        data: {
          name,
          iconName: input.iconName?.trim() || null,
        },
        include: { _count: { select: { products: true } } },
      });
    }),

  deleteCategory: adminProcedure
    .input(z.object({ categoryId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const category = await tx.category.findUniqueOrThrow({
          where: { id: input.categoryId },
          include: { _count: { select: { products: true, children: true } } },
        });
        if (category._count.products > 0 || category._count.children > 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "ลบหมวดหมู่ที่มีสินค้าอยู่หรือมีหมวดย่อยไม่ได้",
          });
        }
        await tx.category.delete({ where: { id: input.categoryId } });
        return { ok: true };
      });
    }),

  // ============ คลิป / ไลฟ์ ============
  contentList: adminProcedure.query(async ({ ctx }) => {
    const clipRows = await ctx.prisma.videoClip.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        caption: true,
        status: true,
        viewCount: true,
        likeCount: true,
        thumbnailUrl: true,
        createdAt: true,
        author: { select: { name: true } },
        _count: { select: { products: true } },
      },
    });
    const liveRows = await ctx.prisma.liveStream.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        title: true,
        status: true,
        viewerCount: true,
        scheduledAt: true,
        startedAt: true,
        endedAt: true,
        createdAt: true,
        host: { select: { name: true } },
        _count: { select: { products: true, chatMessages: true } },
      },
    });
    // แปลงเป็นรูปแบบแบนเพื่อให้ type inference ของ tRPC ตื้นและเสถียร
    const clips = clipRows.map((c) => ({
      id: c.id,
      caption: c.caption,
      status: c.status,
      viewCount: c.viewCount,
      likeCount: c.likeCount,
      thumbnailUrl: c.thumbnailUrl,
      createdAt: c.createdAt,
      authorName: c.author.name,
      productCount: c._count.products,
    }));
    const lives = liveRows.map((l) => ({
      id: l.id,
      title: l.title,
      status: l.status,
      viewerCount: l.viewerCount,
      scheduledAt: l.scheduledAt,
      startedAt: l.startedAt,
      endedAt: l.endedAt,
      createdAt: l.createdAt,
      hostName: l.host.name,
      productCount: l._count.products,
      chatCount: l._count.chatMessages,
    }));
    return { clips, lives };
  }),

  removeClip: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.videoClip.update({
        where: { id: input.id },
        data: { status: "REMOVED" },
      });
    }),

  updateClipStatus: adminProcedure
    .input(
      z.object({
        id: z.string(),
        status: z.enum(["PROCESSING", "PUBLISHED", "REMOVED"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.videoClip.update({
        where: { id: input.id },
        data: { status: input.status },
      });
    }),

  endLive: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.liveStream.update({
        where: { id: input.id },
        data: { status: "ENDED", endedAt: new Date() },
      });
    }),

  updateLiveStatus: adminProcedure
    .input(
      z.object({
        id: z.string(),
        status: z.enum(["SCHEDULED", "LIVE", "ENDED"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.liveStream.update({
        where: { id: input.id },
        data: {
          status: input.status,
          startedAt: input.status === "LIVE" ? new Date() : undefined,
          endedAt: input.status === "ENDED" ? new Date() : undefined,
        },
      });
    }),

  // ============ รายงาน / วิเคราะห์ ============
  reports: adminProcedure
    .input(
      z
        .object({
          createdFrom: z.coerce.date().optional(),
          createdTo: z.coerce.date().optional(),
          orderStatus: z
            .union([orderStatusSchema, z.enum(["ALL", "REVENUE", "NON_REVENUE"])])
            .default("ALL"),
          topLimit: z.number().int().min(3).max(50).default(10),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
    const revenueStatuses = ["PAID", "PROCESSING", "SHIPPED", "COMPLETED"] as const;
    const topLimit = input?.topLimit ?? 10;
    const createdAt: Prisma.DateTimeFilter | undefined =
      input?.createdFrom || input?.createdTo
        ? {
            gte: input.createdFrom,
            lte: input.createdTo,
          }
        : undefined;
    const orderStatus = input?.orderStatus ?? "ALL";
    const orderStatusWhere: Prisma.OrderWhereInput["status"] =
      orderStatus === "ALL"
        ? undefined
        : orderStatus === "REVENUE"
          ? { in: [...revenueStatuses] }
          : orderStatus === "NON_REVENUE"
            ? { notIn: [...revenueStatuses] }
            : orderStatus;
    const subOrderStatusWhere: Prisma.SubOrderWhereInput["status"] =
      orderStatus === "ALL"
        ? undefined
        : orderStatus === "REVENUE"
          ? { in: [...revenueStatuses] }
          : orderStatus === "NON_REVENUE"
            ? { notIn: [...revenueStatuses] }
            : orderStatus;
    const orderWhere: Prisma.OrderWhereInput = {
      ...(createdAt ? { createdAt } : {}),
      ...(orderStatusWhere ? { status: orderStatusWhere } : {}),
    };
    const salesWhere: Prisma.OrderWhereInput = {
      ...(createdAt ? { createdAt } : {}),
      status: orderStatusWhere ?? { in: [...revenueStatuses] },
    };
    const subOrderWhere: Prisma.SubOrderWhereInput = {
      ...(subOrderStatusWhere ? { status: subOrderStatusWhere } : { status: { in: [...revenueStatuses] } }),
      ...(createdAt ? { order: { createdAt } } : {}),
    };
    const [sales, allOrders, ordersByStatus, topZones, commissionTotal, topProductRows, topShopRows, recentOrders, activeShops] = await Promise.all(
      [
        ctx.prisma.order.aggregate({
          where: salesWhere,
          _sum: { grandTotal: true },
          _count: true,
        }),
        ctx.prisma.order.count({ where: orderWhere }),
        ctx.prisma.order.groupBy({
          by: ["status"],
          where: orderWhere,
          _count: true,
          _sum: { grandTotal: true },
          orderBy: { _count: { status: "desc" } },
        }),
        ctx.prisma.zone.findMany({
          orderBy: { shops: { _count: "desc" } },
          take: topLimit,
          include: { _count: { select: { shops: true } } },
        }),
        ctx.prisma.subOrder.aggregate({ where: subOrderWhere, _sum: { commission: true } }),
        ctx.prisma.orderItem.groupBy({
          by: ["productId"],
          where: { subOrder: subOrderWhere },
          _sum: { quantity: true },
          _count: true,
          orderBy: { _sum: { quantity: "desc" } },
          take: topLimit,
        }),
        ctx.prisma.subOrder.groupBy({
          by: ["shopId"],
          where: subOrderWhere,
          _sum: { subtotal: true, commission: true, payoutAmount: true },
          _count: true,
          orderBy: { _sum: { subtotal: "desc" } },
          take: topLimit,
        }),
        ctx.prisma.order.findMany({
          where: orderWhere,
          orderBy: { createdAt: "desc" },
          take: topLimit,
          select: {
            id: true,
            orderNo: true,
            status: true,
            grandTotal: true,
            createdAt: true,
            user: { select: { name: true } },
            _count: { select: { subOrders: true } },
          },
        }),
        ctx.prisma.shop.count({ where: { status: "APPROVED" } }),
      ],
    );
    const topProductIds = topProductRows.map((row) => row.productId);
    const productRows = topProductIds.length
      ? await ctx.prisma.product.findMany({
          where: { id: { in: topProductIds } },
          select: {
            id: true,
            name: true,
            basePrice: true,
            stock: true,
            status: true,
            shop: { select: { name: true } },
            category: { select: { name: true } },
          },
        })
      : [];
    const productById = new Map(productRows.map((product) => [product.id, product]));
    const topProducts = topProductRows.map((row) => {
      const product = productById.get(row.productId);
      return {
        id: row.productId,
        name: product?.name ?? "ไม่พบสินค้า",
        soldCount: row._sum.quantity ?? 0,
        basePrice: product?.basePrice ?? 0,
        stock: product?.stock ?? 0,
        status: product?.status ?? "HIDDEN",
        shop: { name: product?.shop.name ?? "-" },
        category: { name: product?.category.name ?? "-" },
      };
    });
    const topShopIds = topShopRows.map((row) => row.shopId);
    const shops = topShopIds.length
      ? await ctx.prisma.shop.findMany({
          where: { id: { in: topShopIds } },
          select: { id: true, name: true, ratingAvg: true, zone: { select: { name: true } } },
        })
      : [];
    const shopById = new Map(shops.map((shop) => [shop.id, shop]));
    const topShops = topShopRows.map((row) => {
      const shop = shopById.get(row.shopId);
      return {
        shopId: row.shopId,
        shopName: shop?.name ?? "ไม่พบร้านค้า",
        zoneName: shop?.zone.name ?? "-",
        ratingAvg: shop?.ratingAvg ?? 0,
        orderCount: row._count,
        subtotal: row._sum.subtotal ?? 0,
        commission: row._sum.commission ?? 0,
        payoutAmount: row._sum.payoutAmount ?? 0,
      };
    });
    const totalSales = sales._sum.grandTotal ?? 0;
    const paidOrders = sales._count;
    return {
      totalSales,
      paidOrders,
      totalOrders: allOrders,
      activeShops,
      averageOrderValue: paidOrders > 0 ? Math.round(totalSales / paidOrders) : 0,
      ordersByStatus,
      topZones,
      topProducts,
      topShops,
      recentOrders,
      commissionTotal: commissionTotal._sum.commission ?? 0,
    };
  }),

  // ============ ตั้งค่าระบบ ============
  settings: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.setting.findMany({
      where: { key: { in: Object.keys(settingDefinitions) } },
      orderBy: { key: "asc" },
    });
  }),

  saveSetting: adminProcedure
    .input(z.object({ key: z.string().min(1), value: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const value = normalizeSettingValue(input.key, input.value);
      return ctx.prisma.setting.upsert({
        where: { key: input.key },
        update: { value },
        create: { key: input.key, value },
      });
    }),
});
