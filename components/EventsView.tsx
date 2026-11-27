"use client";
import { useMemo, useState } from "react";
import { EVENT_CATEGORIES } from "@/lib/categories";
import type { Region } from "@/lib/regions";
import type { EventCategory, KEvent } from "@/lib/types";
import { MapView } from "./MapView";
import { StatusBadge } from "./StatusBadge";

export function EventsView({ events, regions, sourcesActive }: { events: KEvent[]; regions: Region[]; sourcesActive: string[] }) {
  const [view, setView] = useState<"list" | "calendar" | "map">("list");
  const [f, setF] = useState({ region: "", category: "", price: "", age: false, q: "", recurring: true });
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });

  const list = useMemo(() => events.filter((e) =>
    (!f.region || e.region === f.region) && (!f.category || e.category === f.category) &&
    (!f.price || (f.price === "free" ? e.isFree === true : e.isFree === false)) && (!f.age || !!e.publishedAgeRange) &&
    (f.recurring || !!e.start) && (!f.q || [e.name, e.venueName, e.organizer].some((x) => x?.toLowerCase().includes(f.q.toLowerCase())))
  ).sort((a, b) => (a.start || "9999").localeCompare(b.start || "9999")), [events, f]);

  const days = useMemo(() => {
    const first = new Date(month); const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [month]);
  const byDay = useMemo(() => {
    const m = new Map<string, KEvent[]>();
    list.forEach((e) => { if (!e.start) return; const k = new Date(e.start).toDateString(); m.set(k, [...(m.get(k) || []), e]); });
    return m;
  }, [list]);

  return (
    <div className="space-y-3">
      {sourcesActive.length === 0 && (
        <div className="panel p-3 text-[13px] border-amber-500/40 text-amber-200">
          No event API has run yet, so only <b>historical recurring</b> events (no published date) are listed. Add <code>TICKETMASTER_API_KEY</code>, Eventbrite organizer feeds or organization iCal calendars — see docs/API_INTEGRATIONS.md.
        </div>
      )}
      <div className="panel p-3 flex flex-wrap gap-2 items-center">
        <div className="flex rounded-lg border border-line overflow-hidden">
          {(["list", "calendar", "map"] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`px-3 py-1.5 text-[13px] capitalize ${view === v ? "bg-blue-500/20 text-white" : "text-[var(--text-2)]"}`}>{v}</button>)}
        </div>
        <input className="input" placeholder="Search events…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select className="select" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })}><option value="">All regions</option>{regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <select className="select" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">All event types</option>{(Object.keys(EVENT_CATEGORIES) as EventCategory[]).map((c) => <option key={c} value={c}>{EVENT_CATEGORIES[c]}</option>)}</select>
        <select className="select" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })}><option value="">Free & paid</option><option value="free">Free</option><option value="paid">Paid</option></select>
        <label className="chip cursor-pointer" title="Only events whose organizer published an age range"><input type="checkbox" checked={f.age} onChange={(e) => setF({ ...f, age: e.target.checked })} /> Organizer-stated age range</label>
        <label className="chip cursor-pointer"><input type="checkbox" checked={f.recurring} onChange={(e) => setF({ ...f, recurring: e.target.checked })} /> Include recurring (date TBA)</label>
        <span className="ml-auto text-[12px] text-[var(--text-3)] num">{list.length} events</span>
      </div>

      {view === "list" && (
        <div className="panel overflow-x-auto">
          <table className="data">
            <thead><tr><th>Event</th><th>Date & time</th><th>Location</th><th>Type</th><th>Price</th><th>Organizer</th><th>Audience (published)</th><th>Source</th><th>Checked</th></tr></thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id}>
                  <td className="font-medium">{e.url ? <a href={e.url} target="_blank" rel="noreferrer" className="hover:underline">{e.name}</a> : e.name}{e.url && <div><a href={e.url} target="_blank" rel="noreferrer" className="text-[11px] text-blue-300">Register / details →</a></div>}</td>
                  <td className="whitespace-nowrap">{e.start ? new Date(e.start).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : <span className="text-amber-200 text-[12px]">{e.recurrenceNote}</span>}</td>
                  <td>{e.venueName}<div className="text-[11px] text-[var(--text-3)]">{e.address !== e.venueName ? e.address : ""}</div></td>
                  <td>{EVENT_CATEGORIES[e.category]}</td>
                  <td>{e.priceText || (e.isFree ? "Free" : "—")}</td>
                  <td>{e.organizer || "—"}</td>
                  <td>{e.publishedAgeRange || e.expectedAudience || <span className="text-[var(--text-3)]">Not published</span>}</td>
                  <td><StatusBadge status={e.provenance[0].status} label={e.provenance[0].source.split(" — ")[0]} /></td>
                  <td className="text-[11px] text-[var(--text-3)]">{new Date(e.lastChecked).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === "calendar" && (
        <div className="panel p-3">
          <div className="flex items-center justify-between mb-2">
            <button className="btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>←</button>
            <div className="font-semibold">{month.toLocaleString("en-US", { month: "long", year: "numeric" })}</div>
            <button className="btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>→</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-[11px]">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="label text-center">{d}</div>)}
            {days.map((d) => {
              const evs = byDay.get(d.toDateString()) || [];
              const inMonth = d.getMonth() === month.getMonth();
              return (
                <div key={d.toISOString()} className={`min-h-[86px] rounded-md border border-line p-1 ${inMonth ? "bg-[#0a1020]" : "opacity-40"} ${d.toDateString() === new Date().toDateString() ? "border-blue-500/60" : ""}`}>
                  <div className="text-[var(--text-3)] num">{d.getDate()}</div>
                  {evs.slice(0, 3).map((e) => <a key={e.id} href={e.url} target="_blank" rel="noreferrer" className="block truncate rounded bg-blue-500/20 px-1 mt-0.5 hover:bg-blue-500/30" title={e.name}>{e.name}</a>)}
                  {evs.length > 3 && <div className="text-[var(--text-3)]">+{evs.length - 3} more</div>}
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-[var(--text-3)] mt-2">Recurring events without a published date are not placed on the calendar.</p>
        </div>
      )}

      {view === "map" && (
        <MapView venues={[]} regions={regions} height="600px"
          events={list.filter((e) => e.lat != null && e.lng != null).map((e) => ({ id: e.id, name: e.name, lat: e.lat!, lng: e.lng!, start: e.start, url: e.url, venueName: e.venueName, source: e.provenance[0].source }))} />
      )}
    </div>
  );
}
