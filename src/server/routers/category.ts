import { router, publicProcedure } from "@/server/trpc";

export const categoryRouter = router({
  // หมวดหมู่ระดับบนสุด (parentId = null)
  list: publicProcedure.query(async ({ ctx }) => {
    return ctx.prisma.category.findMany({
      where: { parentId: null },
      orderBy: { sortOrder: "asc" },
      include: { children: true },
    });
  }),
});
