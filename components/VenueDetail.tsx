"use client";
import { useEffect, useState } from "react";
import { VENUE_CATEGORIES } from "@/lib/categories";
import type { ScoredVenue } from "@/lib/scoring";
import { DAYS, TIME_SLOTS } from "@/lib/types";
import { Heatmap } from "./Heatmap";
import { ScoreBreakdown } from "./ScoreBreakdown";
import { StatusBadge } from "./StatusBadge";

function bestTimes(m: number[][]) {
  const cells = m.flatMap((r, d) => r.map((v, s) => ({ d, s, v }))).sort((a, b) => b.v - a.v).slice(0, 3);
  return cells.filter((c) => c.v > 0.05);
}

export function VenueDetail({ id, onClose }: { id: string; onClose?: () => void }) {
  const [v, setV] = useState<ScoredVenue | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    setV(null); setErr(null);
    fetch(`/api/venues/${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : Promise.reject(r.statusText))).then(setV).catch((e) => setErr(String(e)));
  }, [id]);
  if (err) return <div className="p-4 text-rose-300 text-sm">Could not load venue: {err}</div>;
  if (!v) return <div className="p-4 text-sm text-[var(--text-3)]">Loading…</div>;
  const cat = VENUE_CATEGORIES[v.category];
  const upcoming = v.events.filter((e) => e.start && new Date(e.start).getTime() > Date.now());
  const recurring = v.events.filter((e) => !e.start);
  return (
    <div className="p-4 space-y-4 text-[13px]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="label">{cat.icon} {cat.label}</div>
          <h2 className="text-lg font-semibold leading-tight mt-1">{v.name}</h2>
          {v.nameLocal && v.nameLocal !== v.name && <div className="text-[var(--text-2)]">{v.nameLocal}</div>}
        </div>
        {onClose && <button className="btn !px-2 !py-1" onClick={onClose} aria-label="Close">✕</button>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {v.verified ? <StatusBadge status="recent" label="Admin-verified" /> : <StatusBadge status="unverified" />}
        <span className="chip" title={v.relevanceReason}>Cultural relevance {Math.round(v.koreanRelevance * 100)}</span>
      </div>

      <dl className="grid grid-cols-[88px_1fr] gap-x-3 gap-y-1.5">
        <dt className="text-[var(--text-3)]">Address</dt><dd>{v.address || <span className="text-[var(--text-3)]">Not published in source</span>}</dd>
        <dt className="text-[var(--text-3)]">Website</dt><dd>{v.website ? <a className="text-blue-300 hover:underline break-all" href={v.website} target="_blank" rel="noreferrer">{v.website.replace(/^https?:\/\//, "")}</a> : <span className="text-[var(--text-3)]">—</span>}</dd>
        <dt className="text-[var(--text-3)]">Phone</dt><dd>{v.phone || <span className="text-[var(--text-3)]">Not publicly listed in source</span>}</dd>
        <dt className="text-[var(--text-3)]">Hours</dt><dd className="font-mono text-[12px]">{v.openingHours || <span className="font-sans text-[var(--text-3)]">Not published in source</span>}</dd>
        {v.cuisine && <><dt className="text-[var(--text-3)]">Cuisine</dt><dd>{v.cuisine}</dd></>}
        <dt className="text-[var(--text-3)]">Popularity</dt>
        <dd>{v.popularity?.rating ? <>{v.popularity.rating}★ · {v.popularity.reviewCount} reviews <span className="text-[var(--text-3)]">({v.popularity.provider})</span></> : <span className="text-[var(--text-3)]">No licensed ratings source matched</span>}</dd>
        <dt className="text-[var(--text-3)]">Updated</dt><dd>{new Date(v.lastUpdated).toLocaleString()}</dd>
      </dl>

      <section className="panel-2 p-3">
        <div className="label mb-2">Social Activity Score</div>
        <ScoreBreakdown s={v.score} />
      </section>

      <section className="panel-2 p-3">
        <div className="flex items-center justify-between mb-2"><div className="label">Weekly pattern</div><StatusBadge status={v.pattern.status} /></div>
        <Heatmap matrix={v.pattern.matrix} compact caption={`${v.pattern.confidence} confidence`} />
        <div className="mt-2 text-[12px]">
          <span className="text-[var(--text-3)]">Estimated best times: </span>
          {bestTimes(v.pattern.matrix).map((c) => `${DAYS[c.d]} ${TIME_SLOTS[c.s].label.toLowerCase()}`).join(" · ") || "—"}
        </div>
        <p className="mt-1 text-[11px] text-[var(--text-3)]">{v.pattern.basis}</p>
        <p className="mt-1 text-[11px] text-[var(--text-3)]">Current activity: {v.footTraffic?.live ? `live reading from ${v.footTraffic.provider}` : "no live reading available from any connected source."}</p>
      </section>

      <section>
        <div className="label mb-1.5">Upcoming events</div>
        {upcoming.length === 0 && recurring.length === 0 && <div className="text-[var(--text-3)]">No events listed at this location by connected sources.</div>}
        {[...upcoming, ...recurring].slice(0, 6).map((e) => (
          <a key={e.id} href={e.url} target="_blank" rel="noreferrer" className="block panel-2 p-2 mb-1.5 hover:border-blue-500/40">
            <div className="font-medium">{e.name}</div>
            <div className="text-[11px] text-[var(--text-3)]">{e.start ? new Date(e.start).toLocaleString() : e.recurrenceNote} · {e.provenance[0].source}</div>
          </a>
        ))}
      </section>

      <section>
        <div className="label mb-1.5">Sources</div>
        <ul className="space-y-1.5">
          {v.provenance.map((p, i) => (
            <li key={i} className="flex items-start justify-between gap-2 text-[12px]">
              <span>
                {p.sourceUrl ? <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="text-blue-300 hover:underline">{p.source}</a> : p.source}
                {p.license && <span className="text-[var(--text-3)]"> · {p.license}</span>}
                <div className="text-[11px] text-[var(--text-3)]">Retrieved {new Date(p.retrievedAt).toLocaleString()}</div>
              </span>
              <StatusBadge status={p.status} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
