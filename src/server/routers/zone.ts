import { router, publicProcedure } from "@/server/trpc";

export const zoneRouter = router({
  // รายชื่ออำเภอทั้งหมด พร้อมจำนวนร้านที่เปิดขาย
  list: publicProcedure.query(async ({ ctx }) => {
    return ctx.prisma.zone.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        _count: { select: { shops: true } },
      },
    });
  }),
});
