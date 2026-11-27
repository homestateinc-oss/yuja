import { AREAS } from "./regions";
import { SOCIAL_CATEGORIES } from "./categories";
import { aggregatePattern, bestSlots, venuePattern } from "./patterns";
import type { ActivityLevel, Database, KEvent, Organization, ScoreBreakdown, ScoreWeights, Venue, WeeklyPattern } from "./types";
import { clamp01, distanceM } from "./util";

// Social Activity Score (0–100).
//
// It measures public social activity and cultural relevance of a PLACE. It is
// never an estimate of the ethnicity, gender or age of the people there.
//
//   available = Σ wᵢ·vᵢ / Σ wᵢ          over components that have data
//   coverage  = Σ wᵢ(with data) / Σ wᵢ
//   score     = 100 · available · (0.5 + 0.5·coverage)
//
// The coverage discount keeps a venue with one strong signal (e.g. "it's a
// Korean restaurant") from outranking one with several measured signals.

export const LEVELS: { id: ActivityLevel; min: number; label: string; color: string }[] = [
  // One-hue ordinal ramp (blue), lighter = more active on the dark surface.
  { id: "exceptional", min: 90, label: "Exceptional activity", color: "#cce3fd" },
  { id: "very_active", min: 75, label: "Very active", color: "#84b9f3" },
  { id: "active", min: 60, label: "Active", color: "#519ced" },
  { id: "moderate", min: 40, label: "Moderate", color: "#257de0" },
  { id: "low", min: 0, label: "Low activity", color: "#1757ac" },
];

export function levelFor(score: number): ActivityLevel {
  return LEVELS.find((l) => score >= l.min)!.id;
}
export const levelMeta = (id: ActivityLevel) => LEVELS.find((l) => l.id === id)!;

const LABELS: Record<keyof ScoreWeights, string> = {
  footTraffic: "Public foot traffic",
  events: "Event activity",
  popularity: "Venue popularity",
  culturalRelevance: "Korean cultural relevance",
  youngAdult: "Young-adult programming",
  recurring: "Recurring social activities",
};

// Categories whose core function is recurring programming (classes, services,
// meetings). Used only when no sourced recurring events exist; labeled estimated.
const RECURRING_PRIOR: Partial<Record<Venue["category"], number>> = {
  cultural_center: 0.8, church: 0.7, language_school: 0.75, dance: 0.65, fitness: 0.6, university: 0.7, social_club: 0.6, nonprofit: 0.5,
};

export interface ScoringContext {
  weights: ScoreWeights;
  eventSourcesActive: boolean; // has any event source ever succeeded?
  densityByVenue: Map<string, number>;
  eventsByVenue: Map<string, KEvent[]>;
}

export function buildContext(db: Database): ScoringContext {
  const venues = db.venues.filter((v) => !v.hidden && !v.mergedInto);
  // Venue density within 400 m — a real, computed measure of how clustered the
  // district is. Used as a *proxy* for foot traffic when no licensed feed exists.
  const density = new Map<string, number>();
  const sorted = [...venues].sort((a, b) => a.lat - b.lat);
  for (let i = 0; i < sorted.length; i++) {
    let n = 0;
    for (let j = i - 1; j >= 0 && sorted[i].lat - sorted[j].lat < 0.0037; j--) if (distanceM(sorted[i].lat, sorted[i].lng, sorted[j].lat, sorted[j].lng) <= 400) n++;
    for (let j = i + 1; j < sorted.length && sorted[j].lat - sorted[i].lat < 0.0037; j++) if (distanceM(sorted[i].lat, sorted[i].lng, sorted[j].lat, sorted[j].lng) <= 400) n++;
    density.set(sorted[i].id, n);
  }
  const eventsByVenue = new Map<string, KEvent[]>();
  const upcoming = db.events.filter((e) => e.lat != null && e.lng != null);
  for (const v of venues) {
    const near = upcoming.filter((e) => distanceM(v.lat, v.lng, e.lat!, e.lng!) <= 150 || (e.venueName && e.venueName.toLowerCase() === v.name.toLowerCase()));
    if (near.length) eventsByVenue.set(v.id, near);
  }
  const eventSourcesActive = db.sources.some((s) => s.kind === "events" && s.lastSuccessAt);
  return { weights: db.settings.weights, eventSourcesActive, densityByVenue: density, eventsByVenue };
}

function finalize(components: ScoreBreakdown["components"]): ScoreBreakdown {
  const total = components.reduce((s, c) => s + c.weight, 0) || 1;
  const withData = components.filter((c) => c.value != null);
  const wData = withData.reduce((s, c) => s + c.weight, 0);
  const available = wData ? withData.reduce((s, c) => s + c.weight * (c.value as number), 0) / wData : 0;
  const coverage = wData / total;
  const score = Math.round(100 * available * (0.5 + 0.5 * coverage));
  return {
    score,
    level: levelFor(score),
    components,
    coverage,
    confidence: coverage >= 0.7 ? "high" : coverage >= 0.45 ? "medium" : "low",
  };
}

export function scoreVenue(v: Venue, ctx: ScoringContext): ScoreBreakdown {
  const w = ctx.weights;
  const d = ctx.densityByVenue.get(v.id) ?? 0;
  const events = ctx.eventsByVenue.get(v.id) || [];
  const now = Date.now();
  const upcoming = events.filter((e) => e.start && new Date(e.start).getTime() > now && new Date(e.start).getTime() < now + 30 * 864e5);
  const recurring = events.filter((e) => !e.start || e.recurrenceNote);
  const youngAdultEvents = events.filter((e) => e.publishedAgeRange);

  const foot = v.footTraffic
    ? { value: v.footTraffic.index, status: v.footTraffic.live ? "verified_live" : "historical", note: `${v.footTraffic.provider}` }
    : { value: clamp01(Math.log2(1 + d) / Math.log2(26)), status: "estimated", note: `Proxy: ${d} Korean-relevant venues within 400 m (no licensed foot-traffic feed)` };

  const pop = v.popularity && (v.popularity.rating || v.popularity.reviewCount)
    ? {
        value: clamp01(((v.popularity.rating || 0) / 5) * 0.5 + clamp01(Math.log10((v.popularity.reviewCount || 0) + 1) / 3) * 0.5),
        status: "recent",
        note: `${v.popularity.rating ?? "–"}★, ${v.popularity.reviewCount ?? "–"} reviews (${v.popularity.provider})`,
      }
    : { value: null, status: "unavailable", note: "No ratings source configured or matched" };

  const comps: ScoreBreakdown["components"] = [
    { key: "footTraffic", label: LABELS.footTraffic, weight: w.footTraffic, value: foot.value, status: foot.status as never, note: foot.note },
    {
      key: "events", label: LABELS.events, weight: w.events,
      value: ctx.eventSourcesActive ? clamp01(upcoming.length / 3) : null,
      status: ctx.eventSourcesActive ? "recent" : "unavailable",
      note: ctx.eventSourcesActive ? `${upcoming.length} sourced event(s) here in next 30 days` : "No event source has run yet",
    },
    { key: "popularity", label: LABELS.popularity, weight: w.popularity, value: pop.value, status: pop.status as never, note: pop.note },
    { key: "culturalRelevance", label: LABELS.culturalRelevance, weight: w.culturalRelevance, value: v.koreanRelevance, status: "recent", note: v.relevanceReason },
    {
      key: "youngAdult", label: LABELS.youngAdult, weight: w.youngAdult,
      value: youngAdultEvents.length ? 1 : v.youngAdultProgramming ?? (v.category === "university" ? 0.8 : null),
      status: youngAdultEvents.length ? "recent" : v.youngAdultProgramming != null ? "unverified" : v.category === "university" ? "recent" : "unavailable",
      note: youngAdultEvents.length
        ? `Organizer-published age range: ${youngAdultEvents[0].publishedAgeRange}`
        : v.youngAdultProgramming != null ? "Set by administrator from published programming" : v.category === "university" ? "University campus" : "No published young-adult programming",
    },
    {
      key: "recurring", label: LABELS.recurring, weight: w.recurring,
      value: recurring.length ? clamp01(0.6 + recurring.length * 0.2) : RECURRING_PRIOR[v.category] ?? null,
      status: recurring.length ? "historical" : RECURRING_PRIOR[v.category] != null ? "estimated" : "unavailable",
      note: recurring.length ? `${recurring.length} recurring event(s) listed` : RECURRING_PRIOR[v.category] != null ? `Category typically hosts recurring programming (estimate)` : "No recurring activities listed",
    },
  ];
  return finalize(comps);
}

export interface ScoredVenue extends Venue {
  score: ScoreBreakdown;
  pattern: WeeklyPattern;
  events: KEvent[];
}

export function scoreAll(db: Database): ScoredVenue[] {
  const ctx = buildContext(db);
  return db.venues
    .filter((v) => !v.hidden && !v.mergedInto && db.settings.enabledRegions.includes(v.region))
    .map((v) => {
      const events = ctx.eventsByVenue.get(v.id) || [];
      return { ...v, score: scoreVenue(v, ctx), pattern: venuePattern(v, events), events };
    });
}

// ---------------- Area Opportunity Score ----------------

export interface AreaScore {
  areaId: string;
  name: string;
  region: string;
  score: number;
  level: ActivityLevel;
  coverage: number;
  confidence: "low" | "medium" | "high";
  metrics: {
    key: string;
    label: string;
    raw: number | null;
    normalized: number | null;
    status: string;
    note: string;
  }[];
  topVenues: { id: string; name: string; score: number; category: string }[];
  pattern: number[][];
  best: { day: number; slot: number; v: number }[];
  counts: { venues: number; organizations: number; events: number; social: number };
}

function inBbox(lng: number | undefined, lat: number | undefined, b: number[]) {
  return lng != null && lat != null && lng >= b[0] && lng <= b[2] && lat >= b[1] && lat <= b[3];
}

export function scoreAreas(db: Database, scored = scoreAll(db)): AreaScore[] {
  const now = Date.now();
  const eventSourcesActive = db.sources.some((s) => s.kind === "events" && s.lastSuccessAt);
  const rows = AREAS.filter((a) => db.settings.enabledRegions.includes(a.region)).map((a) => {
    const venues = scored.filter((v) => v.areaId === a.id);
    const orgs = db.organizations.filter((o: Organization) => inBbox(o.lng, o.lat, a.bbox));
    const events = db.events.filter((e) => inBbox(e.lng, e.lat, a.bbox));
    const upcoming = events.filter((e) => e.start && new Date(e.start).getTime() > now && new Date(e.start).getTime() < now + 30 * 864e5);
    const ya = events.filter((e) => e.publishedAgeRange).length + venues.filter((v) => v.category === "university").length;
    const social = venues.filter((v) => SOCIAL_CATEGORIES.includes(v.category)).length;
    const census = db.areas.find((x) => x.id === a.id)?.census;
    const pattern = aggregatePattern(venues.map((v) => v.pattern));
    const breadth = venues.length ? bestSlots(pattern, 8).reduce((s, c) => s + c.v, 0) / 8 : 0;
    const foot = venues.filter((v) => v.footTraffic);
    return { a, venues, orgs, events, upcoming, ya, social, census, pattern, breadth, foot };
  });

  const max = (f: (r: (typeof rows)[number]) => number) => Math.max(1, ...rows.map(f));
  const mVen = max((r) => r.venues.length), mOrg = max((r) => r.orgs.length), mEv = max((r) => r.upcoming.length);
  const mYa = max((r) => r.ya), mSoc = max((r) => r.social);
  const mCen = Math.max(1e-9, ...rows.map((r) => (r.census ? r.census.koreanPopulation / Math.max(1, r.census.totalPopulation) : 0)));

  return rows
    .map((r) => {
      const share = r.census ? r.census.koreanPopulation / Math.max(1, r.census.totalPopulation) : null;
      const meanRel = r.venues.length ? r.venues.reduce((s, v) => s + v.koreanRelevance, 0) / r.venues.length : 0;
      const metrics: AreaScore["metrics"] = [
        {
          key: "relevance", label: "Korean cultural & community relevance",
          raw: share != null ? share : r.venues.length,
          normalized: share != null ? clamp01(0.6 * (share / mCen) + 0.4 * (r.venues.length / mVen) * meanRel) : clamp01((r.venues.length / mVen) * meanRel),
          status: share != null ? "recent" : "estimated",
          note: share != null ? `ACS ${r.census!.vintage}: ${(share * 100).toFixed(1)}% Korean-alone residents (residents, not visitors)` : "Census not ingested yet — based on density of Korean-relevant venues",
        },
        { key: "businesses", label: "Relevant public businesses", raw: r.venues.length, normalized: r.venues.length / mVen, status: "recent", note: `${r.venues.length} mapped venues` },
        { key: "organizations", label: "Active organizations", raw: r.orgs.length, normalized: r.orgs.length / mOrg, status: "recent", note: `${r.orgs.length} organizations in directory` },
        {
          key: "events", label: "Upcoming public events (30 days)", raw: eventSourcesActive ? r.upcoming.length : null,
          normalized: eventSourcesActive ? r.upcoming.length / mEv : null, status: eventSourcesActive ? "recent" : "unavailable",
          note: eventSourcesActive ? `${r.upcoming.length} sourced events` : "No event source has run yet",
        },
        {
          key: "footTraffic", label: "Foot-traffic trend", raw: r.foot.length ? r.foot.length : null,
          normalized: r.foot.length ? r.foot.reduce((s, v) => s + v.footTraffic!.index, 0) / r.foot.length : null,
          status: r.foot.length ? "historical" : "unavailable", note: r.foot.length ? "Licensed provider" : "No licensed foot-traffic data",
        },
        { key: "youngAdult", label: "Young-adult events & campuses", raw: r.ya, normalized: r.ya / mYa, status: "recent", note: `${r.ya} organizer-labeled events / campuses` },
        { key: "social", label: "Social & recreational venues", raw: r.social, normalized: r.social / mSoc, status: "recent", note: `${r.social} cafes, karaoke, bars, studios` },
        { key: "weekly", label: "Weekly activity breadth", raw: Math.round(r.breadth * 100) / 100, normalized: r.breadth, status: "estimated", note: "Model estimate from venue mix & hours" },
      ];
      const withData = metrics.filter((m) => m.normalized != null);
      const coverage = withData.length / metrics.length;
      const available = withData.reduce((s, m) => s + (m.normalized as number), 0) / Math.max(1, withData.length);
      const score = Math.round(100 * available * (0.5 + 0.5 * coverage));
      return {
        areaId: r.a.id, name: r.a.name, region: r.a.region, score, level: levelFor(score), coverage,
        confidence: (coverage >= 0.8 ? "high" : coverage >= 0.6 ? "medium" : "low") as AreaScore["confidence"],
        metrics,
        topVenues: [...r.venues].sort((x, y) => y.score.score - x.score.score).slice(0, 5).map((v) => ({ id: v.id, name: v.name, score: v.score.score, category: v.category })),
        pattern: r.pattern, best: bestSlots(r.pattern, 3),
        counts: { venues: r.venues.length, organizations: r.orgs.length, events: r.upcoming.length, social: r.social },
      };
    })
    .sort((x, y) => y.score - x.score);
}
