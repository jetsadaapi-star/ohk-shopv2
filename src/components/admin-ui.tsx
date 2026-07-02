import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AdminPage({
  title,
  eyebrow,
  actions,
  children,
  className,
}: {
  title: string;
  eyebrow?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-4 text-sm", className)}>
      <section className="rounded-lg border border-slate-200 bg-white px-4 py-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          {eyebrow && (
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-600">
              {eyebrow}
            </div>
          )}
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{title}</h1>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </section>
      {children}
    </div>
  );
}

export function AdminHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white px-4 py-4 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <h1 className="text-xl font-semibold tracking-tight text-slate-950">{title}</h1>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
    </section>
  );
}

export function AdminPanel({
  title,
  meta,
  actions,
  children,
  className,
}: {
  title?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm", className)}>
      {(title || meta || actions) && (
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            {title && <h2 className="text-sm font-semibold text-slate-950">{title}</h2>}
            {meta && <div className="mt-0.5 text-xs text-slate-500">{meta}</div>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function DataTable({
  head,
  children,
  className,
}: {
  head: string[];
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm", className)}>
      <table className="w-full table-fixed text-xs">
        <thead className="bg-slate-50/80">
          <tr className="border-b border-slate-100 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
            {head.map((h, index) => (
              <th key={`${h}-${index}`} className="h-9 px-2.5 py-2 font-semibold break-words">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

export function TableCell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <td className={cn("px-2.5 py-2 align-middle text-xs leading-5 break-words text-slate-600", className)}>{children}</td>;
}

const statusTones = {
  slate: "border-slate-200 bg-slate-50 text-slate-700",
  blue: "border-blue-200 bg-blue-50 text-blue-700",
  green: "border-emerald-200 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  red: "border-red-200 bg-red-50 text-red-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
};

export function StatusBadge({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: keyof typeof statusTones;
}) {
  return (
    <span className={cn("inline-flex min-h-5 items-center rounded-full border px-2 text-[10px] font-semibold leading-4", statusTones[tone])}>
      {children}
    </span>
  );
}

const metricTones = {
  slate: "bg-slate-100 text-slate-700",
  blue: "bg-blue-100 text-blue-700",
  green: "bg-emerald-100 text-emerald-700",
  amber: "bg-amber-100 text-amber-700",
  violet: "bg-violet-100 text-violet-700",
};

type AdminTone = "slate" | "blue" | "green" | "amber" | "red" | "violet";

export function MetricCard({
  label,
  value,
  icon,
  tone = "slate",
  href,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
  tone?: keyof typeof metricTones;
  href?: string;
}) {
  const content = (
    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200/60">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-xs font-medium text-slate-500">{label}</div>
          <div className="mt-1 truncate text-xl font-semibold text-slate-950">{value}</div>
        </div>
        {icon && (
          <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg [&_svg]:h-5 [&_svg]:w-5", metricTones[tone])}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );

  if (!href) return content;
  return (
    <a href={href} className="block transition hover:-translate-y-0.5 hover:shadow-sm">
      {content}
    </a>
  );
}

export function AdminStatCard({
  label,
  value,
  icon,
  tone = "slate",
  active = false,
  onClick,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
  tone?: AdminTone;
  active?: boolean;
  onClick?: () => void;
}) {
  const toneClass = {
    slate: "bg-slate-100 text-slate-700",
    blue: "bg-blue-50 text-blue-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-700",
    violet: "bg-violet-50 text-violet-700",
  }[tone];
  const Comp = onClick ? "button" : "div";

  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm transition",
        onClick && "hover:border-slate-300 hover:shadow-md",
        active && "border-slate-950 ring-2 ring-slate-950/5",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-xs font-medium text-slate-500">{label}</div>
          <div className="mt-1 truncate text-xl font-semibold text-slate-950">{value}</div>
        </div>
        {icon && (
          <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg [&_svg]:h-4 [&_svg]:w-4", toneClass)}>
            {icon}
          </div>
        )}
      </div>
    </Comp>
  );
}

export type AdminToast = {
  id: number;
  tone: "success" | "error" | "info";
  title: string;
  message?: string;
};

export function AdminToastStack({
  notices,
  onClose,
}: {
  notices: AdminToast[];
  onClose: (id: number) => void;
}) {
  if (notices.length === 0) return null;

  return (
    <div className="fixed right-4 top-4 z-[120] w-[min(360px,calc(100vw-2rem))] space-y-2">
      {notices.map((notice) => {
        const toneClass = {
          success: "border-emerald-200 bg-emerald-50 text-emerald-700",
          error: "border-red-200 bg-red-50 text-red-700",
          info: "border-blue-200 bg-blue-50 text-blue-700",
        }[notice.tone];
        const Icon = notice.tone === "success" ? CheckCircle2 : notice.tone === "error" ? XCircle : Info;

        return (
          <div key={notice.id} className="rounded-lg border border-slate-200 bg-white p-3 shadow-lg shadow-slate-950/10">
            <div className="flex gap-3">
              <div className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border", toneClass)}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-950">{notice.title}</div>
                {notice.message && <div className="mt-0.5 text-xs leading-5 text-slate-500">{notice.message}</div>}
              </div>
              <button
                type="button"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                onClick={() => onClose(notice.id)}
                aria-label="ปิดแจ้งเตือน"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AdminModal({
  title,
  children,
  onClose,
  maxWidth = "max-w-2xl",
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  maxWidth?: string;
}) {
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
      <div className={cn("w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl", maxWidth)}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div className="text-base font-semibold text-slate-950">{title}</div>
          <button
            type="button"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-700"
            onClick={onClose}
            aria-label="ปิด"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[calc(100vh-9rem)] overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

export function AdminConfirmDialog({
  icon,
  title,
  description,
  cancelLabel = "ยกเลิก",
  confirmLabel,
  pending,
  onCancel,
  onConfirm,
}: {
  icon?: ReactNode;
  title: string;
  description: ReactNode;
  cancelLabel?: string;
  confirmLabel: ReactNode;
  pending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          {icon && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-700">
              {icon}
            </div>
          )}
          <div>
            <div className="text-base font-semibold text-slate-950">{title}</div>
            <div className="mt-1 text-sm leading-6 text-slate-600">{description}</div>
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={pending}
            onClick={onCancel}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-medium text-red-700 hover:bg-red-100 disabled:pointer-events-none disabled:opacity-50"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function InlineForm({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm", className)}>
      {children}
    </div>
  );
}

export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

export const inputClass =
  "h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10";

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 py-14 text-center text-sm text-slate-500">
      {text}
    </div>
  );
}

export function Loading() {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-5 py-14 text-center text-sm text-slate-500 shadow-sm">
      กำลังโหลด...
    </div>
  );
}
