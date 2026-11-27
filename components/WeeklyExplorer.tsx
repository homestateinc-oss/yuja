"use client";
import { useMemo, useState } from "react";
import { VENUE_CATEGORIES } from "@/lib/categories";
import type { AREAS as AreasT, Region } from "@/lib/regions";
import { DAYS, TIME_SLOTS, type VenueCategory } from "@/lib/types";
import type { VenueLite } from "@/lib/view";
import { Heatmap, HeatmapTable } from "./Heatmap";
import { StatusBadge } from "./StatusBadge";

type AreaDef = (typeof AreasT)[number];
const word = (v: number) => (v >= 0.9 ? "Very high" : v >= 0.75 ? "High" : v >= 0.55 ? "Active" : v >= 0.35 ? "Moderate" : v > 0.05 ? "Low" : "Minimal");

export function WeeklyExplorer({ venues, regions, areas }: { venues: VenueLite[]; regions: Region[]; areas: AreaDef[] }) {
  const [region, setRegion] = useState("");
  const [area, setArea] = useState("");
  const [cat, setCat] = useState("");
  const [cell, setCell] = useState<{ d: number; s: number }>({ d: 5, s: 3 });
  const [table, setTable] = useState(false);
  const pool = useMemo(() => venues.filter((v) => (!region || v.region === region) && (!area || v.areaId === area) && (!cat || v.category === cat)), [venues, region, area, cat]);
  const matrix = useMemo(() => {
    const m = Array.from({ length: 7 }, () => [0, 0, 0, 0, 0]);
    // weight each venue's pattern by its activity score so busy districts dominate
    pool.forEach((v) => v.pattern.forEach((r, d) => r.forEach((x, s) => (m[d][s] += x * (0.3 + v.score / 100)))));
    const max = Math.max(1e-9, ...m.flat());
    return m.map((r) => r.map((x) => x / max));
  }, [pool]);
  const peaks = useMemo(() => {
    const byDay = matrix.map((r, d) => ({ d, s: r.indexOf(Math.max(...r)), v: Math.max(...r) }));
    return byDay;
  }, [matrix]);
  const busiestDays = [...matrix.map((r, d) => ({ d, v: r.reduce((a, b) => a + b, 0) }))].sort((a, b) => b.v - a.v).slice(0, 3);
  const busiestSlots = TIME_SLOTS.map((t, s) => ({ s, v: matrix.reduce((a, r) => a + r[s], 0) })).sort((a, b) => b.v - a.v).slice(0, 2);
  const topAt = [...pool].sort((a, b) => b.pattern[cell.d][cell.s] * 60 + b.score * 0.4 - (a.pattern[cell.d][cell.s] * 60 + a.score * 0.4)).slice(0, 12);

  return (
    <div className="space-y-4">
      <div className="panel p-3 flex flex-wrap gap-2 items-center">
        <select className="select" value={region} onChange={(e) => { setRegion(e.target.value); setArea(""); }}><option value="">All regions</option>{regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <select className="select" value={area} onChange={(e) => setArea(e.target.value)}><option value="">All areas</option>{areas.filter((a) => !region || a.region === region).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <select className="select" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{(Object.keys(VENUE_CATEGORIES) as VenueCategory[]).map((c) => <option key={c} value={c}>{VENUE_CATEGORIES[c].label}</option>)}</select>
        <span className="text-[12px] text-[var(--text-3)] num">{pool.length} venues</span>
        <span className="ml-auto"><StatusBadge status="estimated" label="Model estimate" /></span>
      </div>
      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-4">
        <section className="panel p-4">
          <div className="flex justify-between items-center mb-3"><h2 className="label">Weekly heatmap — best estimated visiting times</h2><button className="chip" onClick={() => setTable(!table)}>{table ? "Show heatmap" : "Show as table"}</button></div>
          {table ? <HeatmapTable matrix={matrix} /> : <Heatmap matrix={matrix} caption="Hover a cell for its value" />}
          <div className="grid grid-cols-5 gap-1 mt-3">
            {TIME_SLOTS.map((t, s) => <button key={t.id} onClick={() => setCell({ ...cell, s })} className={`chip justify-center ${cell.s === s ? "chip-on" : ""}`}>{t.label}</button>)}
          </div>
          <div className="grid grid-cols-7 gap-1 mt-1">
            {DAYS.map((d, i) => <button key={d} onClick={() => setCell({ ...cell, d: i })} className={`chip justify-center ${cell.d === i ? "chip-on" : ""}`}>{d}</button>)}
          </div>
          <p className="text-[11px] text-[var(--text-3)] mt-3">
            Built from per-venue category priors, published opening hours and sourced events, weighted by each venue&apos;s activity score. It is not observed foot traffic. When a licensed foot-traffic provider is connected, its historical curves replace the priors.
          </p>
        </section>
        <section className="panel p-4 space-y-4">
          <div>
            <h2 className="label mb-2">Summary</h2>
            <div className="text-[13px] space-y-1">
              <div><span className="text-[var(--text-3)]">Historically busiest days (est.): </span>{busiestDays.map((x) => DAYS[x.d]).join(", ")}</div>
              <div><span className="text-[var(--text-3)]">Busiest time slots (est.): </span>{busiestSlots.map((x) => TIME_SLOTS[x.s].label).join(", ")}</div>
              <div><span className="text-[var(--text-3)]">Current public activity: </span>no live reading from connected sources</div>
            </div>
          </div>
          <table className="data">
            <thead><tr><th>Day</th><th>Peak time</th><th>Predicted activity</th></tr></thead>
            <tbody>{peaks.map((p) => <tr key={p.d}><td>{DAYS[p.d]}</td><td>{TIME_SLOTS[p.s].label}</td><td>{word(p.v)}</td></tr>)}</tbody>
          </table>
        </section>
      </div>
      <section className="panel p-4">
        <h2 className="label mb-2">Top venues · {DAYS[cell.d]} {TIME_SLOTS[cell.s].label} ({TIME_SLOTS[cell.s].hours})</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {topAt.map((v) => (
            <div key={v.id} className="panel-2 p-2.5 text-[13px] flex justify-between gap-2">
              <div className="min-w-0"><div className="truncate font-medium">{VENUE_CATEGORIES[v.category].icon} {v.name}</div><div className="text-[11px] text-[var(--text-3)] truncate">{v.address}</div></div>
              <div className="text-right shrink-0"><div className="num">{Math.round(v.pattern[cell.d][cell.s] * 100)}</div><div className="text-[10px] text-[var(--text-3)]">{word(v.pattern[cell.d][cell.s])}</div></div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
