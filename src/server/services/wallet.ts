import type { Prisma, WalletTxType } from "@prisma/client";

/**
 * บันทึกธุรกรรมกระเป๋าเงิน (ledger) — เรียกภายใน prisma.$transaction เสมอ
 * amount: บวก = เงินเข้า, ลบ = เงินออก
 * target: "balance" = ยอดถอนได้ / "pending" = ยอดรอปล่อย
 */
export async function postWalletTx(
  tx: Prisma.TransactionClient,
  opts: {
    walletId: string;
    type: WalletTxType;
    amount: number;
    target: "balance" | "pending";
    refType?: string;
    refId?: string;
    note?: string;
  },
) {
  const where: Prisma.WalletWhereInput = { id: opts.walletId };
  if (opts.amount < 0) {
    if (opts.target === "balance") {
      where.balance = { gte: Math.abs(opts.amount) };
    } else {
      where.pending = { gte: Math.abs(opts.amount) };
    }
  }

  const result = await tx.wallet.updateMany({
    where,
    data:
      opts.target === "balance"
        ? { balance: { increment: opts.amount } }
        : { pending: { increment: opts.amount } },
  });

  if (result.count === 0) {
    throw new Error("ยอดเงินในกระเป๋าไม่เพียงพอ");
  }

  const updated = await tx.wallet.findUniqueOrThrow({
    where: { id: opts.walletId },
  });

  await tx.walletTransaction.create({
    data: {
      walletId: opts.walletId,
      type: opts.type,
      amount: opts.amount,
      balanceAfter: updated.balance,
      refType: opts.refType,
      refId: opts.refId,
      note: opts.note,
    },
  });

  return updated;
}

/** ย้ายเงินจาก pending -> balance (เมื่อจัดส่งสำเร็จ) */
export async function releasePending(
  tx: Prisma.TransactionClient,
  walletId: string,
  amount: number,
  refId: string,
) {
  await postWalletTx(tx, {
    walletId,
    type: "SALE_INCOME",
    amount: -amount,
    target: "pending",
    refType: "SubOrder",
    refId,
    note: "ปล่อยยอดรอเข้ากระเป๋า (จัดส่งสำเร็จ)",
  });
  await postWalletTx(tx, {
    walletId,
    type: "SALE_INCOME",
    amount,
    target: "balance",
    refType: "SubOrder",
    refId,
    note: "ยอดขายพร้อมถอน",
  });
}
