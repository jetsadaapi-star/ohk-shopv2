import { z } from "zod";
import { TRPCError } from "@trpc/server";
import bcrypt from "bcryptjs";
import { protectedProcedure, router } from "@/server/trpc";

const addressInput = z.object({
  label: z.string().trim().min(1).max(40),
  recipient: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(9).max(20),
  line1: z.string().trim().min(5).max(300),
  zoneId: z.string().optional(),
  subdistrict: z.string().trim().max(80).optional(),
  postcode: z.string().trim().min(5).max(10),
  isDefault: z.boolean().default(false),
});

const profileInput = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.union([z.string().trim().min(9).max(20), z.literal("")]).optional(),
  email: z.union([z.string().trim().email(), z.literal("")]).optional(),
  avatarUrl: z.string().trim().max(500).optional(),
});

const passwordInput = z.object({
  currentPassword: z.string().min(1, "กรุณากรอกรหัสผ่านเดิม"),
  newPassword: z.string().min(8, "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร"),
});

async function ensureZone(ctx: { prisma: typeof import("@/lib/prisma").prisma }, zoneId?: string) {
  if (!zoneId) return null;
  const zone = await ctx.prisma.zone.findUnique({
    where: { id: zoneId },
    select: { id: true },
  });
  if (!zone) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "ไม่พบอำเภอที่เลือก" });
  }
  return zone.id;
}

export const accountRouter = router({
  updateProfile: protectedProcedure
    .input(profileInput)
    .mutation(async ({ ctx, input }) => {
      const phone = input.phone?.trim() || null;
      const email = input.email?.trim() || null;
      const avatarUrl = input.avatarUrl?.trim() || null;

      const [phoneOwner, emailOwner] = await Promise.all([
        phone
          ? ctx.prisma.user.findUnique({ where: { phone }, select: { id: true } })
          : null,
        email
          ? ctx.prisma.user.findUnique({ where: { email }, select: { id: true } })
          : null,
      ]);

      if (phoneOwner && phoneOwner.id !== ctx.session.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "เบอร์โทรนี้ถูกใช้แล้ว" });
      }
      if (emailOwner && emailOwner.id !== ctx.session.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "อีเมลนี้ถูกใช้แล้ว" });
      }

      return ctx.prisma.user.update({
        where: { id: ctx.session.user.id },
        data: {
          name: input.name,
          phone,
          email,
          avatarUrl,
        },
        select: { id: true, name: true, phone: true, email: true, avatarUrl: true },
      });
    }),

  changePassword: protectedProcedure
    .input(passwordInput)
    .mutation(async ({ ctx, input }) => {
      const user = await ctx.prisma.user.findUniqueOrThrow({
        where: { id: ctx.session.user.id },
        select: { id: true, passwordHash: true },
      });
      if (!user.passwordHash) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "บัญชีนี้ยังไม่มีรหัสผ่านสำหรับเข้าสู่ระบบ",
        });
      }
      const ok = await bcrypt.compare(input.currentPassword, user.passwordHash);
      if (!ok) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "รหัสผ่านเดิมไม่ถูกต้อง" });
      }
      const passwordHash = await bcrypt.hash(input.newPassword, 10);
      await ctx.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { passwordHash },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "USER_CHANGE_PASSWORD",
            entity: "User",
            entityId: user.id,
          },
        });
      });
      return { ok: true };
    }),

  createAddress: protectedProcedure
    .input(addressInput)
    .mutation(async ({ ctx, input }) => {
      const count = await ctx.prisma.address.count({
        where: { userId: ctx.session.user.id },
      });
      if (count >= 10) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "บันทึกที่อยู่ได้สูงสุด 10 รายการ",
        });
      }
      const zoneId = await ensureZone(ctx, input.zoneId);
      const shouldDefault = input.isDefault || count === 0;

      return ctx.prisma.$transaction(async (tx) => {
        if (shouldDefault) {
          await tx.address.updateMany({
            where: { userId: ctx.session.user.id },
            data: { isDefault: false },
          });
        }
        return tx.address.create({
          data: {
            userId: ctx.session.user.id,
            label: input.label,
            recipient: input.recipient,
            phone: input.phone,
            line1: input.line1,
            zoneId,
            subdistrict: input.subdistrict?.trim() || null,
            postcode: input.postcode,
            isDefault: shouldDefault,
          },
        });
      });
    }),

  updateAddress: protectedProcedure
    .input(addressInput.extend({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.address.findFirst({
        where: { id: input.id, userId: ctx.session.user.id },
        select: { id: true },
      });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบที่อยู่" });
      }
      const zoneId = await ensureZone(ctx, input.zoneId);

      return ctx.prisma.$transaction(async (tx) => {
        if (input.isDefault) {
          await tx.address.updateMany({
            where: { userId: ctx.session.user.id, id: { not: input.id } },
            data: { isDefault: false },
          });
        }
        return tx.address.update({
          where: { id: input.id },
          data: {
            label: input.label,
            recipient: input.recipient,
            phone: input.phone,
            line1: input.line1,
            zoneId,
            subdistrict: input.subdistrict?.trim() || null,
            postcode: input.postcode,
            isDefault: input.isDefault,
          },
        });
      });
    }),

  setDefaultAddress: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.address.findFirst({
        where: { id: input.id, userId: ctx.session.user.id },
        select: { id: true },
      });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบที่อยู่" });
      }
      return ctx.prisma.$transaction(async (tx) => {
        await tx.address.updateMany({
          where: { userId: ctx.session.user.id },
          data: { isDefault: false },
        });
        return tx.address.update({
          where: { id: input.id },
          data: { isDefault: true },
        });
      });
    }),

  deleteAddress: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.address.findFirst({
        where: { id: input.id, userId: ctx.session.user.id },
        select: { id: true, isDefault: true },
      });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบที่อยู่" });
      }

      return ctx.prisma.$transaction(async (tx) => {
        await tx.address.delete({ where: { id: input.id } });
        if (existing.isDefault) {
          const nextAddress = await tx.address.findFirst({
            where: { userId: ctx.session.user.id },
            orderBy: { id: "asc" },
            select: { id: true },
          });
          if (nextAddress) {
            await tx.address.update({
              where: { id: nextAddress.id },
              data: { isDefault: true },
            });
          }
        }
        return { ok: true };
      });
    }),

  markNotificationRead: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.prisma.notification.updateMany({
        where: { id: input.id, userId: ctx.session.user.id },
        data: { isRead: true },
      });
      if (result.count === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบแจ้งเตือน" });
      }
      return { ok: true };
    }),

  markAllNotificationsRead: protectedProcedure.mutation(async ({ ctx }) => {
    const result = await ctx.prisma.notification.updateMany({
      where: { userId: ctx.session.user.id, isRead: false },
      data: { isRead: true },
    });
    return { ok: true, count: result.count };
  }),
});
