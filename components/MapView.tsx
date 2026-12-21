"use client";
import maplibregl, { type GeoJSONSource, type Map as MLMap } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { VENUE_CATEGORIES } from "@/lib/categories";
import type { Region } from "@/lib/regions";
import { LEVELS } from "@/lib/scoring";
import type { VenueCategory } from "@/lib/types";
import { DAYS, TIME_SLOTS } from "@/lib/types";
import type { VenueLite } from "@/lib/view";
import { VenueDetail } from "./VenueDetail";

export interface EventPin { id: string; name: string; lat: number; lng: number; start: string | null; url?: string; venueName?: string; source: string }

const STYLE = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const BLANK: maplibregl.StyleSpecification = { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#070b17" } }] };

const THRESHOLDS = [
  { id: "all", label: "All venues", min: 0 },
  { id: "moderate", label: "Moderate and up (40+)", min: 40 },
  { id: "high", label: "High priority (60+)", min: 60 },
];

async function resolveStyle(): Promise<string | maplibregl.StyleSpecification> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(STYLE, { signal: ctrl.signal });
    clearTimeout(t);
    if (r.ok) return STYLE;
  } catch {}
  return BLANK; // basemap unreachable — markers still render
}

export function MapView({
  venues, events = [], regions, initialRegion, height = "max(560px, calc(100vh - 140px))", showModerateDefault = false,
}: {
  venues: VenueLite[]; events?: EventPin[]; regions: Region[]; initialRegion?: string; height?: string; showModerateDefault?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const [basemap, setBasemap] = useState<"ok" | "offline" | "loading">("loading");
  const [selected, setSelected] = useState<string | null>(null);
  const [cats, setCats] = useState<Set<VenueCategory>>(new Set());
  const [threshold, setThreshold] = useState("all"); // show every venue first; narrowing is opt-in
  const [q, setQ] = useState("");
  const [day, setDay] = useState<number | "">("");
  const [slot, setSlot] = useState<number | "">("");
  const [showEvents, setShowEvents] = useState(true);
  const [region, setRegion] = useState(initialRegion || "");
  const [legendOpen, setLegendOpen] = useState(true);
  useEffect(() => { if (window.innerWidth < 640) setLegendOpen(false); }, []);

  const present = useMemo(() => {
    const c = new Map<VenueCategory, number>();
    venues.forEach((v) => c.set(v.category, (c.get(v.category) || 0) + 1));
    return [...c.entries()].sort((a, b) => b[1] - a[1]);
  }, [venues]);

  const filtered = useMemo(() => {
    const min = THRESHOLDS.find((t) => t.id === threshold)!.min;
    const t = q.toLowerCase();
    return venues.filter((v) =>
      v.score >= min && (!cats.size || cats.has(v.category)) && (!region || v.region === region) &&
      (!t || v.name.toLowerCase().includes(t) || v.address?.toLowerCase().includes(t) || v.zip?.startsWith(t) || v.nameLocal?.includes(q)) &&
      (day === "" || slot === "" || v.pattern[day][slot] > 0.05),
    );
  }, [venues, cats, threshold, q, region, day, slot]);

  const timeMode = day !== "" && slot !== "";

  // init
  useEffect(() => {
    if (!el.current || map.current) return;
    let cancelled = false;
    resolveStyle().then((style) => {
      if (cancelled || !el.current) return;
      setBasemap(typeof style === "string" ? "ok" : "offline");
      const r = regions.find((x) => x.id === initialRegion);
      const m = new maplibregl.Map({
        container: el.current, style, center: r ? r.center : [-75.4, 39.9], zoom: r ? r.zoom : 6.6, attributionControl: false,
      });
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: "Venue data © OpenStreetMap contributors (ODbL)" }));
      m.addControl(new maplibregl.GeolocateControl({ trackUserLocation: false }), "top-right");
      m.on("load", () => {
        m.addSource("venues", { type: "geojson", data: { type: "FeatureCollection", features: [] }, cluster: true, clusterRadius: 38, clusterMaxZoom: 13, clusterProperties: { maxScore: ["max", ["get", "score"]] } });
        m.addSource("events", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        const levelColor: maplibregl.ExpressionSpecification = ["step", ["get", "score"], LEVELS[4].color, 40, LEVELS[3].color, 60, LEVELS[2].color, 75, LEVELS[1].color, 90, LEVELS[0].color];
        m.addLayer({ id: "clusters", type: "circle", source: "venues", filter: ["has", "point_count"],
          paint: {
            "circle-color": ["step", ["get", "maxScore"], LEVELS[4].color, 40, LEVELS[3].color, 60, LEVELS[2].color, 75, LEVELS[1].color, 90, LEVELS[0].color],
            "circle-opacity": 0.85, "circle-radius": ["step", ["get", "point_count"], 14, 10, 18, 40, 24], "circle-stroke-width": 2, "circle-stroke-color": "#050914",
          } });
        // Cluster counts need glyphs. A missing font fails the whole tile (and
        // would hide the circles too), so reuse a font the basemap itself uses
        // and skip the labels when the basemap is offline.
        const fontFromStyle = m.getStyle().layers.map((l) => (l.type === "symbol" ? (l.layout as Record<string, unknown> | undefined)?.["text-font"] : undefined)).find((f) => Array.isArray(f)) as string[] | undefined;
        try {
          if (m.getStyle().glyphs && fontFromStyle) {
            m.addLayer({ id: "cluster-count", type: "symbol", source: "venues", filter: ["has", "point_count"],
              layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 12, "text-font": fontFromStyle },
              paint: { "text-color": "#050914" } });
          }
        } catch { /* no glyphs */ }
        m.addLayer({ id: "venue-pts", type: "circle", source: "venues", filter: ["!", ["has", "point_count"]],
          paint: {
            "circle-color": ["case", ["has", "slot"], ["interpolate", ["linear"], ["get", "slot"], 0, "#1757ac", 0.5, "#338ced", 1, "#cce3fd"], levelColor],
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 4, 14, 8], "circle-stroke-width": 2, "circle-stroke-color": "#050914",
          } });
        m.addLayer({ id: "venue-sel", type: "circle", source: "venues", filter: ["==", ["get", "id"], ""],
          paint: { "circle-radius": 13, "circle-color": "rgba(0,0,0,0)", "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" } });
        m.addLayer({ id: "event-pts", type: "circle", source: "events",
          paint: { "circle-color": "#e76624", "circle-radius": 7, "circle-stroke-width": 2, "circle-stroke-color": "#050914" } });

        const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
        m.on("mousemove", "venue-pts", (e) => {
          m.getCanvas().style.cursor = "pointer";
          const p = e.features![0].properties as Record<string, string>;
          popup.setLngLat(e.lngLat).setHTML(`<div style="font-size:12px"><b>${p.name}</b><br/><span style="color:#9aa6c0">${p.catLabel} · score ${p.score}${p.slot != null ? ` · est. ${Math.round(+p.slot * 100)}/100 at selected time` : ""}</span></div>`).addTo(m);
        });
        m.on("mouseleave", "venue-pts", () => { m.getCanvas().style.cursor = ""; popup.remove(); });
        m.on("click", "venue-pts", (e) => setSelected((e.features![0].properties as { id: string }).id));
        m.on("click", "clusters", async (e) => {
          const f = e.features![0];
          const src = m.getSource("venues") as GeoJSONSource;
          const z = await src.getClusterExpansionZoom(f.properties!.cluster_id);
          m.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: z });
        });
        m.on("mouseenter", "clusters", () => (m.getCanvas().style.cursor = "pointer"));
        m.on("mouseleave", "clusters", () => (m.getCanvas().style.cursor = ""));
        m.on("click", "event-pts", (e) => {
          const p = e.features![0].properties as Record<string, string>;
          new maplibregl.Popup({ offset: 10 }).setLngLat(e.lngLat)
            .setHTML(`<div style="font-size:12px;max-width:240px"><b>${p.name}</b><br/><span style="color:#9aa6c0">${p.when}<br/>${p.venueName || ""}<br/>Source: ${p.source}</span>${p.url ? `<br/><a style="color:#93c5fd" href="${p.url}" target="_blank" rel="noreferrer">Details →</a>` : ""}</div>`)
            .addTo(m);
        });
        if (!r) m.fitBounds([[-77.55, 38.7], [-73.74, 40.98]], { padding: { top: 60, bottom: 70, left: 50, right: 70 }, duration: 0 });
        setReady(true);
      });
      map.current = m;
      (window as unknown as { __ksrMap?: MLMap }).__ksrMap = m; // handy for debugging in devtools
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // data updates
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    (m.getSource("venues") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: filtered.map((v) => ({
        type: "Feature", geometry: { type: "Point", coordinates: [v.lng, v.lat] },
        properties: { id: v.id, name: v.name, score: v.score, catLabel: VENUE_CATEGORIES[v.category].label, ...(timeMode ? { slot: v.pattern[day as number][slot as number] } : {}) },
      })),
    });
    (m.getSource("events") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: (showEvents ? events : []).filter((e) => !region || true).map((e) => ({
        type: "Feature", geometry: { type: "Point", coordinates: [e.lng, e.lat] },
        properties: { id: e.id, name: e.name, url: e.url || "", venueName: e.venueName || "", source: e.source, when: e.start ? new Date(e.start).toLocaleString() : "Recurring — next date not published" },
      })),
    });
  }, [ready, filtered, events, showEvents, timeMode, day, slot, region]);

  useEffect(() => {
    if (ready) map.current?.setFilter("venue-sel", ["==", ["get", "id"], selected || ""]);
  }, [ready, selected]);

  const flyTo = (id: string) => {
    setRegion(id);
    const r = regions.find((x) => x.id === id);
    if (r) map.current?.flyTo({ center: r.center, zoom: r.zoom });
    else map.current?.flyTo({ center: [-75.4, 39.9], zoom: 6.6 });
  };

  const toggleCat = (c: VenueCategory) => setCats((s) => { const n = new Set(s); n.has(c) ? n.delete(c) : n.add(c); return n; });

  return (
    <div className="panel overflow-hidden flex flex-col" style={{ height }}>
      <div className="p-3 border-b border-line space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <input className="input w-full sm:w-56" placeholder="Search name, address, ZIP, 한글…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="select" value={region} onChange={(e) => flyTo(e.target.value)}>
            <option value="">All regions</option>
            {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <select className="select" value={threshold} onChange={(e) => setThreshold(e.target.value)}>
            {THRESHOLDS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <select className="select" value={day} onChange={(e) => setDay(e.target.value === "" ? "" : +e.target.value)} title="Color venues by estimated activity at a day & time">
            <option value="">Any day</option>
            {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </select>
          <select className="select" value={slot} onChange={(e) => setSlot(e.target.value === "" ? "" : +e.target.value)}>
            <option value="">Any time</option>
            {TIME_SLOTS.map((t, i) => <option key={t.id} value={i}>{t.label} ({t.hours})</option>)}
          </select>
          <label className="chip cursor-pointer"><input type="checkbox" checked={showEvents} onChange={(e) => setShowEvents(e.target.checked)} /> Events ({events.length})</label>
          <span className="text-[12px] text-[var(--text-3)] ml-auto num">{filtered.length} / {venues.length} venues</span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto scroll-thin sm:flex-wrap pb-1 sm:pb-0">
          {present.map(([c, n]) => (
            <button key={c} onClick={() => toggleCat(c)} className={`chip ${cats.has(c) ? "chip-on" : ""}`}>
              {VENUE_CATEGORIES[c].icon} {VENUE_CATEGORIES[c].label} <span className="num text-[var(--text-3)]">{n}</span>
            </button>
          ))}
          {cats.size > 0 && <button className="chip" onClick={() => setCats(new Set())}>Clear</button>}
        </div>
      </div>
      <div className="relative flex-1 min-h-0">
        <div className="absolute inset-0"><div ref={el} className="h-full w-full" /></div>
        {!legendOpen && <button className="absolute left-3 bottom-8 btn !py-1 !text-[11px]" onClick={() => setLegendOpen(true)}>Legend</button>}
        {legendOpen && <div className="absolute left-3 bottom-8 panel px-3 py-2 text-[11px] space-y-1 max-w-[240px]">
          <button className="float-right text-[var(--text-3)] hover:text-white ml-2" onClick={() => setLegendOpen(false)} aria-label="Hide legend">✕</button>
          {timeMode ? (
            <>
              <div className="label">Estimated activity · {DAYS[day as number]} {TIME_SLOTS[slot as number].label}</div>
              <div className="flex items-center gap-1">Low <span className="h-2 w-20 rounded" style={{ background: "linear-gradient(90deg,#1757ac,#338ced,#cce3fd)" }} /> High</div>
              <div className="text-[var(--text-3)]">Model estimate — not a live reading</div>
            </>
          ) : (
            <>
              <div className="label">Social Activity Score</div>
              {LEVELS.map((l) => <div key={l.id} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />{l.label} <span className="text-[var(--text-3)] num">{l.min}+</span></div>)}
            </>
          )}
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: "#e76624" }} />Event</div>
          {basemap === "offline" && <div className="text-amber-300">Basemap unavailable — showing markers only</div>}
        </div>}
        {selected && (
          <aside className="absolute right-0 top-0 bottom-0 w-full sm:w-[400px] bg-[#0b0f1a] border-l border-line overflow-y-auto scroll-thin z-10">
            <VenueDetail id={selected} onClose={() => setSelected(null)} />
          </aside>
        )}
      </div>
    </div>
  );
}
