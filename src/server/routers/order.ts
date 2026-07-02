import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "@/server/trpc";
import {
  cancelUnpaidOrder,
  createOrderFromCart,
  expireUnpaidOrders,
  getCheckoutSummary,
  releaseDuePayoutForSubOrder,
} from "@/server/services/order";

const checkoutAdjustmentsSchema = z.object({
  couponCode: z.string().trim().optional(),
  pointUse: z.number().int().min(0).max(100_000).default(0),
});

export const orderRouter = router({
  checkoutOptions: protectedProcedure.query(async ({ ctx }) => {
    const [addresses, pointAccount] = await Promise.all([
      ctx.prisma.address.findMany({
        where: { userId: ctx.session.user.id },
        orderBy: [{ isDefault: "desc" }, { label: "asc" }],
        include: { zone: { select: { name: true } } },
      }),
      ctx.prisma.pointAccount.findUnique({
        where: { userId: ctx.session.user.id },
        select: { balance: true, tier: true },
      }),
    ]);

    return {
      addresses,
      pointBalance: pointAccount?.balance ?? 0,
      pointTier: pointAccount?.tier ?? "BRONZE",
    };
  }),

  checkoutSummary: protectedProcedure
    .input(checkoutAdjustmentsSchema)
    .query(async ({ ctx, input }) => {
      return getCheckoutSummary(ctx.session.user.id, {
        couponCode: input.couponCode,
        pointUse: input.pointUse,
      });
    }),

  // สร้างคำสั่งซื้อจากตะกร้า
  create: protectedProcedure
    .input(
      z.object({
        addressId: z.string().optional(),
        recipient: z.string().trim().optional(),
        phone: z.string().trim().optional(),
        address: z.string().trim().optional(),
        couponCode: z.string().trim().optional(),
        pointUse: z.number().int().min(0).max(100_000).default(0),
      }).refine(
        (value) =>
          Boolean(value.addressId) ||
          (Boolean(value.recipient?.trim()) &&
            Boolean(value.phone?.trim()) &&
            Boolean(value.address?.trim())),
        { message: "กรุณาเลือกที่อยู่หรือกรอกข้อมูลจัดส่ง" },
      ),
    )
    .mutation(async ({ ctx, input }) => {
      if (!input.addressId && (input.phone?.trim().length ?? 0) < 9) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "เบอร์โทรไม่ถูกต้อง" });
      }
      if (!input.addressId && (input.address?.trim().length ?? 0) < 5) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "กรุณากรอกที่อยู่" });
      }
      const order = await createOrderFromCart(ctx.session.user.id, {
        addressId: input.addressId,
        recipient: input.recipient ?? "",
        phone: input.phone ?? "",
        address: input.address ?? "",
        couponCode: input.couponCode,
        pointUse: input.pointUse,
      });
      return { orderId: order.id, orderNo: order.orderNo };
    }),

  // รายการคำสั่งซื้อของฉัน
  myOrders: protectedProcedure.query(async ({ ctx }) => {
    await expireUnpaidOrders();
    return ctx.prisma.order.findMany({
      where: { userId: ctx.session.user.id },
      orderBy: { createdAt: "desc" },
      include: { payment: { select: { status: true } } },
    });
  }),

  // รายละเอียดคำสั่งซื้อ
  byId: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      await expireUnpaidOrders();
      const order = await ctx.prisma.order.findUnique({
        where: { id: input.id },
        include: {
          subOrders: { include: { items: true, shop: { select: { name: true } } } },
          payment: { include: { slips: true } },
        },
      });
      if (!order || order.userId !== ctx.session.user.id) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบคำสั่งซื้อ" });
      }
      return order;
    }),

  cancelUnpaid: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.prisma.order.findUnique({
        where: { id: input.id },
        select: { userId: true, status: true, payment: { select: { status: true } } },
      });
      if (!order || order.userId !== ctx.session.user.id) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบคำสั่งซื้อ" });
      }
      if (order.status !== "PENDING_PAYMENT" || order.payment?.status === "CONFIRMED") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "ยกเลิกได้เฉพาะคำสั่งซื้อที่ยังไม่ชำระเงิน",
        });
      }
      return cancelUnpaidOrder(input.id, {
        actorId: ctx.session.user.id,
        reason: "CUSTOMER_CANCEL",
        note: "ลูกค้ายกเลิกก่อนชำระเงิน",
      });
    }),

  confirmReceived: protectedProcedure
    .input(z.object({ subOrderId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const subOrder = await tx.subOrder.findFirstOrThrow({
          where: { id: input.subOrderId, order: { userId: ctx.session.user.id } },
          select: {
            id: true,
            orderId: true,
            shopId: true,
            status: true,
            payoutAmount: true,
            payoutReleased: true,
            shipment: { select: { id: true, status: true } },
            shop: { select: { ownerId: true, name: true } },
            order: { select: { orderNo: true } },
          },
        });

        if (subOrder.status === "COMPLETED" && subOrder.payoutReleased) {
          return subOrder;
        }
        if (subOrder.status !== "SHIPPED" || !subOrder.shipment) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "ยืนยันรับสินค้าได้เฉพาะรายการที่จัดส่งแล้ว",
          });
        }

        const now = new Date();
        await tx.shipment.update({
          where: { subOrderId: input.subOrderId },
          data: { status: "DELIVERED", deliveredAt: now },
        });

        await tx.subOrder.update({
          where: { id: input.subOrderId },
          data: { status: "COMPLETED" },
        });
        const payoutRelease = await releaseDuePayoutForSubOrder(tx, input.subOrderId, now);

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
            action: "CUSTOMER_RECEIVED_CONFIRMED",
            entity: "SubOrder",
            entityId: input.subOrderId,
            detail: { orderId: subOrder.orderId },
          },
        });

        await tx.notification.create({
          data: {
            userId: subOrder.shop.ownerId,
            title: "ลูกค้ายืนยันรับสินค้าแล้ว",
            body: payoutRelease.released
              ? `ออเดอร์ ${subOrder.order.orderNo} ของร้าน ${subOrder.shop.name} ถูกปิดงานและปล่อยยอดขายแล้ว`
              : `ออเดอร์ ${subOrder.order.orderNo} ของร้าน ${subOrder.shop.name} ถูกปิดงานแล้ว ยอดขายจะปล่อยหลังครบกำหนด ${payoutRelease.holdDays} วัน`,
            iconName: "PackageCheck",
            link: "/seller/wallet",
          },
        });

        return tx.subOrder.findUniqueOrThrow({
          where: { id: input.subOrderId },
          include: { shipment: true },
        });
      });
    }),
});
