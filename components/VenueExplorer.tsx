"use client";
import { useEffect, useMemo, useState } from "react";
import { VENUE_CATEGORIES } from "@/lib/categories";
import type { AREAS as AreasT, Region } from "@/lib/regions";
import type { ScoredVenue } from "@/lib/scoring";
import { DAYS, TIME_SLOTS, type VenueCategory } from "@/lib/types";
import { LevelPill } from "./ScoreBreakdown";
import { StatusBadge } from "./StatusBadge";
import { VenueDetail } from "./VenueDetail";

type AreaDef = (typeof AreasT)[number];
type Row = ScoredVenue & { distanceM?: number };

const SORTS = [
  ["activity", "Highest activity"], ["events", "Most events"], ["updated", "Most recently updated"],
  ["relevance", "Highest community relevance"], ["best_time", "Best predicted visiting time"], ["distance", "Distance"],
] as const;

export function VenueExplorer({ regions, areas, initial, categoryCounts }: { regions: Region[]; areas: AreaDef[]; initial?: Record<string, string>; categoryCounts?: Record<string, number> }) {
  const [f, setF] = useState<Record<string, string>>({ sort: "activity", ...initial });
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));

  const params = useMemo(() => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
    if (f.sort === "distance" && !f.near) p.delete("sort");
    p.set("limit", "300");
    return p.toString();
  }, [f]);

  useEffect(() => {
    setLoading(true);
    const ctrl = new AbortController();
    fetch(`/api/venues?${params}`, { signal: ctrl.signal }).then((r) => r.json()).then((j) => { setRows(j.venues); setTotal(j.total); }).catch(() => {}).finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [params]);

  const useMyLocation = () => navigator.geolocation?.getCurrentPosition((p) => setF((x) => ({ ...x, near: `${p.coords.latitude.toFixed(5)},${p.coords.longitude.toFixed(5)}`, radius: x.radius || "3000", sort: "distance" })));
  const areaOpts = areas.filter((a) => !f.region || a.region === f.region);
  const slotOk = f.day !== undefined && f.day !== "" && f.slot !== undefined && f.slot !== "";

  return (
    <div className="grid xl:grid-cols-[1fr_400px] gap-4">
      <div className="panel overflow-hidden">
        <div role="tablist" aria-label="Filter by category" className="px-3 pt-3 flex gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible pb-1">
          <button role="tab" aria-selected={!f.category} onClick={() => set("category", "")} className={`chip !text-[12px] !py-1 !px-2.5 ${!f.category ? "chip-on" : ""}`}>
            All {categoryCounts && <span className="font-mono opacity-70">{Object.values(categoryCounts).reduce((a, b) => a + b, 0)}</span>}
          </button>
          {(Object.keys(VENUE_CATEGORIES) as VenueCategory[])
            .filter((c) => !categoryCounts || categoryCounts[c])
            .sort((a, b) => (categoryCounts?.[b] || 0) - (categoryCounts?.[a] || 0))
            .map((c) => (
              <button key={c} role="tab" aria-selected={f.category === c} onClick={() => set("category", f.category === c ? "" : c)} className={`chip !text-[12px] !py-1 !px-2.5 ${f.category === c ? "chip-on" : ""}`}>
                <span aria-hidden>{VENUE_CATEGORIES[c].icon}</span> {VENUE_CATEGORIES[c].label}
                {categoryCounts && <span className="font-mono opacity-70">{categoryCounts[c]}</span>}
              </button>
            ))}
        </div>
        <div className="p-3 border-b border-line flex flex-wrap gap-2 items-center">
          <input className="input w-52" placeholder="Search name, address, cuisine…" value={f.q || ""} onChange={(e) => set("q", e.target.value)} />
          <select className="select" value={f.region || ""} onChange={(e) => setF((x) => ({ ...x, region: e.target.value, area: "" }))}>
            <option value="">All states / regions</option>{regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <select className="select" value={f.area || ""} onChange={(e) => set("area", e.target.value)}>
            <option value="">All cities / neighborhoods</option>{areaOpts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <input className="input w-24" placeholder="ZIP" value={f.zip || ""} onChange={(e) => set("zip", e.target.value.replace(/\D/g, "").slice(0, 5))} />
          <select className="select" value={f.minScore || ""} onChange={(e) => set("minScore", e.target.value)}>
            <option value="">Any activity score</option><option value="90">Exceptional (90+)</option><option value="75">Very active (75+)</option><option value="60">Active (60+)</option><option value="40">Moderate (40+)</option>
          </select>
          <select className="select" value={f.minRelevance || ""} onChange={(e) => set("minRelevance", e.target.value)}>
            <option value="">Any cultural relevance</option><option value="0.9">Very high (90+)</option><option value="0.8">High (80+)</option>
          </select>
          <select className="select" value={f.day ?? ""} onChange={(e) => set("day", e.target.value)}><option value="">Any day</option>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
          <select className="select" value={f.slot ?? ""} onChange={(e) => set("slot", e.target.value)}><option value="">Any time</option>{TIME_SLOTS.map((t, i) => <option key={t.id} value={i}>{t.label}</option>)}</select>
          <button className="btn" onClick={useMyLocation} title="Filter by distance from your location">⌖ Near me</button>
          {f.near && (
            <select className="select" value={f.radius || "3000"} onChange={(e) => set("radius", e.target.value)}>
              {[1000, 3000, 5000, 10000, 25000].map((r) => <option key={r} value={r}>within {r / 1000} km</option>)}
            </select>
          )}
          <select className="select" value={f.sort} onChange={(e) => set("sort", e.target.value)}>
            {SORTS.filter(([k]) => k !== "distance" || f.near).map(([k, l]) => <option key={k} value={k}>Sort: {l}</option>)}
          </select>
          <span className="ml-auto text-[12px] text-[var(--text-3)] num">{loading ? "…" : `${total} results`}</span>
        </div>
        <div className="overflow-auto scroll-thin" style={{ maxHeight: "calc(100vh - 260px)" }}>
          <table className="data">
            <thead><tr><th>Name</th><th>Category</th><th>Address</th><th>Activity</th>{slotOk && <th>Est. at time</th>}{f.near && <th>Distance</th>}<th>Status</th><th>Updated</th></tr></thead>
            <tbody>
              {rows.map((v) => (
                <tr key={v.id} onClick={() => setSel(v.id)} className={`cursor-pointer ${sel === v.id ? "bg-blue-500/10" : ""}`}>
                  <td className="font-medium">{v.name}{v.nameLocal && v.nameLocal !== v.name && <div className="text-[11px] text-[var(--text-3)]">{v.nameLocal}</div>}</td>
                  <td className="whitespace-nowrap">{VENUE_CATEGORIES[v.category].icon} {VENUE_CATEGORIES[v.category].label}</td>
                  <td className="text-[var(--text-2)]">{v.address || "—"}</td>
                  <td><LevelPill level={v.score.level} score={v.score.score} /></td>
                  {slotOk && <td className="num">{Math.round(v.pattern.matrix[+f.day][+f.slot] * 100)}</td>}
                  {f.near && <td className="num">{v.distanceM != null ? `${(v.distanceM / 1000).toFixed(1)} km` : "—"}</td>}
                  <td>{v.verified ? <StatusBadge status="recent" label="Verified" /> : <StatusBadge status={v.provenance[0].status} />}</td>
                  <td className="text-[11px] text-[var(--text-3)] whitespace-nowrap">{new Date(v.lastUpdated).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <aside className="panel overflow-y-auto scroll-thin" style={{ maxHeight: "calc(100vh - 140px)" }}>
        {sel ? <VenueDetail id={sel} onClose={() => setSel(null)} /> : <div className="p-4 text-[13px] text-[var(--text-3)]">Select a venue to see hours, sources, score breakdown and its weekly pattern.</div>}
      </aside>
    </div>
  );
}
