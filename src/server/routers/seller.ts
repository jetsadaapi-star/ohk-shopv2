import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, sellerProcedure } from "@/server/trpc";
import { postWalletTx } from "@/server/services/wallet";

const sellerShipmentStatusSchema = z.enum(["PREPARING", "PICKED_UP", "IN_TRANSIT"]);
const sellerProductStatusSchema = z.enum(["DRAFT", "ACTIVE", "HIDDEN", "OUT_OF_STOCK"]);
const sellerProductInputSchema = z.object({
  name: z.string().trim().min(2),
  categoryId: z.string().min(1),
  description: z.string().trim().min(1),
  basePrice: z.number().int().min(1, "ราคาต้องมากกว่า 0"),
  stock: z.number().int().min(0).default(0),
  unit: z.string().trim().min(1).default("ชิ้น"),
  imageUrl: z.string().trim().optional(),
  status: sellerProductStatusSchema.default("DRAFT"),
});
const clipProductIdsSchema = z.array(z.string()).max(3).default([]);
const liveProductIdsSchema = z.array(z.string()).max(4).default([]);
const DAY_MS = 24 * 60 * 60 * 1000;
const payoutAccountInputSchema = z.object({
  bankName: z.string().trim().min(1, "กรุณาระบุธนาคาร"),
  bankAccount: z.string().trim().min(3, "กรุณาระบุเลขบัญชี"),
  bankAccName: z.string().trim().min(1, "กรุณาระบุชื่อบัญชี"),
  label: z.string().trim().optional(),
  isDefault: z.boolean().optional(),
});

async function assertSellerProducts(
  tx: { product: { findMany: (args: { where: { id: { in: string[] }; shopId: string }; select: { id: true } }) => Promise<Array<{ id: string }>> } },
  shopId: string,
  productIds: string[],
) {
  if (productIds.length === 0) return;
  const products = await tx.product.findMany({
    where: { id: { in: productIds }, shopId },
    select: { id: true },
  });
  if (products.length !== productIds.length) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "มีสินค้าที่ไม่ได้อยู่ในร้านของคุณ",
    });
  }
}

function slugify(s: string) {
  return (
    s.trim().replace(/\s+/g, "-").toLowerCase() +
    "-" +
    Math.random().toString(36).slice(2, 7)
  );
}

export const sellerRouter = router({
  // เปิดร้านค้าใหม่
  registerShop: protectedProcedure
    .input(
      z.object({
        name: z.string().min(2),
        description: z.string().optional(),
        zoneId: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const exists = await ctx.prisma.shop.findUnique({
        where: { ownerId: ctx.session.user.id },
      });
      if (exists) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "มีร้านค้าอยู่แล้ว" });
      }
      const shop = await ctx.prisma.shop.create({
        data: {
          ownerId: ctx.session.user.id,
          name: input.name,
          slug: slugify(input.name),
          description: input.description,
          zoneId: input.zoneId,
        },
      });
      await ctx.prisma.$transaction([
        ctx.prisma.wallet.create({ data: { shopId: shop.id } }),
        ctx.prisma.user.update({
          where: { id: ctx.session.user.id },
          data: { role: "SELLER" },
        }),
      ]);
      return shop;
    }),

  updateSettings: sellerProcedure
    .input(
      z.object({
        name: z.string().trim().min(2),
        description: z.string().trim().optional(),
        zoneId: z.string().min(1),
        logoUrl: z.string().trim().optional(),
        coverUrl: z.string().trim().optional(),
        ownerName: z.string().trim().min(1),
        ownerPhone: z.string().trim().min(9).optional(),
        ownerEmail: z.union([z.string().trim().email(), z.literal("")]).optional(),
        kycIdCard: z.string().trim().optional(),
        kycDocUrl: z.string().trim().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [zone, phoneOwner, emailOwner] = await Promise.all([
        ctx.prisma.zone.findUnique({ where: { id: input.zoneId }, select: { id: true } }),
        input.ownerPhone
          ? ctx.prisma.user.findUnique({
              where: { phone: input.ownerPhone },
              select: { id: true },
            })
          : null,
        input.ownerEmail
          ? ctx.prisma.user.findUnique({
              where: { email: input.ownerEmail },
              select: { id: true },
            })
          : null,
      ]);

      if (!zone) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "ไม่พบอำเภอที่เลือก" });
      }
      if (phoneOwner && phoneOwner.id !== ctx.session.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "เบอร์โทรนี้ถูกใช้แล้ว" });
      }
      if (emailOwner && emailOwner.id !== ctx.session.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "อีเมลนี้ถูกใช้แล้ว" });
      }

      const clean = (value?: string) => {
        const next = value?.trim();
        return next ? next : null;
      };

      return ctx.prisma.$transaction(async (tx) => {
        const shop = await tx.shop.update({
          where: { id: ctx.shop.id },
          data: {
            name: input.name,
            description: clean(input.description),
            zoneId: input.zoneId,
            logoUrl: clean(input.logoUrl),
            coverUrl: clean(input.coverUrl),
            kycIdCard: clean(input.kycIdCard),
            kycDocUrl: clean(input.kycDocUrl),
          },
          include: { zone: true },
        });

        await tx.user.update({
          where: { id: ctx.session.user.id },
          data: {
            name: input.ownerName,
            phone: input.ownerPhone,
            email: clean(input.ownerEmail),
          },
        });

        return shop;
      });
    }),

  createClip: sellerProcedure
    .input(
      z.object({
        caption: z.string().trim().min(2),
        thumbnailUrl: z.string().trim().optional(),
        productIds: clipProductIdsSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertSellerProducts(ctx.prisma, ctx.shop.id, input.productIds);

      const clean = (value?: string) => {
        const next = value?.trim();
        return next ? next : null;
      };

      return ctx.prisma.videoClip.create({
        data: {
          authorId: ctx.session.user.id,
          caption: input.caption,
          thumbnailUrl: clean(input.thumbnailUrl),
          status: "PROCESSING",
          products: {
            create: input.productIds.map((productId, index) => ({
              productId,
              sortOrder: index,
            })),
          },
        },
      });
    }),

  updateClip: sellerProcedure
    .input(
      z.object({
        clipId: z.string(),
        caption: z.string().trim().min(2),
        thumbnailUrl: z.string().trim().optional(),
        status: z.enum(["PROCESSING", "PUBLISHED", "REMOVED"]),
        productIds: clipProductIdsSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertSellerProducts(ctx.prisma, ctx.shop.id, input.productIds);
      const clip = await ctx.prisma.videoClip.findFirst({
        where: { id: input.clipId, authorId: ctx.session.user.id },
        select: { id: true },
      });
      if (!clip) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบคลิปของคุณ" });
      }
      const clean = (value?: string) => {
        const next = value?.trim();
        return next ? next : null;
      };

      return ctx.prisma.$transaction(async (tx) => {
        const updated = await tx.videoClip.update({
          where: { id: clip.id },
          data: {
            caption: input.caption,
            thumbnailUrl: clean(input.thumbnailUrl),
            status: input.status,
          },
        });
        await tx.clipProduct.deleteMany({ where: { clipId: clip.id } });
        if (input.productIds.length > 0) {
          await tx.clipProduct.createMany({
            data: input.productIds.map((productId, index) => ({
              clipId: clip.id,
              productId,
              sortOrder: index,
            })),
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_CLIP_UPDATED",
            entity: "VideoClip",
            entityId: clip.id,
            detail: { status: input.status, productCount: input.productIds.length },
          },
        });
        return updated;
      });
    }),

  deleteClip: sellerProcedure
    .input(z.object({ clipId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const clip = await tx.videoClip.findFirst({
          where: { id: input.clipId, authorId: ctx.session.user.id },
          select: { id: true, caption: true },
        });
        if (!clip) {
          throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบคลิปของคุณ" });
        }
        await tx.clipProduct.deleteMany({ where: { clipId: clip.id } });
        await tx.videoClip.delete({ where: { id: clip.id } });
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_CLIP_DELETED",
            entity: "VideoClip",
            entityId: clip.id,
            detail: { caption: clip.caption },
          },
        });
        return { ok: true };
      });
    }),

  createLive: sellerProcedure
    .input(
      z.object({
        title: z.string().trim().min(2),
        scheduledAt: z.string().trim().optional(),
        productIds: liveProductIdsSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertSellerProducts(ctx.prisma, ctx.shop.id, input.productIds);

      const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
      if (scheduledAt && Number.isNaN(scheduledAt.getTime())) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "รูปแบบวันเวลาไม่ถูกต้อง" });
      }

      return ctx.prisma.liveStream.create({
        data: {
          hostId: ctx.session.user.id,
          title: input.title,
          scheduledAt,
          status: "SCHEDULED",
          products: {
            create: input.productIds.map((productId, index) => ({
              productId,
              sortOrder: index,
              isPinned: index === 0,
            })),
          },
        },
      });
    }),

  updateLive: sellerProcedure
    .input(
      z.object({
        liveId: z.string(),
        title: z.string().trim().min(2),
        scheduledAt: z.string().trim().optional(),
        status: z.enum(["SCHEDULED", "LIVE", "ENDED"]),
        productIds: liveProductIdsSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertSellerProducts(ctx.prisma, ctx.shop.id, input.productIds);
      const live = await ctx.prisma.liveStream.findFirst({
        where: { id: input.liveId, hostId: ctx.session.user.id },
        select: { id: true, status: true },
      });
      if (!live) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบไลฟ์ของคุณ" });
      }
      const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
      if (scheduledAt && Number.isNaN(scheduledAt.getTime())) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "รูปแบบวันเวลาไม่ถูกต้อง" });
      }
      const now = new Date();

      return ctx.prisma.$transaction(async (tx) => {
        const updated = await tx.liveStream.update({
          where: { id: live.id },
          data: {
            title: input.title,
            scheduledAt,
            status: input.status,
            startedAt: input.status === "LIVE" && live.status !== "LIVE" ? now : undefined,
            endedAt: input.status === "ENDED" && live.status !== "ENDED" ? now : undefined,
          },
        });
        await tx.liveProduct.deleteMany({ where: { liveId: live.id } });
        if (input.productIds.length > 0) {
          await tx.liveProduct.createMany({
            data: input.productIds.map((productId, index) => ({
              liveId: live.id,
              productId,
              sortOrder: index,
              isPinned: index === 0,
            })),
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_LIVE_UPDATED",
            entity: "LiveStream",
            entityId: live.id,
            detail: { status: input.status, productCount: input.productIds.length },
          },
        });
        return updated;
      });
    }),

  deleteLive: sellerProcedure
    .input(z.object({ liveId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const live = await tx.liveStream.findFirst({
          where: { id: input.liveId, hostId: ctx.session.user.id },
          select: { id: true, title: true },
        });
        if (!live) {
          throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบไลฟ์ของคุณ" });
        }
        await tx.liveChatMessage.deleteMany({ where: { liveId: live.id } });
        await tx.liveProduct.deleteMany({ where: { liveId: live.id } });
        await tx.liveStream.delete({ where: { id: live.id } });
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_LIVE_DELETED",
            entity: "LiveStream",
            entityId: live.id,
            detail: { title: live.title },
          },
        });
        return { ok: true };
      });
    }),

  // สินค้าของร้าน
  products: sellerProcedure.query(async ({ ctx }) => {
    return ctx.prisma.product.findMany({
      where: { shopId: ctx.shop.id },
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { name: true } },
        images: { take: 1, orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }] },
        _count: { select: { orderItems: true } },
      },
    });
  }),

  // เพิ่มสินค้า
  createProduct: sellerProcedure
    .input(sellerProductInputSchema.omit({ status: true }).extend({ imageUrl: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const category = await ctx.prisma.category.findUnique({
        where: { id: input.categoryId },
        select: { id: true },
      });
      if (!category) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "ไม่พบหมวดหมู่ที่เลือก" });
      }
      return ctx.prisma.$transaction(async (tx) => {
        const product = await tx.product.create({
          data: {
            shopId: ctx.shop.id,
            categoryId: input.categoryId,
            name: input.name,
            slug: slugify(input.name),
            description: input.description,
            basePrice: input.basePrice,
            stock: input.stock,
            unit: input.unit || "ชิ้น",
            status: "DRAFT",
            approvalStatus: "PENDING",
            submittedAt: new Date(),
            images: input.imageUrl
              ? { create: { url: input.imageUrl, isCover: true } }
              : undefined,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_PRODUCT_CREATED",
            entity: "Product",
            entityId: product.id,
            detail: { name: product.name, shopId: ctx.shop.id },
          },
        });
        return product;
      });
    }),

  updateProduct: sellerProcedure
    .input(sellerProductInputSchema.extend({ productId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const product = await ctx.prisma.product.findFirst({
        where: { id: input.productId, shopId: ctx.shop.id },
        include: { images: true },
      });
      if (!product) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบสินค้าในร้านของคุณ" });
      }
      const category = await ctx.prisma.category.findUnique({
        where: { id: input.categoryId },
        select: { id: true },
      });
      if (!category) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "ไม่พบหมวดหมู่ที่เลือก" });
      }
      const contentChanged =
        product.name !== input.name ||
        product.categoryId !== input.categoryId ||
        product.description !== input.description ||
        product.basePrice !== input.basePrice ||
        product.unit !== input.unit ||
        (product.images[0]?.url ?? "") !== (input.imageUrl?.trim() ?? "");
      const nextApprovalStatus = contentChanged ? "PENDING" : product.approvalStatus;
      const nextStatus = input.status === "ACTIVE" && nextApprovalStatus !== "APPROVED"
        ? "DRAFT"
        : input.status;

      return ctx.prisma.$transaction(async (tx) => {
        const updated = await tx.product.update({
          where: { id: product.id },
          data: {
            name: input.name,
            categoryId: input.categoryId,
            description: input.description,
            basePrice: input.basePrice,
            stock: input.stock,
            unit: input.unit || "ชิ้น",
            status: nextStatus,
            approvalStatus: nextApprovalStatus,
            submittedAt: contentChanged ? new Date() : product.submittedAt,
            reviewedAt: contentChanged ? null : product.reviewedAt,
            reviewedBy: contentChanged ? null : product.reviewedBy,
          },
        });
        await tx.productImage.deleteMany({ where: { productId: product.id } });
        if (input.imageUrl?.trim()) {
          await tx.productImage.create({
            data: {
              productId: product.id,
              url: input.imageUrl.trim(),
              sortOrder: 0,
              isCover: true,
            },
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_PRODUCT_UPDATED",
            entity: "Product",
            entityId: product.id,
            detail: {
              name: updated.name,
              status: updated.status,
              approvalStatus: updated.approvalStatus,
              contentChanged,
            },
          },
        });
        return updated;
      });
    }),

  setProductStatus: sellerProcedure
    .input(z.object({ productId: z.string(), status: sellerProductStatusSchema }))
    .mutation(async ({ ctx, input }) => {
      const product = await ctx.prisma.product.findFirst({
        where: { id: input.productId, shopId: ctx.shop.id },
        select: { id: true, approvalStatus: true },
      });
      if (!product) {
        throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบสินค้าในร้านของคุณ" });
      }
      if (input.status === "ACTIVE" && product.approvalStatus !== "APPROVED") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "เปิดขายได้หลังแอดมินอนุมัติสินค้าแล้วเท่านั้น",
        });
      }
      return ctx.prisma.product.update({
        where: { id: product.id },
        data: { status: input.status },
      });
    }),

  deleteProduct: sellerProcedure
    .input(z.object({ productId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const product = await tx.product.findFirst({
          where: { id: input.productId, shopId: ctx.shop.id },
          select: { id: true, name: true },
        });
        if (!product) {
          throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบสินค้าในร้านของคุณ" });
        }
        const orderItems = await tx.orderItem.count({ where: { productId: product.id } });
        if (orderItems > 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "ลบไม่ได้เพราะมีประวัติคำสั่งซื้อแล้ว ให้ซ่อนสินค้านี้แทน",
          });
        }
        await tx.cartItem.deleteMany({ where: { productId: product.id } });
        await tx.wishlist.deleteMany({ where: { productId: product.id } });
        await tx.review.deleteMany({ where: { productId: product.id } });
        await tx.clipProduct.deleteMany({ where: { productId: product.id } });
        await tx.liveProduct.deleteMany({ where: { productId: product.id } });
        await tx.productImage.deleteMany({ where: { productId: product.id } });
        await tx.productVariant.deleteMany({ where: { productId: product.id } });
        await tx.product.delete({ where: { id: product.id } });
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_PRODUCT_DELETED",
            entity: "Product",
            entityId: product.id,
            detail: { name: product.name, shopId: ctx.shop.id },
          },
        });
        return { ok: true };
      });
    }),

  updateShipment: sellerProcedure
    .input(
      z.object({
        subOrderId: z.string(),
        carrier: z.string().trim().optional(),
        trackingNo: z.string().trim().optional(),
        status: sellerShipmentStatusSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const carrier = input.carrier?.trim() || null;
      const trackingNo = input.trackingNo?.trim() || null;
      if (input.status !== "PREPARING" && (!carrier || !trackingNo)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "กรุณากรอกขนส่งและเลขพัสดุเมื่อเริ่มจัดส่ง",
        });
      }

      return ctx.prisma.$transaction(async (tx) => {
        const subOrder = await tx.subOrder.findFirstOrThrow({
          where: { id: input.subOrderId, shopId: ctx.shop.id },
          select: {
            id: true,
            orderId: true,
            status: true,
            order: {
              select: {
                id: true,
                orderNo: true,
                userId: true,
                status: true,
                payment: { select: { status: true } },
              },
            },
          },
        });

        if (subOrder.order.payment?.status !== "CONFIRMED") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "อัปเดตจัดส่งได้หลังแอดมินยืนยันการชำระเงินแล้วเท่านั้น",
          });
        }
        if (["PENDING_PAYMENT", "CANCELLED", "REFUNDED", "COMPLETED"].includes(subOrder.status)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "สถานะออเดอร์นี้ไม่สามารถแก้ไขการจัดส่งจากฝั่งร้านค้าได้",
          });
        }

        const now = new Date();
        const isShipping = input.status === "PICKED_UP" || input.status === "IN_TRANSIT";
        const shipment = await tx.shipment.upsert({
          where: { subOrderId: input.subOrderId },
          create: {
            subOrderId: input.subOrderId,
            carrier,
            trackingNo,
            status: input.status,
            shippedAt: isShipping ? now : undefined,
          },
          update: {
            carrier,
            trackingNo,
            status: input.status,
            shippedAt: isShipping ? now : undefined,
          },
        });

        await tx.subOrder.update({
          where: { id: input.subOrderId },
          data: { status: isShipping ? "SHIPPED" : "PROCESSING" },
        });

        const openSubOrders = await tx.subOrder.findMany({
          where: {
            orderId: subOrder.orderId,
            status: { notIn: ["CANCELLED", "REFUNDED", "COMPLETED"] },
          },
          select: { status: true },
        });
        const nextOrderStatus = openSubOrders.every((order) => order.status === "SHIPPED")
          ? "SHIPPED"
          : "PROCESSING";
        await tx.order.update({
          where: { id: subOrder.orderId },
          data: { status: nextOrderStatus },
        });

        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_SHIPMENT_UPDATED",
            entity: "SubOrder",
            entityId: input.subOrderId,
            detail: { carrier, trackingNo, status: input.status },
          },
        });

        await tx.notification.create({
          data: {
            userId: subOrder.order.userId,
            title: "ร้านค้าอัปเดตการจัดส่ง",
            body: trackingNo
              ? `ออเดอร์ ${subOrder.order.orderNo} มีเลขพัสดุ ${trackingNo}`
              : `ออเดอร์ ${subOrder.order.orderNo} อัปเดตสถานะจัดส่งแล้ว`,
            iconName: "Truck",
            link: `/order/${subOrder.order.id}`,
          },
        });

        return shipment;
      });
    }),

  // ข้อมูลกระเป๋าเงิน + ประวัติ
  wallet: sellerProcedure.query(async ({ ctx }) => {
    const [wallet, withdrawals, payoutAccounts, payoutHoldSetting, heldPayoutRows] = await Promise.all([
      ctx.prisma.wallet.upsert({
        where: { shopId: ctx.shop.id },
        update: {},
        create: { shopId: ctx.shop.id },
        include: {
          transactions: { orderBy: { createdAt: "desc" }, take: 100 },
        },
      }),
      ctx.prisma.withdrawal.findMany({
        where: { shopId: ctx.shop.id },
        orderBy: { requestedAt: "desc" },
        take: 100,
      }),
      ctx.prisma.shopPayoutAccount.findMany({
        where: { shopId: ctx.shop.id, isActive: true },
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      }),
      ctx.prisma.setting.findUnique({ where: { key: "payout_hold_days" } }),
      ctx.prisma.subOrder.findMany({
        where: {
          shopId: ctx.shop.id,
          status: "COMPLETED",
          payoutReleased: false,
          payoutAmount: { gt: 0 },
          shipment: { deliveredAt: { not: null } },
        },
        take: 20,
        select: {
          id: true,
          payoutAmount: true,
          order: { select: { orderNo: true } },
          shipment: { select: { deliveredAt: true } },
          items: { take: 2, select: { productName: true, quantity: true } },
        },
      }),
    ]);
    const payoutHoldDays = Number(payoutHoldSetting?.value ?? 0);
    const safeHoldDays = Number.isFinite(payoutHoldDays) ? payoutHoldDays : 0;
    const heldPayouts = heldPayoutRows
      .map((row) => {
        const deliveredAt = row.shipment?.deliveredAt;
        return {
          ...row,
          releaseAt: deliveredAt ? new Date(deliveredAt.getTime() + safeHoldDays * DAY_MS) : null,
        };
      })
      .sort((a, b) => (a.releaseAt?.getTime() ?? 0) - (b.releaseAt?.getTime() ?? 0));
    return { wallet, withdrawals, payoutAccounts, heldPayouts, payoutHoldDays: safeHoldDays };
  }),

  createPayoutAccount: sellerProcedure
    .input(payoutAccountInputSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const activeCount = await tx.shopPayoutAccount.count({
          where: { shopId: ctx.shop.id, isActive: true },
        });
        const isDefault = input.isDefault ?? activeCount === 0;
        if (isDefault) {
          await tx.shopPayoutAccount.updateMany({
            where: { shopId: ctx.shop.id },
            data: { isDefault: false },
          });
        }
        const account = await tx.shopPayoutAccount.create({
          data: {
            shopId: ctx.shop.id,
            bankName: input.bankName,
            bankAccount: input.bankAccount,
            bankAccName: input.bankAccName,
            label: input.label?.trim() || null,
            isDefault,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_PAYOUT_ACCOUNT_CREATED",
            entity: "ShopPayoutAccount",
            entityId: account.id,
            detail: { shopId: ctx.shop.id, bankName: account.bankName, isDefault: account.isDefault },
          },
        });
        return account;
      });
    }),

  updatePayoutAccount: sellerProcedure
    .input(payoutAccountInputSchema.extend({ accountId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const existing = await tx.shopPayoutAccount.findFirst({
          where: { id: input.accountId, shopId: ctx.shop.id, isActive: true },
          select: { id: true },
        });
        if (!existing) {
          throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบบัญชีรับเงินของร้านนี้" });
        }
        if (input.isDefault) {
          await tx.shopPayoutAccount.updateMany({
            where: { shopId: ctx.shop.id },
            data: { isDefault: false },
          });
        }
        const account = await tx.shopPayoutAccount.update({
          where: { id: existing.id },
          data: {
            bankName: input.bankName,
            bankAccount: input.bankAccount,
            bankAccName: input.bankAccName,
            label: input.label?.trim() || null,
            ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_PAYOUT_ACCOUNT_UPDATED",
            entity: "ShopPayoutAccount",
            entityId: account.id,
            detail: { shopId: ctx.shop.id, bankName: account.bankName, isDefault: account.isDefault },
          },
        });
        return account;
      });
    }),

  setDefaultPayoutAccount: sellerProcedure
    .input(z.object({ accountId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const account = await tx.shopPayoutAccount.findFirst({
          where: { id: input.accountId, shopId: ctx.shop.id, isActive: true },
          select: { id: true },
        });
        if (!account) {
          throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบบัญชีรับเงินของร้านนี้" });
        }
        await tx.shopPayoutAccount.updateMany({
          where: { shopId: ctx.shop.id },
          data: { isDefault: false },
        });
        return tx.shopPayoutAccount.update({
          where: { id: account.id },
          data: { isDefault: true },
        });
      });
    }),

  deletePayoutAccount: sellerProcedure
    .input(z.object({ accountId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx) => {
        const account = await tx.shopPayoutAccount.findFirst({
          where: { id: input.accountId, shopId: ctx.shop.id, isActive: true },
          select: { id: true, isDefault: true },
        });
        if (!account) {
          throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบบัญชีรับเงินของร้านนี้" });
        }
        await tx.shopPayoutAccount.update({
          where: { id: account.id },
          data: { isActive: false, isDefault: false },
        });
        if (account.isDefault) {
          const nextDefault = await tx.shopPayoutAccount.findFirst({
            where: { shopId: ctx.shop.id, isActive: true },
            orderBy: { updatedAt: "desc" },
            select: { id: true },
          });
          if (nextDefault) {
            await tx.shopPayoutAccount.update({
              where: { id: nextDefault.id },
              data: { isDefault: true },
            });
          }
        }
        await tx.auditLog.create({
          data: {
            actorId: ctx.session.user.id,
            action: "SELLER_PAYOUT_ACCOUNT_DELETED",
            entity: "ShopPayoutAccount",
            entityId: account.id,
            detail: { shopId: ctx.shop.id },
          },
        });
        return { ok: true };
      });
    }),

  // ขอถอนเงิน — หักจากยอดถอนได้ทันที (hold)
  requestWithdrawal: sellerProcedure
    .input(
      z.object({
        amount: z.number().min(2000, "ถอนขั้นต่ำ ฿20"),
        payoutAccountId: z.string().optional(),
        bankName: z.string().trim().optional(),
        bankAccount: z.string().trim().optional(),
        bankAccName: z.string().trim().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const wallet = await ctx.prisma.wallet.findUniqueOrThrow({
        where: { shopId: ctx.shop.id },
      });
      if (wallet.balance < input.amount) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "ยอดเงินถอนได้ไม่เพียงพอ",
        });
      }
      return ctx.prisma.$transaction(async (tx) => {
        let payoutAccount: {
          bankName: string;
          bankAccount: string;
          bankAccName: string;
        } | null = null;
        if (input.payoutAccountId) {
          payoutAccount = await tx.shopPayoutAccount.findFirst({
            where: { id: input.payoutAccountId, shopId: ctx.shop.id, isActive: true },
            select: { bankName: true, bankAccount: true, bankAccName: true },
          });
          if (!payoutAccount) {
            throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบบัญชีรับเงินที่เลือก" });
          }
        } else if (input.bankName && input.bankAccount && input.bankAccName) {
          payoutAccount = {
            bankName: input.bankName,
            bankAccount: input.bankAccount,
            bankAccName: input.bankAccName,
          };
        }
        if (!payoutAccount) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "กรุณาเลือกหรือกรอกบัญชีรับเงิน" });
        }
        const w = await tx.withdrawal.create({
          data: {
            shopId: ctx.shop.id,
            amount: input.amount,
            bankName: payoutAccount.bankName,
            bankAccount: payoutAccount.bankAccount,
            bankAccName: payoutAccount.bankAccName,
          },
        });
        await postWalletTx(tx, {
          walletId: wallet.id,
          type: "WITHDRAWAL",
          amount: -input.amount,
          target: "balance",
          refType: "Withdrawal",
          refId: w.id,
          note: "คำขอถอนเงิน (รอดำเนินการ)",
        });
        return w;
      });
    }),
});
