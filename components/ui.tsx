import Link from "next/link";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="text-[13px] text-[var(--text-2)] mt-1 max-w-3xl">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, action, children, className = "" }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`panel p-4 min-w-0 ${className}`}>
      {(title || action) && <div className="flex items-center justify-between mb-3 gap-2"><h2 className="label">{title}</h2>{action}</div>}
      {children}
    </section>
  );
}

export function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="panel p-4">
      <div className="label">{label}</div>
      <div className="text-2xl font-semibold num mt-1">{value}</div>
      {note && <div className="text-[11px] text-[var(--text-3)] mt-1">{note}</div>}
    </div>
  );
}

export function MoreLink({ href, children = "View all →" }: { href: string; children?: React.ReactNode }) {
  return <Link href={href} className="text-[12px] text-blue-300 hover:underline">{children}</Link>;
}

export function Bar({ value, max = 100 }: { value: number; max?: number }) {
  return <div className="h-1.5 rounded-full bg-[#121a30] overflow-hidden w-full"><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-500" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} /></div>;
}
