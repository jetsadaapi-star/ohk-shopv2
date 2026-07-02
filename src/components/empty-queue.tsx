import { Inbox } from "lucide-react";

export function EmptyQueue({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-neutral-300 bg-white p-10 text-center shadow-sm">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400">
        <Inbox className="h-6 w-6" />
      </div>
      <p className="mt-3 text-sm font-semibold text-neutral-700">{text}</p>
    </div>
  );
}
