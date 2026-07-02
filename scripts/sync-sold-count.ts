import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.$transaction(
    async (tx) => {
      await tx.product.updateMany({ data: { soldCount: 0 } });

      const rows = await tx.orderItem.groupBy({
        by: ["productId"],
        where: {
          subOrder: {
            status: { in: ["PAID", "PROCESSING", "SHIPPED", "COMPLETED"] },
            order: {
              status: { in: ["PAID", "PROCESSING", "SHIPPED", "COMPLETED"] },
              payment: { status: "CONFIRMED" },
            },
          },
        },
        _sum: { quantity: true },
      });

      let totalQuantity = 0;
      for (const row of rows) {
        const quantity = row._sum.quantity ?? 0;
        totalQuantity += quantity;
        await tx.product.update({
          where: { id: row.productId },
          data: { soldCount: quantity },
        });
      }

      return {
        productCount: rows.length,
        totalQuantity,
      };
    },
    { timeout: 30_000 },
  );

  console.log(
    `Synced soldCount for ${result.productCount} products (${result.totalQuantity} sold units).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
