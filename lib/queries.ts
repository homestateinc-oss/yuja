import { recommend, type RecQuery } from "./recommend";
import { AREAS, inScope } from "./regions";
import { scoreAll, scoreAreas, type ScoredVenue } from "./scoring";
import { loadDb } from "./store";
import type { Database, KEvent, VenueCategory } from "./types";
import { distanceM, hoursSince } from "./util";

// Server-side query helpers shared by API routes and server components.

let memo: { key: string; db: Database; scored: ScoredVenue[] } | null = null;

export async function getData() {
  const raw = await loadDb();
  // Public views only show venues inside each region's chosen counties (see REGION_JURISDICTIONS).
  const db = { ...raw, venues: raw.venues.filter(inScope) };
  const key = `${db.meta.lastIngestAt}|${db.venues.length}|${db.events.length}|${JSON.stringify(db.settings.weights)}|${db.venues.reduce((n, v) => n + (v.hidden ? 1 : 0) + (v.verified ? 2 : 0), 0)}|${db.settings.enabledRegions.join()}`;
  if (!memo || memo.key !== key) memo = { key, db, scored: scoreAll(db) };
  return { db: memo.db, scored: memo.scored };
}

export interface VenueQuery {
  region?: string;
  area?: string;
  categories?: VenueCategory[];
  q?: string;
  zip?: string;
  minScore?: number;
  minRelevance?: number;
  near?: { lat: number; lng: number; radiusM: number };
  day?: number;
  slot?: number;
  sort?: "activity" | "events" | "updated" | "relevance" | "best_time" | "distance";
  limit?: number;
  verifiedOnly?: boolean;
}

export function parseVenueQuery(sp: URLSearchParams): VenueQuery {
  const num = (k: string) => (sp.get(k) != null && sp.get(k) !== "" ? Number(sp.get(k)) : undefined);
  const near = sp.get("near")?.split(",").map(Number);
  return {
    region: sp.get("region") || undefined,
    area: sp.get("area") || undefined,
    categories: (sp.get("category")?.split(",").filter(Boolean) as VenueCategory[]) || undefined,
    q: sp.get("q") || undefined,
    zip: sp.get("zip") || undefined,
    minScore: num("minScore"),
    minRelevance: num("minRelevance"),
    near: near && near.length === 2 ? { lat: near[0], lng: near[1], radiusM: num("radius") ?? 3000 } : undefined,
    day: num("day"),
    slot: num("slot"),
    sort: (sp.get("sort") as VenueQuery["sort"]) || undefined,
    limit: num("limit"),
    verifiedOnly: sp.get("verified") === "1",
  };
}

export function filterVenues(list: ScoredVenue[], q: VenueQuery) {
  let out = list;
  if (q.region) out = out.filter((v) => v.region === q.region);
  if (q.area) out = out.filter((v) => v.areaId === q.area);
  if (q.categories?.length) out = out.filter((v) => q.categories!.includes(v.category));
  if (q.zip) out = out.filter((v) => v.zip?.startsWith(q.zip!));
  if (q.verifiedOnly) out = out.filter((v) => v.verified);
  if (q.minScore != null) out = out.filter((v) => v.score.score >= q.minScore!);
  if (q.minRelevance != null) out = out.filter((v) => v.koreanRelevance >= q.minRelevance!);
  if (q.q) {
    const t = q.q.toLowerCase();
    const areaNames = AREAS.filter((a) => a.name.toLowerCase().includes(t)).map((a) => a.id);
    out = out.filter((v) =>
      [v.name, v.nameLocal, v.address, v.city, v.zip, v.cuisine, v.category].some((x) => x?.toLowerCase().includes(t)) || (v.areaId && areaNames.includes(v.areaId)),
    );
  }
  const dist = new Map<string, number>();
  if (q.near) {
    out = out.filter((v) => {
      const d = distanceM(q.near!.lat, q.near!.lng, v.lat, v.lng);
      dist.set(v.id, d);
      return d <= q.near!.radiusM;
    });
  }
  const slotVal = (v: ScoredVenue) => (q.day != null && q.slot != null ? v.pattern.matrix[q.day][q.slot] : Math.max(...v.pattern.matrix.flat()));
  if (q.day != null && q.slot != null) out = out.filter((v) => v.pattern.matrix[q.day!][q.slot!] > 0.05);
  const sorters: Record<string, (a: ScoredVenue, b: ScoredVenue) => number> = {
    activity: (a, b) => b.score.score - a.score.score,
    events: (a, b) => b.events.length - a.events.length || b.score.score - a.score.score,
    updated: (a, b) => b.lastUpdated.localeCompare(a.lastUpdated),
    relevance: (a, b) => b.koreanRelevance - a.koreanRelevance || b.score.score - a.score.score,
    best_time: (a, b) => slotVal(b) * 100 + b.score.score * 0.3 - (slotVal(a) * 100 + a.score.score * 0.3),
    distance: (a, b) => (dist.get(a.id) ?? 0) - (dist.get(b.id) ?? 0),
  };
  out = [...out].sort(sorters[q.sort || (q.near ? "distance" : "activity")]);
  return { venues: q.limit ? out.slice(0, q.limit) : out, total: out.length, distances: dist };
}

export interface EventQuery {
  region?: string;
  category?: string;
  free?: "free" | "paid";
  from?: string;
  to?: string;
  age?: boolean; // only events with an organizer-published age range
  q?: string;
  includeRecurring?: boolean;
}

export function filterEvents(list: KEvent[], q: EventQuery) {
  let out = list;
  if (q.region) out = out.filter((e) => e.region === q.region);
  if (q.category) out = out.filter((e) => e.category === q.category);
  if (q.free === "free") out = out.filter((e) => e.isFree === true);
  if (q.free === "paid") out = out.filter((e) => e.isFree === false);
  if (q.age) out = out.filter((e) => !!e.publishedAgeRange);
  if (q.from) out = out.filter((e) => !e.start || e.start >= q.from!);
  if (q.to) out = out.filter((e) => !e.start || e.start <= q.to!);
  if (q.includeRecurring === false) out = out.filter((e) => !!e.start);
  if (q.q) {
    const t = q.q.toLowerCase();
    out = out.filter((e) => [e.name, e.venueName, e.organizer, e.address].some((x) => x?.toLowerCase().includes(t)));
  }
  return [...out].sort((a, b) => (a.start || "9999").localeCompare(b.start || "9999"));
}

export async function getStatus() {
  const { db, scored } = await getData();
  const stale = db.settings.staleAfterHours;
  return {
    lastIngestAt: db.meta.lastIngestAt || null,
    storage: process.env.DATABASE_URL ? "postgres" : "json",
    counts: {
      venues: scored.length,
      organizations: db.organizations.length,
      events: db.events.length,
      upcomingEvents: db.events.filter((e) => e.start && new Date(e.start).getTime() > Date.now()).length,
      verified: scored.filter((v) => v.verified).length,
    },
    sources: db.sources.map((s) => ({
      ...s,
      stale: s.configured && s.enabled && !!s.lastSuccessAt && hoursSince(s.lastSuccessAt) * 60 > Math.max(s.refreshMinutes * 2, stale * 60),
    })),
    liveSourcesActive: db.sources.some((s) => s.liveCapable && s.configured && s.enabled && s.lastSuccessAt),
    now: new Date().toISOString(),
  };
}

export async function getAreas() {
  const { db, scored } = await getData();
  return scoreAreas(db, scored);
}

export async function getRecommendations(q: RecQuery) {
  const { db, scored } = await getData();
  return recommend(db, scored, q);
}
