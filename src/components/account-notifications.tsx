"use client";

import Link from "next/link";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { trpc } from "@/trpc/react";

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  link: string | null;
  isRead: boolean;
};

export function AccountNotifications({ notifications }: { notifications: NotificationItem[] }) {
  const router = useRouter();
  const unreadCount = notifications.filter((item) => !item.isRead).length;

  const markRead = trpc.account.markNotificationRead.useMutation({
    onSuccess: () => router.refresh(),
  });
  const markAll = trpc.account.markAllNotificationsRead.useMutation({
    onSuccess: () => router.refresh(),
  });

  const pending = markRead.isPending || markAll.isPending;

  return (
    <div>
      <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
            <Bell className="h-4 w-4" />
          </div>
          <h2 className="font-black text-neutral-950">แจ้งเตือน</h2>
        </div>
        {unreadCount > 0 && (
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => markAll.mutate()}>
            {markAll.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
            อ่านทั้งหมด
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="flex flex-col items-center p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400">
            <Bell className="h-6 w-6" />
          </div>
          <h3 className="mt-3 font-black text-neutral-950">ยังไม่มีแจ้งเตือน</h3>
          <p className="mt-2 text-sm leading-6 text-neutral-500">
            ข่าวสารและสถานะคำสั่งซื้อจะแสดงที่นี่
          </p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-100">
          {notifications.map((item) => (
            <div key={item.id} className="grid gap-2 p-4">
              <Link
                href={item.link ?? "/account"}
                onClick={() => {
                  if (!item.isRead) markRead.mutate({ id: item.id });
                }}
                className="block transition hover:text-orange-700"
              >
                <div className="flex gap-3">
                  <div className={`mt-1 h-2 w-2 shrink-0 rounded-full ${item.isRead ? "bg-neutral-200" : "bg-orange-500"}`} />
                  <div className="min-w-0">
                    <div className="line-clamp-1 text-sm font-black text-neutral-950">{item.title}</div>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-neutral-500">{item.body}</p>
                  </div>
                </div>
              </Link>
              {!item.isRead && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="ml-5 w-fit"
                  disabled={pending}
                  onClick={() => markRead.mutate({ id: item.id })}
                >
                  {markRead.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
                  อ่านแล้ว
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
