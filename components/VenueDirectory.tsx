"use client";

import { useMemo, useState } from "react";
import { VENUE_CATEGORIES } from "@/lib/categories";
import { JurisdictionTabs, jurisdictionMatch } from "./JurisdictionTabs";
import type { VenueCategory } from "@/lib/types";

// Plain, always-visible list of every venue/business, grouped by area.
// Lives on the home page so the actual places are the first thing people see.

export interface DirRow {
  id: string;
  name: string;
  nameLocal?: string;
  category: VenueCategory;
  region: string;
  areaId?: string;
  areaName: string;
  address?: string;
  lat: number;
  lng: number;
  rating?: number;
  reviews?: number;
  score: number;
  unverified: boolean;
  jurisdiction?: string;
  nightlife?: boolean;
}

export function VenueDirectory({ rows, regions = [] }: { rows: DirRow[]; regions?: { id: string; name: string }[] }) {
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("all");
  const [cat, setCat] = useState("all");
  const [juris, setJuris] = useState("all");

  // region + search first, so the category buttons can show counts for what's in view
  const regional = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (region === "all" || r.region === region) &&
        (!needle || `${r.name} ${r.nameLocal || ""} ${r.address || ""} ${r.areaName} ${VENUE_CATEGORIES[r.category]?.label || ""} ${r.category}`.toLowerCase().includes(needle)),
    );
  }, [rows, q, region]);
  const base = useMemo(() => regional.filter((r) => jurisdictionMatch(r, juris)), [regional, juris]);
  const filtered = useMemo(() => (cat === "all" ? base : cat === "nightlife" ? base.filter((r) => r.nightlife) : base.filter((r) => r.category === cat)), [base, cat]);

  const groups = useMemo(() => {
    const m = new Map<string, DirRow[]>();
    for (const r of filtered) m.set(r.areaName, [...(m.get(r.areaName) || []), r]);
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [filtered]);

  const cats = useMemo(() => {
    const c = new Map<string, number>();
    for (const r of base) c.set(r.category, (c.get(r.category) || 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1]);
  }, [base]);

  const searching = q.trim().length > 0 || region !== "all" || cat !== "all" || juris !== "all";

  return (
    <section className="panel p-4 min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h2 className="text-lg font-semibold">Korean businesses &amp; venues</h2>
        <span className="text-xs text-slate-400 font-mono">{filtered.length} of {rows.length}</span>
      </div>
      <JurisdictionTabs rows={regional} value={juris} onChange={setJuris} />
      <div role="tablist" aria-label="Filter by category" className="flex gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible pb-2 mb-2 -mx-1 px-1">
        <button role="tab" aria-selected={cat === "all"} onClick={() => setCat("all")} className={`chip !text-[12px] !py-1 !px-2.5 ${cat === "all" ? "chip-on" : ""}`}>
          All <span className="font-mono opacity-70">{base.length}</span>
        </button>
        <button role="tab" aria-selected={cat === "nightlife"} onClick={() => setCat(cat === "nightlife" ? "all" : "nightlife")} className={`chip !text-[12px] !py-1 !px-2.5 ${cat === "nightlife" ? "chip-on" : ""}`} title="Bars, karaoke, Korean pubs (pocha, soju, hof) and places open past midnight">
          <span aria-hidden>🌙</span> Nightlife <span className="font-mono opacity-70">{base.filter((r) => r.nightlife).length}</span>
        </button>
        {cats.map(([c, n]) => {
          const meta = VENUE_CATEGORIES[c as VenueCategory];
          return (
            <button key={c} role="tab" aria-selected={cat === c} onClick={() => setCat(cat === c ? "all" : c)} className={`chip !text-[12px] !py-1 !px-2.5 ${cat === c ? "chip-on" : ""}`}>
              <span aria-hidden>{meta?.icon}</span> {meta?.label || c} <span className="font-mono opacity-70">{n}</span>
            </button>
          );
        })}
      </div>
      <div className={`grid gap-2 mb-3 ${regions.length ? "sm:grid-cols-[1fr_auto]" : ""}`}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, street, town, 한글…"
          className="input w-full"
          aria-label="Search venues"
        />
        {regions.length > 0 && (
          <select value={region} onChange={(e) => { setRegion(e.target.value); setJuris("all"); }} className="input" aria-label="Region">
            <option value="all">All regions</option>
            {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
      </div>

      {groups.length === 0 && <p className="text-sm text-slate-400">No venues match.</p>}

      <div className="space-y-2">
        {groups.map(([area, list], i) => (
          <details key={area} open={searching || i < 3} className="rounded-lg border border-white/10">
            <summary className="cursor-pointer select-none px-3 py-2 flex justify-between gap-2 text-sm">
              <span className="font-medium">{area}</span>
              <span className="text-slate-400 font-mono">{list.length}</span>
            </summary>
            <ul className="divide-y divide-white/5">
              {list.map((r) => {
                const c = VENUE_CATEGORIES[r.category];
                return (
                  <li key={r.id} className="px-3 py-2 flex gap-3 items-start">
                    <span aria-hidden className="w-5 text-center shrink-0">{c?.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium break-words">
                        {r.name}
                        {r.nameLocal && <span className="text-slate-400 font-normal"> · {r.nameLocal}</span>}
                      </div>
                      <div className="text-xs text-slate-400 break-words">
                        {c?.label}
                        {r.address && <> · {r.address}</>}
                        {r.rating != null && <> · ★ {r.rating.toFixed(1)}{r.reviews ? ` (${r.reviews.toLocaleString()})` : ""}</>}
                        {r.unverified && <span className="text-amber-300/80"> · unverified</span>}
                      </div>
                    </div>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name} ${r.address || `${r.lat},${r.lng}`}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-sky-300 hover:underline shrink-0 pt-0.5"
                    >
                      Map ↗
                    </a>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </div>
    </section>
  );
}
