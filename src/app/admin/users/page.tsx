"use client";

import type { inferRouterOutputs } from "@trpc/server";
import {
  CalendarDays,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  Save,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  UserCog,
  UserRound,
  Users,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  AdminConfirmDialog,
  Field,
  AdminModal,
  AdminPage,
  AdminPanel,
  AdminStatCard,
  AdminToastStack,
  type AdminToast,
  EmptyState,
  inputClass,
  Loading,
  StatusBadge,
} from "@/components/admin-ui";

type UserRow = inferRouterOutputs<AppRouter>["admin"]["users"][number];
type UserRole = UserRow["role"];
type RoleFilter = "ALL" | "OPERATORS" | UserRole;
type UserForm = {
  id: string;
  name: string;
  phone: string;
  email: string;
  avatarUrl: string;
  role: UserRole;
};
type PasswordForm = {
  user: UserRow;
  password: string;
  confirmPassword: string;
};

const ROLES = ["CUSTOMER", "SELLER", "STAFF", "ADMIN"] as const;
const ROLE_LABEL: Record<UserRole, string> = {
  CUSTOMER: "ลูกค้า",
  SELLER: "ผู้ขาย",
  STAFF: "ทีมงาน",
  ADMIN: "ผู้ดูแล",
};
const ROLE_DESCRIPTION: Record<UserRole, string> = {
  CUSTOMER: "ใช้งานหน้าร้านและคำสั่งซื้อของตัวเอง",
  SELLER: "จัดการร้าน สินค้า ออเดอร์ และกระเป๋าร้าน",
  STAFF: "ช่วยดูแลงานปฏิบัติการในระบบหลังบ้าน",
  ADMIN: "เข้าถึงและจัดการระบบหลังบ้านทั้งหมด",
};
const ROLE_ACCENT: Record<UserRole, string> = {
  CUSTOMER: "bg-slate-50 text-slate-700 ring-slate-200",
  SELLER: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  STAFF: "bg-blue-50 text-blue-700 ring-blue-200",
  ADMIN: "bg-violet-50 text-violet-700 ring-violet-200",
};

export default function AdminUsersPage() {
  const utils = trpc.useUtils();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [selectedUser, setSelectedUser] = useState<UserRow | null>(null);
  const [editingUser, setEditingUser] = useState<UserForm | null>(null);
  const [passwordForm, setPasswordForm] = useState<PasswordForm | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<UserRow | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [notices, setNotices] = useState<AdminToast[]>([]);
  const { data, isLoading } = trpc.admin.users.useQuery({ search }, { staleTime: 30_000 });
  const users = useMemo(() => data ?? [], [data]);

  const filtered = useMemo(() => {
    if (roleFilter === "ALL") return users;
    if (roleFilter === "OPERATORS") {
      return users.filter((user) => user.role === "ADMIN" || user.role === "STAFF");
    }
    return users.filter((user) => user.role === roleFilter);
  }, [roleFilter, users]);

  const stats = useMemo(() => {
    const admins = users.filter((user) => user.role === "ADMIN").length;
    const staff = users.filter((user) => user.role === "STAFF").length;
    const sellers = users.filter((user) => user.role === "SELLER").length;
    const customers = users.filter((user) => user.role === "CUSTOMER").length;
    return {
      total: users.length,
      operators: admins + staff,
      admins,
      staff,
      sellers,
      customers,
    };
  }, [users]);

  const showNotice = (notice: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const setRole = trpc.admin.setUserRole.useMutation({
    onSuccess: (_, vars) => {
      utils.admin.users.invalidate({ search });
      setSelectedUser(null);
      showNotice({
        tone: "success",
        title: "อัปเดตบทบาทแล้ว",
        message: `เปลี่ยนเป็น ${ROLE_LABEL[vars.role]}`,
      });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "อัปเดตบทบาทไม่สำเร็จ", message: error.message }),
  });
  const updateUser = trpc.admin.updateUser.useMutation({
    onSuccess: () => {
      utils.admin.users.invalidate({ search });
      setEditingUser(null);
      showNotice({ tone: "success", title: "บันทึกข้อมูลผู้ใช้แล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "บันทึกข้อมูลผู้ใช้ไม่สำเร็จ", message: error.message }),
  });
  const resetPassword = trpc.admin.resetUserPassword.useMutation({
    onSuccess: () => {
      setPasswordForm(null);
      showNotice({ tone: "success", title: "เปลี่ยนรหัสผ่านแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "เปลี่ยนรหัสผ่านไม่สำเร็จ", message: error.message }),
  });
  const deleteUser = trpc.admin.deleteUser.useMutation({
    onSuccess: () => {
      utils.admin.users.invalidate({ search });
      setConfirmDelete(null);
      showNotice({ tone: "success", title: "ลบผู้ใช้แล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "ลบผู้ใช้ไม่สำเร็จ", message: error.message }),
  });

  function openEdit(user: UserRow) {
    setEditingUser({
      id: user.id,
      name: user.name,
      phone: user.phone ?? "",
      email: user.email ?? "",
      avatarUrl: user.avatarUrl ?? "",
      role: user.role,
    });
  }

  function submitUser() {
    if (!editingUser) return;
    updateUser.mutate({
      userId: editingUser.id,
      name: editingUser.name.trim(),
      phone: editingUser.phone.trim() || undefined,
      email: editingUser.email.trim(),
      avatarUrl: editingUser.avatarUrl.trim() || undefined,
      role: editingUser.role,
    });
  }

  function openPasswordReset(user: UserRow) {
    setPasswordForm({ user, password: "", confirmPassword: "" });
    setShowPassword(false);
    setShowConfirmPassword(false);
  }

  async function uploadAvatar(file: File) {
    try {
      setUploadingAvatar(true);
      if (!file.type.startsWith("image/")) {
        throw new Error("กรุณาเลือกไฟล์รูปภาพ");
      }
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "อัปโหลดรูปไม่สำเร็จ");
      setEditingUser((prev) => prev ? { ...prev, avatarUrl: result.url! } : prev);
      showNotice({ tone: "success", title: "อัปโหลดรูปโปรไฟล์แล้ว" });
    } catch (error) {
      showNotice({
        tone: "error",
        title: "อัปโหลดรูปโปรไฟล์ไม่สำเร็จ",
        message: error instanceof Error ? error.message : "กรุณาลองใหม่",
      });
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  return (
    <AdminPage title="ผู้ใช้งาน" eyebrow="Accounts">
      <AdminToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <AdminPanel className="border-slate-200 bg-white" title="ศูนย์จัดการบัญชี" meta="ค้นหา ตรวจสอบ และปรับสิทธิ์ผู้ใช้งานในระบบ">
        <div className="grid gap-4 p-4 xl:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <AdminStatCard icon={<Users />} label="ผู้ใช้ตามผลค้นหา" value={stats.total.toLocaleString()} tone="blue" active={roleFilter === "ALL"} onClick={() => setRoleFilter("ALL")} />
              <AdminStatCard icon={<ShieldCheck />} label="ผู้ดูแล/ทีมงาน" value={stats.operators.toLocaleString()} tone="violet" active={roleFilter === "OPERATORS"} onClick={() => setRoleFilter("OPERATORS")} />
              <AdminStatCard icon={<Store />} label="ผู้ขาย" value={stats.sellers.toLocaleString()} tone="green" active={roleFilter === "SELLER"} onClick={() => setRoleFilter("SELLER")} />
              <AdminStatCard icon={<UserRound />} label="ลูกค้า" value={stats.customers.toLocaleString()} tone="slate" active={roleFilter === "CUSTOMER"} onClick={() => setRoleFilter("CUSTOMER")} />
            </div>

            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="ค้นหาชื่อ เบอร์โทร หรืออีเมล"
                  className={`${inputClass} w-full pl-9`}
                />
              </label>
              <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value as RoleFilter)} className={`${inputClass} w-full`}>
                <option value="ALL">ทุกบทบาท</option>
                <option value="OPERATORS">ผู้ดูแล/ทีมงาน</option>
                {ROLES.map((role) => (
                  <option key={role} value={role}>{ROLE_LABEL[role]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
              <KeyRound className="h-4 w-4 text-emerald-600" />
              โครงสร้างสิทธิ์
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
              <RoleMiniStat role="ADMIN" count={stats.admins} />
              <RoleMiniStat role="STAFF" count={stats.staff} />
              <RoleMiniStat role="SELLER" count={stats.sellers} />
              <RoleMiniStat role="CUSTOMER" count={stats.customers} />
            </div>
          </div>
        </div>
      </AdminPanel>

      <AdminPanel
        title="บัญชีผู้ใช้งาน"
        meta={`${filtered.length.toLocaleString()} จาก ${users.length.toLocaleString()} ผู้ใช้`}
      >
        {isLoading ? (
          <div className="p-4"><Loading /></div>
        ) : filtered.length === 0 ? (
          <div className="p-4"><EmptyState text="ไม่พบผู้ใช้งานตามเงื่อนไข" /></div>
        ) : (
          <>
            <div className="grid gap-3 p-4 xl:hidden">
              {filtered.map((user) => (
                <UserCard
                  key={user.id}
                  user={user}
                  onManage={setSelectedUser}
                  onEdit={openEdit}
                  onResetPassword={openPasswordReset}
                  onDelete={setConfirmDelete}
                />
              ))}
            </div>

            <div className="hidden xl:block">
              <table className="w-full table-fixed text-xs">
                <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                  <tr className="border-b border-slate-100">
                    <th className="w-[36%] px-3 py-2 font-semibold">บัญชี</th>
                    <th className="w-[24%] px-3 py-2 font-semibold">ติดต่อ</th>
                    <th className="px-3 py-2 font-semibold">บทบาท</th>
                    <th className="px-3 py-2 font-semibold">วันที่สมัคร</th>
                    <th className="w-[190px] px-3 py-2 text-right font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3">
                        <UserIdentity user={user} />
                      </td>
                      <td className="px-3 py-3">
                        <ContactBlock user={user} />
                      </td>
                      <td className="px-3 py-3">
                        <RolePill role={user.role} />
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                          {user.createdAt.toLocaleDateString("th-TH")}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => openEdit(user)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700" title="แก้ไข">
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => openPasswordReset(user)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-amber-200 hover:bg-amber-50 hover:text-amber-700" title="เปลี่ยนรหัสผ่าน">
                            <KeyRound className="h-4 w-4" />
                          </button>
                          <Button size="sm" variant="adminOutline" onClick={() => setSelectedUser(user)}>
                            <UserCog className="h-4 w-4" /> สิทธิ์
                          </Button>
                          <button type="button" onClick={() => setConfirmDelete(user)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700" title="ลบ">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </AdminPanel>

      {selectedUser && (
        <AdminModal title="จัดการบทบาทผู้ใช้" onClose={() => !setRole.isPending && setSelectedUser(null)} maxWidth="max-w-xl">
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <UserIdentity user={selectedUser} large />
              <div className="mt-3 grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
                <ContactLine icon={<Phone className="h-3.5 w-3.5" />} value={selectedUser.phone ?? "-"} />
                <ContactLine icon={<Mail className="h-3.5 w-3.5" />} value={selectedUser.email ?? "-"} />
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">เลือกบทบาท</div>
              <div className="mt-2 grid gap-2">
                {ROLES.map((role) => {
                  const selected = selectedUser.role === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      disabled={setRole.isPending || selected}
                      onClick={() => setRole.mutate({ userId: selectedUser.id, role })}
                      className={cn(
                        "flex items-start gap-3 rounded-lg border p-3 text-left transition",
                        selected
                          ? "border-slate-950 bg-white ring-2 ring-slate-950/5"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
                        "disabled:pointer-events-none disabled:opacity-70",
                      )}
                    >
                      <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1", ROLE_ACCENT[role])}>
                        {role === "SELLER" ? <Store className="h-4 w-4" /> : role === "CUSTOMER" ? <UserRound className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-950">{ROLE_LABEL[role]}</span>
                          {selected && <StatusBadge tone="green">ปัจจุบัน</StatusBadge>}
                        </div>
                        <div className="mt-0.5 text-xs leading-5 text-slate-500">{ROLE_DESCRIPTION[role]}</div>
                      </div>
                      {selected && <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </AdminModal>
      )}

      {editingUser && (
        <AdminModal title="แก้ไขข้อมูลผู้ใช้" onClose={() => !updateUser.isPending && !uploadingAvatar && setEditingUser(null)} maxWidth="max-w-2xl">
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-950 font-semibold text-white ring-1 ring-slate-200">
                {editingUser.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={editingUser.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials(editingUser.name)
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-950">{editingUser.name || "ผู้ใช้"}</div>
                <div className="mt-0.5 break-all text-xs text-slate-500">ID {editingUser.id}</div>
              </div>
              <Button
                size="sm"
                variant="adminOutline"
                disabled={uploadingAvatar || updateUser.isPending}
                onClick={() => avatarInputRef.current?.click()}
              >
                {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                อัปโหลด
              </Button>
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadAvatar(file);
              }}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ชื่อผู้ใช้">
                <input value={editingUser.name} onChange={(event) => setEditingUser((prev) => prev ? { ...prev, name: event.target.value } : prev)} className={`${inputClass} w-full`} />
              </Field>
              <Field label="บทบาท">
                <select value={editingUser.role} onChange={(event) => setEditingUser((prev) => prev ? { ...prev, role: event.target.value as UserRole } : prev)} className={`${inputClass} w-full`}>
                  {ROLES.map((role) => (
                    <option key={role} value={role}>{ROLE_LABEL[role]}</option>
                  ))}
                </select>
              </Field>
              <Field label="เบอร์โทร">
                <input value={editingUser.phone} onChange={(event) => setEditingUser((prev) => prev ? { ...prev, phone: event.target.value } : prev)} className={`${inputClass} w-full`} />
              </Field>
              <Field label="อีเมล">
                <input value={editingUser.email} onChange={(event) => setEditingUser((prev) => prev ? { ...prev, email: event.target.value } : prev)} className={`${inputClass} w-full`} />
              </Field>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-950">รูปโปรไฟล์</div>
                    <div className="mt-0.5 text-xs leading-5 text-slate-500">
                      รองรับ JPG, PNG และ WEBP ไม่เกิน 5MB หลังอัปโหลดแล้วกดบันทึกผู้ใช้เพื่อยืนยันการเปลี่ยนแปลง
                    </div>
                    {editingUser.avatarUrl && (
                      <div className="mt-2 break-all text-[11px] text-slate-400">{editingUser.avatarUrl}</div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="adminOutline"
                    disabled={uploadingAvatar || updateUser.isPending}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    เลือกรูป
                  </Button>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              การเปลี่ยนบทบาทเป็น action สำคัญ ระบบยังคง guard ผู้ดูแลระบบคนสุดท้ายและสิทธิ์ STAFF ไว้ฝั่ง backend
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <Button variant="adminOutline" disabled={updateUser.isPending || uploadingAvatar} onClick={() => setEditingUser(null)}>
                ยกเลิก
              </Button>
              <Button variant="admin" disabled={!editingUser.name.trim() || updateUser.isPending || uploadingAvatar} onClick={submitUser}>
                {updateUser.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                บันทึกผู้ใช้
              </Button>
            </div>
          </div>
        </AdminModal>
      )}

      {passwordForm && (
        <AdminModal title="เปลี่ยนรหัสผ่านผู้ใช้" onClose={() => !resetPassword.isPending && setPasswordForm(null)} maxWidth="max-w-xl">
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-amber-700 ring-1 ring-amber-200">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-slate-950">{passwordForm.user.name}</div>
                  <div className="mt-1 text-xs leading-5 text-amber-800">
                    รหัสผ่านใหม่จะใช้เข้าสู่ระบบด้วยเบอร์โทรของผู้ใช้นี้ ระบบจะไม่แสดงรหัสผ่านเดิม
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-3">
              <Field label="รหัสผ่านใหม่">
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordForm.password}
                    onChange={(event) => setPasswordForm((prev) => prev ? { ...prev, password: event.target.value } : prev)}
                    className={`${inputClass} w-full pr-11`}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "ซ่อนรหัสผ่านใหม่" : "แสดงรหัสผ่านใหม่"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>
              <Field label="ยืนยันรหัสผ่านใหม่">
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={passwordForm.confirmPassword}
                    onChange={(event) => setPasswordForm((prev) => prev ? { ...prev, confirmPassword: event.target.value } : prev)}
                    className={`${inputClass} w-full pr-11`}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                    onClick={() => setShowConfirmPassword((value) => !value)}
                    aria-label={showConfirmPassword ? "ซ่อนรหัสผ่านยืนยัน" : "แสดงรหัสผ่านยืนยัน"}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>
            </div>

            {passwordForm.password && passwordForm.password.length < 8 && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร
              </div>
            )}
            {passwordForm.confirmPassword && passwordForm.password !== passwordForm.confirmPassword && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                รหัสผ่านยืนยันไม่ตรงกัน
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <Button variant="adminOutline" disabled={resetPassword.isPending} onClick={() => setPasswordForm(null)}>
                ยกเลิก
              </Button>
              <Button
                variant="admin"
                disabled={
                  resetPassword.isPending ||
                  passwordForm.password.length < 8 ||
                  passwordForm.password !== passwordForm.confirmPassword
                }
                onClick={() =>
                  resetPassword.mutate({
                    userId: passwordForm.user.id,
                    password: passwordForm.password,
                  })
                }
              >
                {resetPassword.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                เปลี่ยนรหัสผ่าน
              </Button>
            </div>
          </div>
        </AdminModal>
      )}

      {confirmDelete && (
        <AdminConfirmDialog
          icon={<Trash2 className="h-5 w-5" />}
          title="ยืนยันการลบผู้ใช้"
          description={
            <>
              ต้องการลบ <span className="font-semibold text-slate-950">{confirmDelete.name}</span> ใช่ไหม?
              ระบบจะไม่อนุญาตหากผู้ใช้มีร้านค้า ออเดอร์ wallet คะแนน คอนเทนต์ หรือประวัติสำคัญแล้ว
            </>
          }
          pending={deleteUser.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteUser.mutate({ userId: confirmDelete.id })}
          confirmLabel={<><Trash2 className="h-4 w-4" /> ลบผู้ใช้</>}
        />
      )}
    </AdminPage>
  );
}

function RoleMiniStat({ role, count }: { role: UserRole; count: number }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-white p-3 ring-1 ring-slate-200">
      <div className="flex min-w-0 items-center gap-2">
        <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1", ROLE_ACCENT[role])}>
          {role === "SELLER" ? <Store className="h-4 w-4" /> : role === "CUSTOMER" ? <UserRound className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-slate-950">{ROLE_LABEL[role]}</div>
          <div className="truncate text-[11px] text-slate-500">{ROLE_DESCRIPTION[role]}</div>
        </div>
      </div>
      <div className="text-sm font-semibold text-slate-950">{count.toLocaleString()}</div>
    </div>
  );
}

function UserCard({
  user,
  onManage,
  onEdit,
  onResetPassword,
  onDelete,
}: {
  user: UserRow;
  onManage: (user: UserRow) => void;
  onEdit: (user: UserRow) => void;
  onResetPassword: (user: UserRow) => void;
  onDelete: (user: UserRow) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <UserIdentity user={user} />
        <RolePill role={user.role} />
      </div>
      <div className="mt-3 grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
        <ContactLine icon={<Phone className="h-3.5 w-3.5" />} value={user.phone ?? "-"} />
        <ContactLine icon={<Mail className="h-3.5 w-3.5" />} value={user.email ?? "-"} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
          <CalendarDays className="h-3.5 w-3.5" />
          {user.createdAt.toLocaleDateString("th-TH")}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => onEdit(user)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600" title="แก้ไข">
            <Edit3 className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => onResetPassword(user)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 text-amber-700" title="เปลี่ยนรหัสผ่าน">
            <KeyRound className="h-4 w-4" />
          </button>
          <Button size="sm" variant="adminOutline" onClick={() => onManage(user)}>
            <UserCog className="h-4 w-4" /> สิทธิ์
          </Button>
          <button type="button" onClick={() => onDelete(user)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600" title="ลบ">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function UserIdentity({ user, large = false }: { user: UserRow; large?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-950 font-semibold text-white ring-1 ring-slate-200",
          large ? "h-12 w-12 text-base" : "h-10 w-10 text-sm",
        )}
      >
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          initials(user.name)
        )}
      </div>
      <div className="min-w-0">
        <div className={cn("break-words font-semibold text-slate-950", large ? "text-base" : "text-sm")}>{user.name}</div>
        <div className="mt-0.5 break-all text-[11px] text-slate-400">ID {user.id.slice(0, 8)}</div>
      </div>
    </div>
  );
}

function ContactBlock({ user }: { user: UserRow }) {
  return (
    <div className="space-y-1.5">
      <ContactLine icon={<Phone className="h-3.5 w-3.5" />} value={user.phone ?? "-"} />
      <ContactLine icon={<Mail className="h-3.5 w-3.5" />} value={user.email ?? "-"} />
    </div>
  );
}

function ContactLine({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
      <span className="shrink-0 text-slate-400">{icon}</span>
      <span className="min-w-0 break-words">{value}</span>
    </div>
  );
}

function RolePill({ role }: { role: UserRole }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1", ROLE_ACCENT[role])}>
      {role === "SELLER" ? <Store className="h-3.5 w-3.5" /> : role === "CUSTOMER" ? <UserRound className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
      {ROLE_LABEL[role]}
    </span>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}
