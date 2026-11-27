import { VENUE_CATEGORIES } from "./categories";
import { levelForValue } from "./patterns";
import { AREAS, REGIONS } from "./regions";
import type { ScoredVenue } from "./scoring";
import { levelMeta, scoreAreas } from "./scoring";
import type { DataStatus, Database, RegionId, VenueCategory } from "./types";
import { DAYS, TIME_SLOTS } from "./types";

// Recommendation engine. Accepts a plain-English request ("best places Friday
// evening in Northern Virginia") or structured params, and returns ranked
// suggestions with the reasons and the data status behind each reason.

export interface RecQuery {
  text?: string;
  region?: RegionId;
  state?: string;
  days?: number[];
  slots?: number[];
  categories?: VenueCategory[];
  kind?: "venues" | "events" | "organizations" | "areas";
  limit?: number;
}

export interface RecItem {
  kind: "venue" | "event" | "organization" | "area";
  id: string;
  name: string;
  subtitle: string;
  score: number | null;
  reasons: { text: string; status: DataStatus }[];
  lat?: number;
  lng?: number;
  url?: string;
}

const DAY_WORDS: [RegExp, number[]][] = [
  [/\bmon(day)?\b/i, [0]], [/\btue(s|sday)?\b/i, [1]], [/\bwed(nesday)?\b/i, [2]], [/\bthu(rs|rsday)?\b/i, [3]],
  [/\bfri(day)?\b/i, [4]], [/\bsat(urday)?\b/i, [5]], [/\bsun(day)?\b/i, [6]], [/\bweekend\b/i, [4, 5, 6]], [/\bweekdays?\b/i, [0, 1, 2, 3, 4]],
];
const SLOT_WORDS: [RegExp, number[]][] = [
  [/\bmorning|breakfast|brunch\b/i, [0]], [/\blunch\b/i, [1]], [/\bafternoon\b/i, [2]], [/\bevening|dinner\b/i, [3]], [/\bnight|late|tonight\b/i, [4]],
];
const CAT_WORDS: [RegExp, VenueCategory[]][] = [
  [/\bcaf[eé]s?|coffee|bakery|bakeries|dessert|bingsu\b/i, ["cafe_bakery"]],
  [/\bkaraoke|noraebang\b/i, ["karaoke"]],
  [/\bbars?|lounges?|pocha|drinks?|nightlife\b/i, ["bar_lounge", "karaoke"]],
  [/\brestaurants?|food|eat|dining|bbq\b/i, ["restaurant"]],
  [/\bgrocery|market|supermarket|shopping\b/i, ["market", "shopping"]],
  [/\bcultur(e|al)\b/i, ["cultural_center", "restaurant", "cafe_bakery", "market"]],
  [/\bfitness|gym|yoga|pilates|taekwondo\b/i, ["fitness"]],
  [/\bdance\b/i, ["dance"]],
  [/\bchurch(es)?\b/i, ["church"]],
  [/\bsocial venues?\b/i, ["cafe_bakery", "karaoke", "bar_lounge", "social_club"]],
];

export function parseRec(text: string): RecQuery {
  const q: RecQuery = { text };
  if (/northern virginia|\bnova\b|\bvirginia\b|\bva\b/i.test(text)) { q.region = "dc"; q.state = "VA"; }
  else if (/maryland|\bmd\b|montgomery|howard county/i.test(text)) { q.region = "dc"; q.state = "MD"; }
  else if (/\bd\.?c\.?\b|washington/i.test(text)) q.region = "dc";
  else if (/new jersey|\bnj\b|bergen|fort lee|palisades/i.test(text)) q.region = "nj";
  else if (/new york|\bny\b|\bnyc\b|manhattan|queens|brooklyn|flushing/i.test(text)) q.region = "ny";
  const days = DAY_WORDS.filter(([re]) => re.test(text)).flatMap(([, d]) => d);
  if (/\btoday|tonight\b/i.test(text)) days.push((new Date().getDay() + 6) % 7);
  if (/this weekend/i.test(text) && !days.length) days.push(4, 5, 6);
  if (days.length) q.days = [...new Set(days)];
  const slots = SLOT_WORDS.filter(([re]) => re.test(text)).flatMap(([, s]) => s);
  if (/tonight/i.test(text)) slots.push(3, 4);
  if (slots.length) q.slots = [...new Set(slots)];
  if (/\bareas?\b|districts?|neighbou?rhoods?/i.test(text)) q.kind = "areas";
  else if (/\bevents?|networking|meetups?|festivals?|mixers?|concerts?|k-?pop\b/i.test(text)) q.kind = "events";
  else if (/organi[sz]ations?|nonprofits?|non-profits?|associations?|groups?/i.test(text)) q.kind = "organizations";
  else q.kind = "venues";
  const cats = CAT_WORDS.filter(([re]) => re.test(text)).flatMap(([, c]) => c);
  if (cats.length) q.categories = [...new Set(cats)];
  return q;
}

export function recommend(db: Database, scored: ScoredVenue[], input: RecQuery) {
  const q = input.text ? { ...parseRec(input.text), ...stripUndef(input) } : input;
  const limit = q.limit ?? 10;
  const regionName = q.region ? REGIONS.find((r) => r.id === q.region)!.name + (q.state ? ` (${q.state})` : "") : "all regions";
  const when = [q.days?.map((d) => DAYS[d]).join("/"), q.slots?.map((s) => TIME_SLOTS[s].label.toLowerCase()).join(" & ")].filter(Boolean).join(" ");
  const items: RecItem[] = [];
  const notes: string[] = [];

  if (q.kind === "areas") {
    const areas = scoreAreas(db, scored).filter((a) => !q.region || a.region === q.region);
    for (const a of areas.slice(0, limit)) {
      const days = q.days;
      const fit = days ? Math.max(...days.flatMap((d) => a.pattern[d])) : null;
      const reasons: RecItem["reasons"] = [
        { text: `Area Opportunity Score ${a.score} (${Math.round(a.coverage * 100)}% data coverage)`, status: "estimated" },
        { text: `${a.counts.venues} Korean-relevant venues, ${a.counts.social} social/recreational, ${a.counts.organizations} organizations`, status: "recent" },
        ...a.metrics.filter((m) => m.key === "relevance").map((m) => ({ text: m.note, status: m.status as DataStatus })),
      ];
      if (fit != null) reasons.push({ text: `${levelForValue(fit)} relative activity expected ${when} (model estimate)`, status: "estimated" });
      const ar = AREAS.find((x) => x.id === a.areaId)!;
      items.push({ kind: "area", id: a.areaId, name: a.name, subtitle: a.topVenues.slice(0, 3).map((v) => v.name).join(" · "), score: a.score, reasons, lat: ar.center[1], lng: ar.center[0] });
    }
  } else if (q.kind === "events") {
    const now = Date.now();
    const horizon = q.days ? now + 10 * 864e5 : now + 60 * 864e5;
    const events = db.events.filter((e) => (!q.region || e.region === q.region) && (!e.start || (new Date(e.start).getTime() > now && new Date(e.start).getTime() < horizon)));
    const networking = /network/i.test(q.text || "");
    const ranked = events
      .filter((e) => !networking || ["networking", "social_mixer"].includes(e.category))
      .sort((a, b) => (a.start ? 0 : 1) - (b.start ? 0 : 1) || (a.start || "").localeCompare(b.start || ""));
    for (const e of ranked.slice(0, limit)) {
      const reasons: RecItem["reasons"] = [];
      if (e.start) reasons.push({ text: `Scheduled ${new Date(e.start).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`, status: e.provenance[0].status });
      else reasons.push({ text: e.recurrenceNote || "Recurring event — next date not published", status: "historical" });
      if (e.publishedAgeRange) reasons.push({ text: `Organizer lists audience: ${e.publishedAgeRange}`, status: "recent" });
      if (e.priceText) reasons.push({ text: e.priceText, status: "recent" });
      reasons.push({ text: `Source: ${e.provenance[0].source}`, status: e.provenance[0].status });
      items.push({ kind: "event", id: e.id, name: e.name, subtitle: [e.venueName, e.organizer].filter(Boolean).join(" · "), score: null, reasons, lat: e.lat, lng: e.lng, url: e.url });
    }
    if (!db.sources.some((s) => s.kind === "events" && s.lastSuccessAt)) {
      notes.push("No live event source has run yet. Add a Ticketmaster key, Eventbrite organizer IDs or iCal feeds (Settings → Data sources) to see dated upcoming events. Only historical recurring events are shown.");
    }
  } else if (q.kind === "organizations") {
    const orgs = db.organizations.filter((o) => !q.region || o.region === q.region);
    const ranked = [...orgs].sort((a, b) => Number(!!b.socialEvents || !!b.volunteerInfo) - Number(!!a.socialEvents || !!a.volunteerInfo));
    for (const o of ranked.slice(0, limit)) {
      const reasons: RecItem["reasons"] = [{ text: o.mission, status: o.verified ? "recent" : "unverified" }];
      if (o.socialEvents) reasons.push({ text: o.socialEvents, status: o.verified ? "recent" : "unverified" });
      if (o.volunteerInfo) reasons.push({ text: o.volunteerInfo, status: o.verified ? "recent" : "unverified" });
      const upcoming = db.events.filter((e) => e.organizer === o.name && e.start).length;
      if (upcoming) reasons.push({ text: `${upcoming} upcoming event(s) from its calendar`, status: "recent" });
      items.push({ kind: "organization", id: o.id, name: o.name, subtitle: o.address || "Address not published", score: null, reasons, lat: o.lat, lng: o.lng, url: o.website });
    }
  } else {
    let pool = scored.filter((v) => (!q.region || v.region === q.region) && (!q.state || AREAS.find((a) => a.id === v.areaId)?.state === q.state || v.state?.toUpperCase().startsWith(q.state === "VA" ? "VIRGINIA" : "MARYLAND") || v.state === q.state));
    if (q.categories?.length) pool = pool.filter((v) => q.categories!.includes(v.category));
    const days = q.days ?? [0, 1, 2, 3, 4, 5, 6];
    const slots = q.slots ?? [0, 1, 2, 3, 4];
    const slotFit = (v: ScoredVenue) => Math.max(...days.flatMap((d) => slots.map((s) => v.pattern.matrix[d][s])));
    const ranked = pool
      .map((v) => ({ v, fit: slotFit(v), rank: v.score.score * 0.6 + slotFit(v) * 40 }))
      .filter((x) => x.fit > 0.05)
      .sort((a, b) => b.rank - a.rank);
    for (const { v, fit } of ranked.slice(0, limit)) {
      const lm = levelMeta(v.score.level);
      const reasons: RecItem["reasons"] = [
        { text: `Social Activity Score ${v.score.score} (${lm.label}, ${Math.round(v.score.coverage * 100)}% data coverage)`, status: "estimated" },
        { text: v.relevanceReason, status: v.provenance[0].status },
      ];
      if (q.days || q.slots) reasons.push({ text: `${levelForValue(fit)} expected ${when || "at the requested time"} — ${v.pattern.basis}`, status: v.pattern.status });
      const density = v.score.components.find((c) => c.key === "footTraffic");
      if (density) reasons.push({ text: density.note, status: density.status });
      if (v.events.length) reasons.push({ text: `${v.events.length} listed event(s) at this location`, status: "recent" });
      if (v.popularity?.rating) reasons.push({ text: `${v.popularity.rating}★ from ${v.popularity.reviewCount} reviews (${v.popularity.provider})`, status: "recent" });
      items.push({
        kind: "venue", id: v.id, name: v.name, subtitle: `${VENUE_CATEGORIES[v.category].label} · ${v.address || v.city || ""}`,
        score: v.score.score, reasons, lat: v.lat, lng: v.lng, url: v.website,
      });
    }
    notes.push("Time-of-day fit is a model estimate (category + published hours + listed events), not a live reading.");
  }

  return {
    interpretation: `${q.kind === "areas" ? "Areas" : q.kind === "events" ? "Events" : q.kind === "organizations" ? "Organizations" : q.categories ? q.categories.map((c) => VENUE_CATEGORIES[c].label).join(", ") : "Venues"} in ${regionName}${when ? `, ${when}` : ""}`,
    query: q,
    items,
    notes,
  };
}

function stripUndef<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== undefined && k !== "text")) as Partial<T>;
}

export const PRESET_QUERIES = [
  "Best places to visit Friday evening in Northern Virginia",
  "Highest-activity Korean cultural areas in New Jersey this weekend",
  "Upcoming Korean-American networking events in New York",
  "Top Korean community organizations offering public events",
  "Best Korean cafes and social venues in the DC metropolitan area",
  "Karaoke and late-night spots in New York Saturday night",
];
