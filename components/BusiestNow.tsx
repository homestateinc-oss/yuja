"use client";

import { useMemo, useState } from "react";
import { VENUE_CATEGORIES } from "@/lib/categories";
import { JurisdictionTabs, jurisdictionMatch } from "./JurisdictionTabs";
import type { VenueCategory } from "@/lib/types";

// "Usually busiest now": venues ranked by TYPICAL activity for a day/time slot.
// The weekly pattern is a model estimate (category priors + published hours +
// listed events). The order also blends in the overall activity score (nearby
// venue density, cultural relevance, ratings when a provider key is configured).
// It describes places only. Nothing here observes who is inside.

export interface BusyRow {
  id: string;
  name: string;
  nameLocal?: string;
  category: VenueCategory;
  region: string;
  areaName: string;
  address?: string;
  lat: number;
  lng: number;
  score: number; // 0–100 overall activity score
  rating?: number;
  reviews?: number;
  jurisdiction?: string;
  nightlife?: boolean;
  /** 7×5 expected-activity matrix (Mon..Sun × morning..night), 0–1, flattened row-major */
  m: number[];
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SLOTS = ["Morning", "Lunch", "Afternoon", "Evening", "Night"];
const SLOT_HOURS = ["6–11 AM", "11 AM–2 PM", "2–5 PM", "5–9 PM", "9 PM–1 AM"];

function level(v: number) {
  if (v >= 0.9) return { label: "Usually peak", cls: "text-sky-100 bg-sky-500/30 border-sky-300/60" };
  if (v >= 0.75) return { label: "Usually very busy", cls: "text-sky-100 bg-sky-500/20 border-sky-400/50" };
  if (v >= 0.55) return { label: "Usually busy", cls: "text-sky-200 bg-sky-500/10 border-sky-500/40" };
  return { label: "Usually moderate", cls: "text-slate-300 border-white/15" };
}

export function BusiestNow({
  rows,
  now,
  regions = [],
  limit = 12,
}: {
  rows: BusyRow[];
  now: { day: number; slot: number } | null; // computed on the server in America/New_York
  regions?: { id: string; name: string }[];
  limit?: number;
}) {
  const start = now ?? { day: 0, slot: 0 };
  const [day, setDay] = useState(start.day);
  const [slot, setSlot] = useState(start.slot);
  const [cat, setCat] = useState<string>("all");
  const [region, setRegion] = useState("all");
  const [juris, setJuris] = useState("all");
  const isNow = !!now && day === now.day && slot === now.slot;

  const inRegion = useMemo(() => rows.filter((r) => region === "all" || r.region === region), [rows, region]);
  const ranked = useMemo(() => {
    const i = day * 5 + slot;
    return inRegion
      .filter((r) => jurisdictionMatch(r, juris))
      .map((r) => ({ r, e: r.m[i] ?? 0 }))
      .filter((x) => x.e >= 0.3)
      .map((x) => ({ ...x, rank: x.e * 0.6 + (x.r.score / 100) * 0.4 }))
      .sort((a, b) => b.rank - a.rank);
  }, [inRegion, day, slot, juris]);

  const cats = useMemo(() => {
    const c = new Map<string, number>();
    for (const x of ranked) c.set(x.r.category, (c.get(x.r.category) || 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1]);
  }, [ranked]);

  const [more, setMore] = useState(0);
  const pool = cat === "all" ? ranked : cat === "nightlife" ? ranked.filter((x) => x.r.nightlife) : ranked.filter((x) => x.r.category === cat);
  const shown = pool.slice(0, limit + more);

  return (
    <section className="panel p-4 min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
        <h2 className="text-lg font-semibold">
          Usually busiest {isNow ? "now" : "on"} · {DAYS[day]} {SLOTS[slot].toLowerCase()}
        </h2>
        <span className="chip" title="Typical pattern for this kind of place, adjusted for published hours and listed events. Not a live reading.">
          <span className="w-1.5 h-1.5 rounded-full bg-violet-400" /> Estimate
        </span>
      </div>
      <p className="text-xs text-slate-400 mb-3">
        Places that are typically at their busiest {SLOT_HOURS[slot]} (Eastern time), based on the kind of place, its opening hours
        and listed events. Not a live count of this specific venue.
      </p>

      <div className={`grid gap-2 mb-3 ${regions.length ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"}`}>
        <select className="input" value={day} onChange={(e) => { setDay(+e.target.value); setMore(0); }} aria-label="Day">
          {DAYS.map((d, i) => <option key={d} value={i}>{d}{now && i === now.day ? " (today)" : ""}</option>)}
        </select>
        <select className="input" value={slot} onChange={(e) => { setSlot(+e.target.value); setMore(0); }} aria-label="Time">
          {SLOTS.map((s, i) => <option key={s} value={i}>{s}{now && day === now.day && i === now.slot ? " (now)" : ""}</option>)}
        </select>
        {regions.length > 0 && (
          <select className="input col-span-2 sm:col-span-1" value={region} onChange={(e) => { setRegion(e.target.value); setJuris("all"); setMore(0); }} aria-label="Region">
            <option value="all">All regions</option>
            {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
      </div>

      <JurisdictionTabs rows={inRegion} value={juris} onChange={(v) => { setJuris(v); setMore(0); }} />
      <div role="tablist" aria-label="Filter by category" className="flex gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible pb-2 mb-2 -mx-1 px-1">
        <button role="tab" aria-selected={cat === "all"} onClick={() => { setCat("all"); setMore(0); }} className={`chip !text-[12px] !py-1 !px-2.5 ${cat === "all" ? "chip-on" : ""}`}>
          All <span className="font-mono opacity-70">{ranked.length}</span>
        </button>
        <button role="tab" aria-selected={cat === "nightlife"} onClick={() => { setCat(cat === "nightlife" ? "all" : "nightlife"); setMore(0); }} className={`chip !text-[12px] !py-1 !px-2.5 ${cat === "nightlife" ? "chip-on" : ""}`} title="Bars, karaoke, Korean pubs (pocha, soju, hof) and places open past midnight">
          <span aria-hidden>🌙</span> Nightlife <span className="font-mono opacity-70">{ranked.filter((x) => x.r.nightlife).length}</span>
        </button>
        {cats.map(([c, n]) => (
          <button key={c} role="tab" aria-selected={cat === c} onClick={() => { setCat(cat === c ? "all" : c); setMore(0); }} className={`chip !text-[12px] !py-1 !px-2.5 ${cat === c ? "chip-on" : ""}`}>
            <span aria-hidden>{VENUE_CATEGORIES[c as VenueCategory]?.icon}</span> {VENUE_CATEGORIES[c as VenueCategory]?.label || c} <span className="font-mono opacity-70">{n}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 && <p className="text-sm text-slate-400">Nothing expected to be busy at this time. Try another time or category.</p>}

      <ol className="divide-y divide-white/5">
        {shown.map(({ r, e }, i) => {
          const lv = level(e);
          const c = VENUE_CATEGORIES[r.category];
          return (
            <li key={r.id} className="py-2 flex gap-3 items-start">
              <span className="font-mono text-xs text-slate-500 w-5 text-right pt-1 shrink-0">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="font-medium break-words">
                  <span aria-hidden>{c?.icon}</span> {r.name}
                  {r.nameLocal && <span className="text-slate-400 font-normal"> · {r.nameLocal}</span>}
                </div>
                <div className="text-xs text-slate-400 break-words">
                  {r.areaName}
                  {r.address && <> · {r.address}</>}
                  {r.rating != null && <> · ★ {r.rating.toFixed(1)}{r.reviews ? ` (${r.reviews.toLocaleString()})` : ""}</>}
                </div>
                <div className="mt-1 h-1 rounded bg-white/5 overflow-hidden" aria-hidden>
                  <div className="h-full bg-sky-400/70" style={{ width: `${Math.round(e * 100)}%` }} />
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span className={`text-[11px] px-2 py-0.5 rounded-full border ${lv.cls}`}>{lv.label}</span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name} ${r.address || `${r.lat},${r.lng}`}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-sky-300 hover:underline"
                >
                  Map ↗
                </a>
              </div>
            </li>
          );
        })}
      </ol>
      {pool.length > shown.length && (
        <button onClick={() => setMore((m) => m + 15)} className="btn w-full justify-center mt-3 text-sm">
          Show more ({pool.length - shown.length} more)
        </button>
      )}
    </section>
  );
}
