import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, publicProcedure } from "@/server/trpc";

export const productRouter = router({
  // รายการสินค้า — กรองตามโซน/หมวด/คำค้น
  list: publicProcedure
    .input(
      z
        .object({
          zoneSlug: z.string().optional(),
          categorySlug: z.string().optional(),
          search: z.string().optional(),
          take: z.number().min(1).max(60).optional(),
          cursor: z.string().optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const take = input?.take ?? 24;
      const items = await ctx.prisma.product.findMany({
        where: {
          status: "ACTIVE",
          approvalStatus: "APPROVED",
          OR: [{ publishStartsAt: null }, { publishStartsAt: { lte: new Date() } }],
          AND: [{ OR: [{ publishEndsAt: null }, { publishEndsAt: { gte: new Date() } }] }],
          shop: {
            status: "APPROVED",
            ...(input?.zoneSlug ? { zone: { slug: input.zoneSlug } } : {}),
          },
          category: input?.categorySlug
            ? { slug: input.categorySlug }
            : undefined,
          name: input?.search
            ? { contains: input.search, mode: "insensitive" }
            : undefined,
        },
        take: take + 1,
        cursor: input?.cursor ? { id: input.cursor } : undefined,
        orderBy: { createdAt: "desc" },
        include: {
          images: { take: 1, orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }] },
          shop: { select: { name: true, zone: { select: { name: true } } } },
        },
      });

      let nextCursor: string | undefined;
      if (items.length > take) nextCursor = items.pop()!.id;
      return { items, nextCursor };
    }),

  // รายละเอียดสินค้า
  bySlug: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      const now = new Date();
      return ctx.prisma.product.findFirst({
        where: {
          slug: input.slug,
          status: "ACTIVE",
          approvalStatus: "APPROVED",
          shop: { status: "APPROVED" },
          OR: [{ publishStartsAt: null }, { publishStartsAt: { lte: now } }],
          AND: [{ OR: [{ publishEndsAt: null }, { publishEndsAt: { gte: now } }] }],
        },
        include: {
          images: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }] },
          variants: true,
          category: true,
          shop: { include: { zone: true } },
          reviews: {
            take: 10,
            orderBy: { createdAt: "desc" },
            include: { user: { select: { name: true, avatarUrl: true } } },
          },
        },
      });
    }),

  toggleWishlist: protectedProcedure
    .input(z.object({ productId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const product = await ctx.prisma.product.findFirst({
        where: {
          id: input.productId,
          status: "ACTIVE",
          approvalStatus: "APPROVED",
          shop: { status: "APPROVED" },
        },
        select: { id: true },
      });
      if (!product) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบสินค้า" });
      }

      const existing = await ctx.prisma.wishlist.findUnique({
        where: {
          userId_productId: {
            userId: ctx.session.user.id,
            productId: input.productId,
          },
        },
        select: { id: true },
      });

      if (existing) {
        await ctx.prisma.wishlist.delete({ where: { id: existing.id } });
        return { active: false };
      }

      await ctx.prisma.wishlist.create({
        data: { userId: ctx.session.user.id, productId: input.productId },
      });
      return { active: true };
    }),

  upsertReview: protectedProcedure
    .input(
      z.object({
        productId: z.string(),
        rating: z.number().int().min(1).max(5),
        comment: z.string().trim().max(1000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const completedItem = await ctx.prisma.orderItem.findFirst({
        where: {
          productId: input.productId,
          subOrder: {
            status: "COMPLETED",
            order: { userId: ctx.session.user.id },
          },
        },
        select: {
          product: { select: { id: true, shopId: true } },
        },
      });

      if (!completedItem) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "รีวิวได้เฉพาะสินค้าที่คุณซื้อและรับสินค้าแล้ว",
        });
      }

      const comment = input.comment?.trim() || null;
      return ctx.prisma.$transaction(async (tx) => {
        const review = await tx.review.upsert({
          where: {
            productId_userId: {
              productId: input.productId,
              userId: ctx.session.user.id,
            },
          },
          create: {
            productId: input.productId,
            userId: ctx.session.user.id,
            rating: input.rating,
            comment,
            imageUrls: [],
          },
          update: {
            rating: input.rating,
            comment,
          },
        });

        const productAgg = await tx.review.aggregate({
          where: { productId: input.productId },
          _avg: { rating: true },
          _count: { rating: true },
        });
        await tx.product.update({
          where: { id: input.productId },
          data: {
            ratingAvg: productAgg._avg.rating ?? 0,
            ratingCount: productAgg._count.rating,
          },
        });

        const shopAgg = await tx.review.aggregate({
          where: { product: { shopId: completedItem.product.shopId } },
          _avg: { rating: true },
          _count: { rating: true },
        });
        await tx.shop.update({
          where: { id: completedItem.product.shopId },
          data: {
            ratingAvg: shopAgg._avg.rating ?? 0,
            ratingCount: shopAgg._count.rating,
          },
        });

        return review;
      });
    }),
});
