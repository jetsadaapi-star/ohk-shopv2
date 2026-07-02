import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { auth } from "@/server/auth";
import { prisma } from "@/lib/prisma";

/** Context — แนบ session + prisma ให้ทุก procedure */
export async function createTRPCContext() {
  const session = await auth();
  return { session, prisma };
}
type Context = Awaited<ReturnType<typeof createTRPCContext>>;

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

/** ต้องล็อกอิน */
export const protectedProcedure = t.procedure.use(async ({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "กรุณาเข้าสู่ระบบ" });
  }

  const user = await ctx.prisma.user.findUnique({
    where: { id: ctx.session.user.id },
    select: { role: true },
  });
  if (!user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "ไม่พบบัญชีผู้ใช้" });
  }

  const session = {
    ...ctx.session,
    user: { ...ctx.session.user, role: user.role },
  };
  return next({ ctx: { ...ctx, session } });
});

/** ต้องเป็นแอดมิน/สตาฟ */
export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  const role = ctx.session.user.role;
  if (role !== "ADMIN" && role !== "STAFF") {
    throw new TRPCError({ code: "FORBIDDEN", message: "เฉพาะผู้ดูแลระบบ" });
  }
  return next({ ctx });
});

/** ต้องเป็นเจ้าของร้าน — แนบ shop ให้ ctx */
export const sellerProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  const shop = await ctx.prisma.shop.findUnique({
    where: { ownerId: ctx.session.user.id },
  });
  if (!shop) {
    throw new TRPCError({ code: "FORBIDDEN", message: "ยังไม่มีร้านค้า" });
  }
  return next({ ctx: { ...ctx, shop } });
});
