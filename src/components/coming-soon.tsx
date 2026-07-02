export function ComingSoon({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <section className="mx-auto grid max-w-4xl overflow-hidden rounded-lg border border-orange-100 bg-white shadow-sm md:grid-cols-[1fr_320px]">
      <div className="p-8 sm:p-10">
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-lg bg-orange-100 text-orange-600 [&_svg]:h-7 [&_svg]:w-7">
          {icon}
        </div>
        <p className="mt-5 text-xs font-black uppercase tracking-[0.18em] text-teal-700">
          Coming Soon
        </p>
        <h1 className="mt-2 text-2xl font-black text-neutral-950">{title}</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-neutral-500">{desc}</p>
      </div>
      <div className="hidden bg-gradient-to-br from-orange-500 via-rose-500 to-teal-500 p-6 text-white md:flex md:flex-col md:justify-between">
        <div className="rounded-lg bg-white/16 p-4 ring-1 ring-white/20">
          <div className="text-sm font-black">OHK SHOP</div>
          <div className="mt-1 text-xs text-white/75">กำลังเตรียมประสบการณ์ใหม่</div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="h-20 rounded-lg bg-white/18" />
          <div className="h-20 rounded-lg bg-white/10" />
        </div>
      </div>
    </section>
  );
}
