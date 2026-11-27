import type { Provenance, Venue } from "./types";
import { distanceM, normName } from "./util";

// Duplicate prevention. Two records are the same place when they share an id
// (same source record) or when they are within DUP_RADIUS_M and their
// normalized names match or one contains the other (cross-source match, e.g.
// the same restaurant from OSM and Yelp).

export const DUP_RADIUS_M = 60;

export function sameName(a: string, b: string) {
  const x = normName(a);
  const y = normName(b);
  if (!x || !y) return false;
  return x === y || (x.length >= 4 && y.includes(x)) || (y.length >= 4 && x.includes(y));
}

function mergeProvenance(a: Provenance[], b: Provenance[]) {
  const map = new Map<string, Provenance>();
  for (const p of [...a, ...b]) {
    const k = `${p.source}|${p.sourceUrl || ""}`;
    const prev = map.get(k);
    if (!prev || prev.retrievedAt < p.retrievedAt) map.set(k, p);
  }
  return [...map.values()];
}

/** Merge an incoming record into an existing one, keeping admin decisions. */
export function mergeVenue(existing: Venue, incoming: Venue): Venue {
  return {
    ...existing,
    ...Object.fromEntries(Object.entries(incoming).filter(([, v]) => v !== undefined && v !== null)),
    id: existing.id,
    verified: existing.verified,
    hidden: existing.hidden,
    mergedInto: existing.mergedInto,
    youngAdultProgramming: existing.youngAdultProgramming ?? incoming.youngAdultProgramming,
    koreanRelevance: Math.max(existing.koreanRelevance, incoming.koreanRelevance),
    provenance: mergeProvenance(existing.provenance, incoming.provenance),
    firstSeen: existing.firstSeen < incoming.firstSeen ? existing.firstSeen : incoming.firstSeen,
    lastUpdated: incoming.lastUpdated,
  } as Venue;
}

/** Upsert with duplicate detection. Returns the new list and stats. */
export function upsertVenues(current: Venue[], incoming: Venue[]) {
  const byId = new Map(current.map((v) => [v.id, v]));
  let added = 0, updated = 0, merged = 0;
  for (const inc of incoming) {
    const same = byId.get(inc.id);
    if (same) {
      byId.set(same.id, mergeVenue(same, inc));
      updated++;
      continue;
    }
    let dup: Venue | undefined;
    for (const v of byId.values()) {
      if (v.mergedInto) continue;
      if (Math.abs(v.lat - inc.lat) > 0.001 || Math.abs(v.lng - inc.lng) > 0.0013) continue;
      if (distanceM(v.lat, v.lng, inc.lat, inc.lng) <= DUP_RADIUS_M && sameName(v.name, inc.name)) { dup = v; break; }
    }
    if (dup) {
      byId.set(dup.id, mergeVenue(dup, { ...inc, id: dup.id }));
      merged++;
    } else {
      byId.set(inc.id, inc);
      added++;
    }
  }
  return { venues: [...byId.values()], added, updated, merged };
}

/** Possible duplicates the automatic rule did not merge — for admin review. */
export function duplicateCandidates(venues: Venue[], radius = 35) {
  const list = venues.filter((v) => !v.mergedInto && !v.hidden);
  const pairs: { a: Venue; b: Venue; distance: number; reason: string }[] = [];
  const sorted = [...list].sort((x, y) => x.lat - y.lat);
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length && sorted[j].lat - sorted[i].lat < 0.0005; j++) {
      const a = sorted[i], b = sorted[j];
      const d = distanceM(a.lat, a.lng, b.lat, b.lng);
      if (d > radius) continue;
      const nameMatch = sameName(a.name, b.name);
      if (nameMatch || (a.category === b.category && d < 12)) {
        pairs.push({ a, b, distance: Math.round(d), reason: nameMatch ? "similar name, nearby" : "same category, same spot" });
      }
    }
  }
  return pairs;
}
