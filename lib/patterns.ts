import type { KEvent, TimeSlot, Venue, VenueCategory, WeeklyPattern } from "./types";
import { TIME_SLOTS } from "./types";

// Weekly activity patterns (7 days × 5 slots).
//
// No provider in this stack licenses per-venue "popular times" for display, so
// by default these are MODEL ESTIMATES built from:
//   1. a category prior (typical opening/peak behaviour for that kind of venue),
//   2. the venue's published opening hours (closed slots are zeroed), and
//   3. actual sourced events at/near the venue in the coming week (boosted).
// They are always labeled "estimated" in the UI. When a licensed foot-traffic
// provider is connected, its historical curves replace the prior and the
// status becomes "historical".

const S = (m: number, l: number, a: number, e: number, n: number) => [m, l, a, e, n];
// rows: Mon..Sun
type Prior = number[][];
const wk = (weekday: number[], fri: number[], sat: number[], sun: number[]): Prior => [weekday, weekday, weekday, weekday.map((x, i) => Math.min(1, x + (i >= 3 ? 0.05 : 0))), fri, sat, sun];

export const CATEGORY_PRIORS: Partial<Record<VenueCategory, Prior>> & { default: Prior } = {
  restaurant: wk(S(0.05, 0.55, 0.3, 0.75, 0.35), S(0.05, 0.55, 0.35, 0.95, 0.65), S(0.1, 0.65, 0.6, 1, 0.7), S(0.1, 0.7, 0.6, 0.8, 0.35)),
  cafe_bakery: wk(S(0.45, 0.5, 0.6, 0.55, 0.25), S(0.45, 0.5, 0.65, 0.7, 0.45), S(0.5, 0.7, 0.95, 0.85, 0.5), S(0.5, 0.7, 0.9, 0.6, 0.25)),
  market: wk(S(0.3, 0.45, 0.45, 0.6, 0.1), S(0.3, 0.45, 0.5, 0.65, 0.1), S(0.5, 0.8, 0.95, 0.6, 0.1), S(0.5, 0.85, 0.9, 0.5, 0.05)),
  shopping: wk(S(0.1, 0.4, 0.45, 0.55, 0.05), S(0.1, 0.4, 0.55, 0.7, 0.1), S(0.2, 0.75, 1, 0.75, 0.1), S(0.2, 0.75, 0.9, 0.5, 0.05)),
  karaoke: wk(S(0, 0, 0.1, 0.45, 0.6), S(0, 0, 0.15, 0.7, 1), S(0, 0.05, 0.35, 0.8, 1), S(0, 0.05, 0.3, 0.55, 0.45)),
  bar_lounge: wk(S(0, 0.05, 0.1, 0.5, 0.6), S(0, 0.05, 0.15, 0.75, 1), S(0, 0.1, 0.3, 0.8, 1), S(0, 0.1, 0.3, 0.5, 0.35)),
  church: [S(0.05, 0.05, 0.05, 0.15, 0), S(0.05, 0.05, 0.05, 0.15, 0), S(0.05, 0.05, 0.05, 0.5, 0.05), S(0.05, 0.05, 0.05, 0.15, 0), S(0.05, 0.05, 0.05, 0.5, 0.1), S(0.25, 0.2, 0.3, 0.3, 0.05), S(1, 0.9, 0.5, 0.2, 0)],
  cultural_center: wk(S(0.05, 0.3, 0.45, 0.55, 0.05), S(0.05, 0.3, 0.45, 0.6, 0.05), S(0.2, 0.55, 0.6, 0.3, 0), S(0, 0.1, 0.1, 0, 0)),
  nonprofit: wk(S(0.2, 0.4, 0.45, 0.35, 0), S(0.2, 0.4, 0.4, 0.3, 0), S(0.25, 0.35, 0.3, 0.1, 0), S(0.05, 0.1, 0.1, 0, 0)),
  language_school: wk(S(0.05, 0.1, 0.35, 0.6, 0.05), S(0.05, 0.1, 0.3, 0.35, 0), S(0.95, 0.8, 0.4, 0.05, 0), S(0.3, 0.3, 0.2, 0, 0)),
  fitness: wk(S(0.7, 0.4, 0.35, 0.95, 0.25), S(0.65, 0.35, 0.3, 0.7, 0.15), S(0.8, 0.65, 0.5, 0.35, 0.05), S(0.7, 0.6, 0.45, 0.3, 0.05)),
  dance: wk(S(0.05, 0.15, 0.3, 0.9, 0.3), S(0.05, 0.15, 0.3, 0.75, 0.3), S(0.3, 0.7, 0.85, 0.5, 0.1), S(0.2, 0.55, 0.65, 0.3, 0.05)),
  university: wk(S(0.6, 0.9, 0.8, 0.55, 0.25), S(0.5, 0.75, 0.6, 0.45, 0.3), S(0.15, 0.25, 0.3, 0.3, 0.2), S(0.1, 0.25, 0.3, 0.3, 0.15)),
  social_club: wk(S(0, 0.05, 0.1, 0.6, 0.4), S(0, 0.05, 0.2, 0.85, 0.7), S(0.05, 0.3, 0.5, 0.85, 0.6), S(0.05, 0.3, 0.4, 0.4, 0.1)),
  default: wk(S(0.15, 0.4, 0.4, 0.5, 0.15), S(0.15, 0.4, 0.45, 0.6, 0.25), S(0.25, 0.6, 0.7, 0.6, 0.25), S(0.25, 0.6, 0.6, 0.4, 0.1)),
};

// ---- minimal OSM opening_hours parser ----
// Handles the common forms: "Mo-Fr 11:00-22:00; Sa,Su 10:00-23:00", "24/7",
// "11:00-02:00". Anything else returns null (hours ignored, prior used as-is).
const DAY_KEYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const SLOT_RANGES: Record<TimeSlot, [number, number]> = { morning: [6, 11], lunch: [11, 14], afternoon: [14, 17], evening: [17, 21], night: [21, 25] };

export function parseOpeningHours(oh?: string): boolean[][] | null {
  if (!oh) return null;
  const s = oh.trim();
  if (s === "24/7") return Array.from({ length: 7 }, () => TIME_SLOTS.map(() => true));
  const open: boolean[][] = Array.from({ length: 7 }, () => TIME_SLOTS.map(() => false));
  let matchedAny = false;
  for (const rule of s.split(";").map((r) => r.trim()).filter(Boolean)) {
    const m = rule.match(/^((?:[A-Z][a-z](?:-[A-Z][a-z])?,?)+)?\s*((?:\d{1,2}:\d{2}-\d{1,2}:\d{2}\+?,?\s*)+|off|closed)$/);
    if (!m) return null;
    const days = new Set<number>();
    if (m[1]) {
      for (const part of m[1].split(",").filter(Boolean)) {
        const [a, b] = part.split("-");
        const ia = DAY_KEYS.indexOf(a), ib = b ? DAY_KEYS.indexOf(b) : ia;
        if (ia < 0 || ib < 0) return null;
        for (let i = ia; ; i = (i + 1) % 7) { days.add(i); if (i === ib) break; }
      }
    } else for (let i = 0; i < 7; i++) days.add(i);
    if (/off|closed/.test(m[2])) { days.forEach((d) => (open[d] = TIME_SLOTS.map(() => false))); matchedAny = true; continue; }
    for (const span of m[2].split(",").map((x) => x.trim()).filter(Boolean)) {
      const [st, en] = span.replace("+", "").split("-");
      const h1 = +st.split(":")[0] + +st.split(":")[1] / 60;
      let h2 = +en.split(":")[0] + +en.split(":")[1] / 60;
      if (h2 <= h1) h2 += 24;
      days.forEach((d) => {
        TIME_SLOTS.forEach((slot, si) => {
          const [a, b] = SLOT_RANGES[slot.id];
          // open for at least an hour of the slot
          if (Math.min(b, h2) - Math.max(a, h1) >= 1) open[d][si] = true;
        });
      });
      matchedAny = true;
    }
  }
  return matchedAny ? open : null;
}

/**
 * Latest closing hour per day (Mon..Sun) from an OSM opening_hours string, on a
 * 0–30 scale where 24 = midnight and 26 = 2 AM. null when the string isn't in a
 * form we parse. Used to spot places that publish late-night hours.
 */
export function closingHours(oh?: string): (number | null)[] | null {
  if (!oh) return null;
  const s = oh.trim();
  if (s === "24/7") return Array(7).fill(30);
  const close: (number | null)[] = Array(7).fill(null);
  let any = false;
  for (const rule of s.split(";").map((r) => r.trim()).filter(Boolean)) {
    const m = rule.match(/^((?:[A-Z][a-z](?:-[A-Z][a-z])?,?)+)?\s*((?:\d{1,2}:\d{2}-\d{1,2}:\d{2}\+?,?\s*)+|off|closed)$/);
    if (!m) return null;
    const days: number[] = [];
    if (m[1]) {
      for (const part of m[1].split(",").filter(Boolean)) {
        const [a, b] = part.split("-");
        const ia = DAY_KEYS.indexOf(a), ib = b ? DAY_KEYS.indexOf(b) : ia;
        if (ia < 0 || ib < 0) return null;
        for (let i = ia; ; i = (i + 1) % 7) { days.push(i); if (i === ib) break; }
      }
    } else for (let i = 0; i < 7; i++) days.push(i);
    if (/off|closed/.test(m[2])) { days.forEach((d) => (close[d] = null)); continue; }
    for (const span of m[2].split(",").map((x) => x.trim()).filter(Boolean)) {
      const [st, en] = span.replace("+", "").split("-");
      const h1 = +st.split(":")[0] + +st.split(":")[1] / 60;
      let h2 = +en.split(":")[0] + +en.split(":")[1] / 60;
      if (h2 <= h1) h2 += 24;
      days.forEach((d) => { close[d] = Math.max(close[d] ?? 0, h2); });
      any = true;
    }
  }
  return any ? close : null;
}

export function slotOf(date: Date): { day: number; slot: number } | null {
  const h = date.getHours();
  const jsDay = date.getDay(); // 0=Sun
  let day = (jsDay + 6) % 7;
  let slot: number;
  if (h >= 6 && h < 11) slot = 0;
  else if (h < 14 && h >= 11) slot = 1;
  else if (h < 17 && h >= 14) slot = 2;
  else if (h < 21 && h >= 17) slot = 3;
  else if (h >= 21) slot = 4;
  else if (h < 1) { slot = 4; day = (day + 6) % 7; }
  else return null; // 1–6 AM not modeled
  return { day, slot };
}

export function venuePattern(v: Venue, nearbyEvents: KEvent[] = []): WeeklyPattern {
  const prior = (CATEGORY_PRIORS[v.category] || CATEGORY_PRIORS.default).map((r) => [...r]);
  const hours = parseOpeningHours(v.openingHours);
  const basis: string[] = [`category prior for "${v.category.replace("_", " ")}"`];
  if (hours) {
    for (let d = 0; d < 7; d++) for (let s = 0; s < 5; s++) if (!hours[d][s]) prior[d][s] = 0;
    basis.push("published opening hours (OSM)");
    // Places that publish hours past midnight are night spots on those days.
    const close = closingHours(v.openingHours);
    let late = 0;
    if (close) for (let d = 0; d < 7; d++) {
      const c = close[d];
      if (c == null || c < 24) continue;
      prior[d][4] = Math.max(prior[d][4], c >= 26 ? 0.75 : 0.6);
      late++;
    }
    if (late) basis.push(`open past midnight on ${late} day(s)`);
  }
  const weekAhead = Date.now() + 7 * 864e5;
  let boosted = 0;
  for (const e of nearbyEvents) {
    if (!e.start) continue;
    const t = new Date(e.start);
    if (t.getTime() < Date.now() || t.getTime() > weekAhead) continue;
    const sl = slotOf(t);
    if (sl) { prior[sl.day][sl.slot] = 1; boosted++; }
  }
  if (boosted) basis.push(`${boosted} sourced event(s) in the next 7 days`);
  return {
    matrix: prior,
    status: v.footTraffic && !v.footTraffic.live ? "historical" : "estimated",
    basis: `Model estimate from ${basis.join(" + ")}. Not an observation.`,
    confidence: hours ? (boosted ? "medium" : "low") : "low",
  };
}

/** Aggregate pattern for a set of venues (area / region heatmaps). */
export function aggregatePattern(patterns: WeeklyPattern[]): number[][] {
  const out = Array.from({ length: 7 }, () => [0, 0, 0, 0, 0]);
  if (!patterns.length) return out;
  for (const p of patterns) for (let d = 0; d < 7; d++) for (let s = 0; s < 5; s++) out[d][s] += p.matrix[d][s];
  const max = Math.max(...out.flat(), 1e-9);
  return out.map((r) => r.map((x) => x / max));
}

export function bestSlots(matrix: number[][], n = 3) {
  const cells: { day: number; slot: number; v: number }[] = [];
  matrix.forEach((r, d) => r.forEach((v, s) => cells.push({ day: d, slot: s, v })));
  return cells.sort((a, b) => b.v - a.v).slice(0, n);
}

export function levelForValue(v: number): string {
  if (v >= 0.9) return "Very high";
  if (v >= 0.75) return "High";
  if (v >= 0.55) return "Active";
  if (v >= 0.35) return "Moderate";
  if (v > 0.05) return "Low";
  return "Closed / minimal";
}

/** Current day/slot in US Eastern time (all three regions are in ET). */
export function nowSlotET(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", hour12: false }).formatToParts(d);
  const wd = parts.find((p) => p.type === "weekday")!.value;
  const hour = +parts.find((p) => p.type === "hour")!.value % 24;
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(wd);
  const fake = new Date(2024, 0, 1 + day, hour); // Jan 1 2024 is a Monday
  return slotOf(fake);
}
