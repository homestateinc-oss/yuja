"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV = [
  { href: "/", label: "Overview", icon: "◎" },
  { href: "/map", label: "Live Map", icon: "⌖" },
  { href: "/region/dc", label: "Washington DC", icon: "DC" },
  { href: "/region/nj", label: "New Jersey", icon: "NJ" },
  { href: "/region/ny", label: "New York", icon: "NY" },
  { href: "/businesses", label: "Korean Businesses", icon: "▦" },
  { href: "/organizations", label: "Nonprofit Organizations", icon: "◈" },
  { href: "/events", label: "Events & Activities", icon: "◷" },
  { href: "/weekly", label: "Weekly Activity", icon: "▤" },
  { href: "/rankings", label: "Area Rankings", icon: "≡" },
  { href: "/analytics", label: "Analytics", icon: "◔" },
  { href: "/settings", label: "Settings", icon: "⚙" },
];

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  return (
    <>
      <button className="btn fixed left-3 top-3 z-50 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
      <aside className={`${open ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 fixed z-40 inset-y-0 left-0 w-60 border-r border-line bg-[#070b17] transition-transform`}>
        <div className="px-5 pt-5 pb-6">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 grid place-items-center text-sm font-bold">K</div>
            <div>
              <div className="font-semibold tracking-tight">K-Social Radar</div>
              <div className="text-[11px] text-[var(--text-3)]">Korean-American community intelligence</div>
            </div>
          </div>
        </div>
        <nav className="px-2 space-y-0.5">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] ${active(n.href) ? "bg-blue-500/15 text-white border border-blue-500/30" : "text-[var(--text-2)] hover:bg-white/5 border border-transparent"}`}>
              <span className="w-5 text-center text-[11px] font-mono text-[var(--text-3)]">{n.icon}</span>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="absolute bottom-0 inset-x-0 p-4 text-[10.5px] leading-relaxed text-[var(--text-3)] border-t border-line">
          Scores describe public activity and cultural relevance of <b>places</b> — never the identity of people there.
          <Link href="/admin" className="block mt-2 text-[var(--text-2)] hover:text-white">Administrator →</Link>
        </div>
      </aside>
    </>
  );
}
