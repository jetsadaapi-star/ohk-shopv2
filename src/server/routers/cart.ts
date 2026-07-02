import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "@/server/trpc";
import type { PrismaClient } from "@prisma/client";

/** หา cart ของผู้ใช้ ถ้าไม่มีให้สร้าง */
async function getOrCreateCart(prisma: PrismaClient, userId: string) {
  const existing = await prisma.cart.findFirst({ where: { userId } });
  if (existing) return existing;
  return prisma.cart.create({ data: { userId } });
}

export const cartRouter = router({
  // ดูตะกร้า — จัดกลุ่มตามร้านค้า
  get: protectedProcedure.query(async ({ ctx }) => {
    const cart = await getOrCreateCart(ctx.prisma, ctx.session.user.id);
    const items = await ctx.prisma.cartItem.findMany({
      where: { cartId: cart.id },
      include: {
        product: {
          include: {
            images: { take: 1, orderBy: { sortOrder: "asc" } },
            shop: { select: { id: true, name: true } },
          },
        },
        variant: true,
      },
    });

    // group ตามร้าน
    const byShop = new Map<
      string,
      { shopId: string; shopName: string; items: typeof items }
    >();
    for (const it of items) {
      const sid = it.product.shop.id;
      if (!byShop.has(sid)) {
        byShop.set(sid, {
          shopId: sid,
          shopName: it.product.shop.name,
          items: [],
        });
      }
      byShop.get(sid)!.items.push(it);
    }
    return { cartId: cart.id, shops: [...byShop.values()] };
  }),

  count: protectedProcedure.query(async ({ ctx }) => {
    const cart = await getOrCreateCart(ctx.prisma, ctx.session.user.id);
    return ctx.prisma.cartItem.count({ where: { cartId: cart.id } });
  }),

  add: protectedProcedure
    .input(
      z.object({
        productId: z.string(),
        variantId: z.string().optional(),
        quantity: z.number().int().min(1).max(99).default(1),
        sourceClipId: z.string().optional(),
        sourceLiveId: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const cart = await getOrCreateCart(ctx.prisma, ctx.session.user.id);
      const product = await ctx.prisma.product.findUnique({
        where: { id: input.productId },
        include: { shop: { select: { status: true } }, variants: true },
      });
      if (!product || product.status !== "ACTIVE" || product.shop.status !== "APPROVED") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "สินค้านี้ยังไม่พร้อมขาย" });
      }

      const variant = input.variantId
        ? product.variants.find((v) => v.id === input.variantId)
        : null;
      if (input.variantId && !variant) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "ตัวเลือกสินค้าไม่ถูกต้อง" });
      }
      if (product.variants.length > 0 && !variant) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "กรุณาเลือกตัวเลือกสินค้า" });
      }

      const existing = await ctx.prisma.cartItem.findFirst({
        where: {
          cartId: cart.id,
          productId: input.productId,
          variantId: input.variantId ?? null,
        },
      });
      const nextQuantity = (existing?.quantity ?? 0) + input.quantity;
      if (variant && variant.stock < nextQuantity) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "สินค้าในสต็อกไม่เพียงพอ" });
      }
      if (!variant && product.stock < nextQuantity) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "สินค้าในสต็อกไม่เพียงพอ" });
      }

      if (existing) {
        return ctx.prisma.cartItem.update({
          where: { id: existing.id },
          data: { quantity: nextQuantity },
        });
      }
      return ctx.prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: input.productId,
          variantId: input.variantId,
          quantity: input.quantity,
          sourceClipId: input.sourceClipId,
          sourceLiveId: input.sourceLiveId,
        },
      });
    }),

  updateQty: protectedProcedure
    .input(z.object({ itemId: z.string(), quantity: z.number().int().min(1).max(99) }))
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.prisma.cartItem.findFirst({
        where: { id: input.itemId, cart: { userId: ctx.session.user.id } },
        include: { variant: true, product: { select: { stock: true } } },
      });
      if (!item) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบสินค้าในตะกร้า" });
      }
      if (item.variant && item.variant.stock < input.quantity) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "สินค้าในสต็อกไม่เพียงพอ" });
      }
      if (!item.variant && item.product.stock < input.quantity) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "สินค้าในสต็อกไม่เพียงพอ" });
      }
      return ctx.prisma.cartItem.update({
        where: { id: input.itemId },
        data: { quantity: input.quantity },
      });
    }),

  remove: protectedProcedure
    .input(z.object({ itemId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.prisma.cartItem.deleteMany({
        where: { id: input.itemId, cart: { userId: ctx.session.user.id } },
      });
      if (result.count === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบสินค้าในตะกร้า" });
      }
      return { ok: true };
    }),
});
