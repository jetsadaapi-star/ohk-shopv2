import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "@/server/trpc";

export const paymentRouter = router({
  // ส่งสลิปการโอนเงิน
  submitSlip: protectedProcedure
    .input(z.object({ paymentId: z.string(), imageUrl: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const payment = await ctx.prisma.payment.findUnique({
        where: { id: input.paymentId },
        include: { order: { select: { userId: true } } },
      });
      if (!payment || payment.order.userId !== ctx.session.user.id) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบรายการชำระเงิน" });
      }
      if (payment.status === "CONFIRMED") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "ยืนยันการชำระแล้ว" });
      }

      await ctx.prisma.paymentSlip.create({
        data: { paymentId: payment.id, imageUrl: input.imageUrl },
      });
      // เข้าคิวรอแอดมินตรวจสอบ
      return ctx.prisma.payment.update({
        where: { id: payment.id },
        data: { status: "UNDER_REVIEW" },
      });
    }),
});
