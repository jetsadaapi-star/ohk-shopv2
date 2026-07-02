"use client";

import { useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Loader2,
  PackageCheck,
  Plus,
  Star,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { trpc } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatBaht } from "@/lib/utils";

const WITHDRAW_STATUS: Record<string, string> = {
  REQUESTED: "รอดำเนินการ",
  APPROVED: "อนุมัติแล้ว",
  PAID: "โอนเงินแล้ว",
  REJECTED: "ปฏิเสธ",
};

const blankAccountForm = {
  id: "",
  label: "",
  bankName: "",
  bankAccount: "",
  bankAccName: "",
  isDefault: false,
};

export default function SellerWalletPage() {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.seller.wallet.useQuery();
  const [form, setForm] = useState({
    amount: "",
    bankName: "",
    bankAccount: "",
    bankAccName: "",
  });
  const [accountForm, setAccountForm] = useState(blankAccountForm);
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [selectedPayoutAccountId, setSelectedPayoutAccountId] = useState("");
  const [requested, setRequested] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const latestBank = useMemo(() => data?.withdrawals[0] ?? null, [data?.withdrawals]);

  const refreshWallet = () => utils.seller.wallet.invalidate();
  const createAccount = trpc.seller.createPayoutAccount.useMutation({
    onSuccess: (account) => {
      refreshWallet();
      setSelectedPayoutAccountId(account.id);
      setAccountForm(blankAccountForm);
      setShowAccountForm(false);
    },
  });
  const updateAccount = trpc.seller.updatePayoutAccount.useMutation({
    onSuccess: (account) => {
      refreshWallet();
      setSelectedPayoutAccountId(account.id);
      setAccountForm(blankAccountForm);
      setShowAccountForm(false);
    },
  });
  const setDefaultAccount = trpc.seller.setDefaultPayoutAccount.useMutation({
    onSuccess: (account) => {
      refreshWallet();
      setSelectedPayoutAccountId(account.id);
    },
  });
  const deleteAccount = trpc.seller.deletePayoutAccount.useMutation({
    onSuccess: () => {
      refreshWallet();
      setSelectedPayoutAccountId("");
    },
  });

  const request = trpc.seller.requestWithdrawal.useMutation({
    onSuccess: () => {
      refreshWallet();
      setForm({ amount: "", bankName: "", bankAccount: "", bankAccName: "" });
      setRequested(true);
      window.setTimeout(() => setRequested(false), 3000);
    },
  });

  if (isLoading || !data) {
    return <p className="text-sm text-neutral-400">กำลังโหลด...</p>;
  }

  const payoutAccounts = data.payoutAccounts;
  const selectedAccount =
    payoutAccounts.find((account) => account.id === selectedPayoutAccountId) ??
    payoutAccounts.find((account) => account.isDefault) ??
    payoutAccounts[0] ??
    null;
  const manualBankName = form.bankName || latestBank?.bankName || "";
  const manualBankAccount = form.bankAccount || latestBank?.bankAccount || "";
  const manualBankAccName = form.bankAccName || latestBank?.bankAccName || "";
  const bankName = selectedAccount?.bankName ?? manualBankName;
  const bankAccount = selectedAccount?.bankAccount ?? manualBankAccount;
  const bankAccName = selectedAccount?.bankAccName ?? manualBankAccName;
  const withdrawAmount = Math.round(Number(form.amount) * 100);
  const accountPending =
    createAccount.isPending ||
    updateAccount.isPending ||
    setDefaultAccount.isPending ||
    deleteAccount.isPending;
  const heldPayoutTotal = data.heldPayouts.reduce((sum, item) => sum + item.payoutAmount, 0);
  const canRequest =
    Number.isFinite(withdrawAmount) &&
    withdrawAmount >= 2000 &&
    withdrawAmount <= data.wallet.balance &&
    bankName.trim().length > 0 &&
    bankAccount.trim().length > 0 &&
    bankAccName.trim().length > 0 &&
    !request.isPending;

  function openCreateAccount() {
    setAccountForm({ ...blankAccountForm, isDefault: payoutAccounts.length === 0 });
    setShowAccountForm(true);
  }

  function openEditAccount(account: (typeof payoutAccounts)[number]) {
    setAccountForm({
      id: account.id,
      label: account.label ?? "",
      bankName: account.bankName,
      bankAccount: account.bankAccount,
      bankAccName: account.bankAccName,
      isDefault: account.isDefault,
    });
    setShowAccountForm(true);
  }

  function submitAccount() {
    const payload = {
      label: accountForm.label.trim() || undefined,
      bankName: accountForm.bankName.trim(),
      bankAccount: accountForm.bankAccount.trim(),
      bankAccName: accountForm.bankAccName.trim(),
      isDefault: accountForm.isDefault,
    };
    if (accountForm.id) {
      updateAccount.mutate({ accountId: accountForm.id, ...payload });
      return;
    }
    createAccount.mutate(payload);
  }

  function exportWithdrawals() {
    if (!data) return;
    const rows = [
      ["id", "status", "amount", "bank_name", "bank_account", "bank_account_name", "requested_at", "processed_at", "proof_url", "note"],
      ...data.withdrawals.map((withdrawal) => [
        withdrawal.id,
        WITHDRAW_STATUS[withdrawal.status] ?? withdrawal.status,
        String(withdrawal.amount / 100),
        withdrawal.bankName,
        withdrawal.bankAccount,
        withdrawal.bankAccName,
        withdrawal.requestedAt.toISOString(),
        withdrawal.processedAt?.toISOString() ?? "",
        withdrawal.proofUrl ?? "",
        withdrawal.note ?? "",
      ]),
    ];
    downloadCsv(`seller-withdrawals-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  }

  function exportLedger() {
    if (!data) return;
    const rows = [
      ["id", "type", "amount", "balance_after", "ref_type", "ref_id", "note", "created_at"],
      ...data.wallet.transactions.map((tx) => [
        tx.id,
        tx.type,
        String(tx.amount / 100),
        String(tx.balanceAfter / 100),
        tx.refType ?? "",
        tx.refId ?? "",
        tx.note ?? "",
        tx.createdAt.toISOString(),
      ]),
    ];
    downloadCsv(`seller-wallet-ledger-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  }

  function exportHeldPayouts() {
    if (!data) return;
    const rows = [
      ["sub_order_id", "order_no", "amount", "delivered_at", "release_at", "items"],
      ...data.heldPayouts.map((item) => [
        item.id,
        item.order.orderNo,
        String(item.payoutAmount / 100),
        item.shipment?.deliveredAt?.toISOString() ?? "",
        item.releaseAt?.toISOString() ?? "",
        item.items.map((orderItem) => `${orderItem.productName} x${orderItem.quantity}`).join(" | "),
      ]),
    ];
    downloadCsv(`seller-held-payouts-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg bg-neutral-950 p-5 text-white shadow-sm">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
          Wallet
        </p>
        <h1 className="mt-2 text-3xl font-black">กระเป๋าเงินร้านค้า</h1>
        <p className="mt-2 text-sm text-white/70">
          จัดการยอดเงิน บัญชีรับเงิน และคำขอถอนของร้าน
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-neutral-500">
            <Wallet className="h-4 w-4 text-orange-600" /> ยอดถอนได้
          </div>
          <div className="mt-2 text-3xl font-black text-orange-600">
            {formatBaht(data.wallet.balance)}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-bold text-neutral-500">ยอดรอปล่อย</div>
          <div className="mt-2 text-3xl font-black text-amber-500">
            {formatBaht(data.wallet.pending)}
          </div>
          <p className="mt-1 text-xs text-neutral-400">
            ถือเงิน {data.payoutHoldDays} วันหลังจัดส่งสำเร็จ
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-neutral-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-black text-neutral-950">ยอดรอปล่อยตามออเดอร์</h2>
            <p className="mt-1 text-sm text-neutral-500">
              {data.heldPayouts.length === 0
                ? "ไม่มีรายการที่รอครบกำหนด"
                : `${data.heldPayouts.length} รายการ รวม ${formatBaht(heldPayoutTotal)}`}
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" disabled={data.heldPayouts.length === 0} onClick={exportHeldPayouts}>
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>
        {data.heldPayouts.length === 0 ? (
          <div className="p-5">
            <div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-6 text-center">
              <PackageCheck className="mx-auto h-10 w-10 text-neutral-300" />
              <div className="mt-3 text-sm font-black text-neutral-950">ไม่มีเงินค้างรอปล่อย</div>
              <p className="mt-1 text-sm text-neutral-500">
                เมื่อออเดอร์ถูกปิดงานและยังอยู่ในช่วงถือเงิน รายการจะมาแสดงที่นี่
              </p>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 p-5 lg:grid-cols-2">
            {data.heldPayouts.map((item) => {
              const releaseAt = item.releaseAt ? new Date(item.releaseAt) : null;
              const deliveredAt = item.shipment?.deliveredAt ? new Date(item.shipment.deliveredAt) : null;
              const isDue = releaseAt ? releaseAt.getTime() <= nowMs : false;
              return (
                <div key={item.id} className="rounded-lg border border-amber-200 bg-amber-50/50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-neutral-950">{item.order.orderNo}</div>
                      <div className="mt-1 text-xs leading-5 text-neutral-500">
                        {item.items.map((orderItem) => `${orderItem.productName} x${orderItem.quantity}`).join(", ")}
                      </div>
                    </div>
                    <div className="text-right text-sm font-black text-amber-700">{formatBaht(item.payoutAmount)}</div>
                  </div>
                  <div className="mt-4 grid gap-2 text-xs text-neutral-600 sm:grid-cols-2">
                    <div className="rounded-lg bg-white p-3">
                      <div className="font-bold text-neutral-400">จัดส่งสำเร็จ</div>
                      <div className="mt-1 font-semibold text-neutral-800">
                        {deliveredAt ? formatDate(deliveredAt) : "-"}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white p-3">
                      <div className="flex items-center gap-1 font-bold text-neutral-400">
                        <Clock className="h-3.5 w-3.5" /> ปล่อยยอด
                      </div>
                      <div className={`mt-1 font-semibold ${isDue ? "text-emerald-700" : "text-neutral-800"}`}>
                        {releaseAt ? formatDate(releaseAt) : "-"}
                      </div>
                    </div>
                  </div>
                  {isDue && (
                    <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
                      ครบกำหนดแล้ว ระบบจะปล่อยยอดเมื่อ cron ทำงาน
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-neutral-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-black text-neutral-950">บัญชีรับเงิน</h2>
            <p className="mt-1 text-sm text-neutral-500">
              ร้านสามารถบันทึกหลายบัญชีและเลือกบัญชีตอนขอถอนเงินได้
            </p>
          </div>
          <Button type="button" onClick={openCreateAccount}>
            <Plus className="h-4 w-4" />
            เพิ่มบัญชี
          </Button>
        </div>

        <div className="space-y-3 p-5">
          {payoutAccounts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-6 text-center">
              <Banknote className="mx-auto h-10 w-10 text-neutral-300" />
              <div className="mt-3 text-sm font-black text-neutral-950">ยังไม่มีบัญชีรับเงิน</div>
              <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-neutral-500">
                เพิ่มบัญชีธนาคารของร้านเพื่อใช้ถอนเงินได้เร็วขึ้น และลดการกรอกข้อมูลซ้ำ
              </p>
              {latestBank && (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={() => {
                    setAccountForm({
                      id: "",
                      label: "บัญชีจากประวัติล่าสุด",
                      bankName: latestBank.bankName,
                      bankAccount: latestBank.bankAccount,
                      bankAccName: latestBank.bankAccName,
                      isDefault: true,
                    });
                    setShowAccountForm(true);
                  }}
                >
                  ใช้บัญชีล่าสุดมาบันทึก
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {payoutAccounts.map((account) => (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => setSelectedPayoutAccountId(account.id)}
                  className={`rounded-lg border p-4 text-left transition ${
                    selectedAccount?.id === account.id
                      ? "border-orange-300 bg-orange-50 ring-2 ring-orange-100"
                      : "border-neutral-200 bg-white hover:border-orange-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="font-black text-neutral-950">{account.label || account.bankName}</div>
                        {account.isDefault && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                            ค่าเริ่มต้น
                          </span>
                        )}
                      </div>
                      <div className="mt-1 break-words text-sm text-neutral-600">
                        {account.bankName} · {account.bankAccount} · {account.bankAccName}
                      </div>
                    </div>
                    <Banknote className="h-5 w-5 shrink-0 text-orange-600" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {!account.isDefault && (
                      <SmallAction
                        disabled={accountPending}
                        onClick={(event) => {
                          event.stopPropagation();
                          setDefaultAccount.mutate({ accountId: account.id });
                        }}
                      >
                        <Star className="h-4 w-4" /> ตั้งค่าเริ่มต้น
                      </SmallAction>
                    )}
                    <SmallAction
                      disabled={accountPending}
                      onClick={(event) => {
                        event.stopPropagation();
                        openEditAccount(account);
                      }}
                    >
                      <Edit3 className="h-4 w-4" /> แก้ไข
                    </SmallAction>
                    <SmallAction
                      danger
                      disabled={accountPending}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (window.confirm("ลบบัญชีรับเงินนี้?")) {
                          deleteAccount.mutate({ accountId: account.id });
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" /> ลบ
                    </SmallAction>
                  </div>
                </button>
              ))}
            </div>
          )}

          {showAccountForm && (
            <div className="rounded-lg border border-orange-200 bg-orange-50/40 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-black text-neutral-950">
                    {accountForm.id ? "แก้ไขบัญชีรับเงิน" : "เพิ่มบัญชีรับเงิน"}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">
                    ข้อมูลนี้ใช้เป็น master account ส่วนคำขอถอนจะเก็บ snapshot แยกต่างหาก
                  </p>
                </div>
                <button
                  type="button"
                  className="rounded-lg p-2 text-neutral-500 hover:bg-white hover:text-neutral-800"
                  onClick={() => {
                    setShowAccountForm(false);
                    setAccountForm(blankAccountForm);
                  }}
                  aria-label="ปิดฟอร์มบัญชีรับเงิน"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field
                  label="ชื่อเรียกบัญชี"
                  value={accountForm.label}
                  onChange={(v) => setAccountForm({ ...accountForm, label: v })}
                />
                <Field
                  label="ธนาคาร"
                  value={accountForm.bankName}
                  onChange={(v) => setAccountForm({ ...accountForm, bankName: v })}
                />
                <Field
                  label="เลขบัญชี"
                  value={accountForm.bankAccount}
                  onChange={(v) => setAccountForm({ ...accountForm, bankAccount: v })}
                />
                <Field
                  label="ชื่อบัญชี"
                  value={accountForm.bankAccName}
                  onChange={(v) => setAccountForm({ ...accountForm, bankAccName: v })}
                />
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-neutral-700">
                <input
                  type="checkbox"
                  checked={accountForm.isDefault}
                  onChange={(event) => setAccountForm({ ...accountForm, isDefault: event.target.checked })}
                  className="h-4 w-4 rounded border-neutral-300 text-orange-600"
                />
                ตั้งเป็นบัญชีเริ่มต้น
              </label>
              {(createAccount.error || updateAccount.error) && (
                <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {createAccount.error?.message || updateAccount.error?.message}
                </p>
              )}
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  disabled={accountPending}
                  onClick={() => {
                    setShowAccountForm(false);
                    setAccountForm(blankAccountForm);
                  }}
                >
                  ยกเลิก
                </Button>
                <Button
                  type="button"
                  disabled={
                    accountPending ||
                    !accountForm.bankName.trim() ||
                    !accountForm.bankAccount.trim() ||
                    !accountForm.bankAccName.trim()
                  }
                  onClick={submitAccount}
                >
                  {accountPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {accountForm.id ? "บันทึกบัญชี" : "เพิ่มบัญชี"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-black text-neutral-950">ขอถอนเงิน</h2>
          <p className="mt-1 text-sm text-neutral-500">
            เลือกบัญชีรับเงินหรือกรอกบัญชีชั่วคราวสำหรับคำขอนี้
          </p>
        </div>
        {selectedAccount ? (
          <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700">
                <Banknote className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-emerald-950">บัญชีที่เลือก</div>
                <div className="mt-1 break-words text-xs leading-5 text-emerald-800">
                  {selectedAccount.bankName} · {selectedAccount.bankAccount} · {selectedAccount.bankAccName}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="ธนาคาร"
              value={manualBankName}
              onChange={(v) => setForm({ ...form, bankName: v })}
            />
            <Field
              label="เลขบัญชี"
              value={manualBankAccount}
              onChange={(v) => setForm({ ...form, bankAccount: v })}
            />
            <Field
              label="ชื่อบัญชี"
              value={manualBankAccName}
              onChange={(v) => setForm({ ...form, bankAccName: v })}
            />
          </div>
        )}
        <Field
          label="จำนวนเงิน (บาท)"
          value={form.amount}
          onChange={(v) => setForm({ ...form, amount: v })}
        />
        {request.error && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
            {request.error.message}
          </p>
        )}
        {withdrawAmount > data.wallet.balance && (
          <p className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-600">
            จำนวนเงินมากกว่ายอดถอนได้
          </p>
        )}
        {requested && (
          <p className="rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
            ส่งคำขอถอนเงินแล้ว
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={data.wallet.balance < 2000}
            onClick={() => setForm((prev) => ({ ...prev, amount: String(data.wallet.balance / 100) }))}
          >
            ถอนเต็มยอด
          </Button>
          <Button
            disabled={!canRequest}
            onClick={() =>
              request.mutate({
                amount: withdrawAmount,
                payoutAccountId: selectedAccount?.id,
                bankName: selectedAccount ? undefined : bankName,
                bankAccount: selectedAccount ? undefined : bankAccount,
                bankAccName: selectedAccount ? undefined : bankAccName,
              })
            }
          >
            {request.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : requested ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : null}
            {requested ? "ส่งคำขอแล้ว" : "ส่งคำขอถอนเงิน"}
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-black text-neutral-950">ประวัติการถอนเงิน</h2>
            <Button type="button" variant="outline" size="sm" disabled={data.withdrawals.length === 0} onClick={exportWithdrawals}>
              <Download className="h-4 w-4" />
              Export
            </Button>
          </div>
          {data.withdrawals.length === 0 ? (
            <p className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-6 text-center text-sm text-neutral-500">ยังไม่มีรายการ</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {data.withdrawals.map((w) => (
                <li key={w.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="min-w-0">
                    <div className="font-semibold text-neutral-950">{formatBaht(w.amount)}</div>
                    <div className="mt-1 break-words text-xs leading-5 text-neutral-500">
                      {w.bankName} · {w.bankAccount} · {w.bankAccName}
                    </div>
                    <div className="mt-1 text-xs text-neutral-400">
                      ขอถอน {formatDate(w.requestedAt)}
                      {w.processedAt ? ` · ดำเนินการ ${formatDate(w.processedAt)}` : ""}
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-neutral-600">{WITHDRAW_STATUS[w.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-black text-neutral-950">ความเคลื่อนไหวล่าสุด</h2>
              <p className="mt-1 text-xs text-neutral-500">แสดง 100 รายการล่าสุด</p>
            </div>
            <Button type="button" variant="outline" size="sm" disabled={data.wallet.transactions.length === 0} onClick={exportLedger}>
              <Download className="h-4 w-4" />
              Export
            </Button>
          </div>
          {data.wallet.transactions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-6 text-center text-sm text-neutral-500">ยังไม่มีรายการ</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {data.wallet.transactions.map((t) => (
                <li key={t.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="min-w-0">
                    <div className="font-semibold text-neutral-700">{t.note ?? t.type}</div>
                    <div className="mt-1 text-xs text-neutral-400">
                      {formatDate(t.createdAt)}
                      {t.refType ? ` · ${t.refType}${t.refId ? ` ${t.refId.slice(0, 8)}` : ""}` : ""}
                    </div>
                    <div className="mt-1 text-xs text-neutral-500">
                      ยอดคงเหลือหลังรายการ {formatBaht(t.balanceAfter)}
                    </div>
                  </div>
                  <span className={`text-sm font-black ${t.amount >= 0 ? "text-orange-600" : "text-red-600"}`}>
                    {t.amount >= 0 ? "+" : ""}
                    {formatBaht(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function formatDate(value: Date) {
  return value.toLocaleDateString("th-TH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

function SmallAction({
  children,
  disabled,
  danger,
  onClick,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  danger?: boolean;
  onClick: (event: React.SyntheticEvent<HTMLSpanElement>) => void;
}) {
  return (
    <span
      role="button"
      tabIndex={0}
      aria-disabled={disabled}
      onClick={(event) => {
        if (!disabled) onClick(event);
      }}
      onKeyDown={(event) => {
        if (!disabled && (event.key === "Enter" || event.key === " ")) onClick(event);
      }}
      className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border px-3 text-xs font-bold ${
        danger
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-neutral-200 bg-white text-neutral-700"
      } ${disabled ? "pointer-events-none opacity-50" : "hover:bg-neutral-50"}`}
    >
      {children}
    </span>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="text-xs font-bold text-neutral-500">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
      />
    </div>
  );
}
