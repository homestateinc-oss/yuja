import type { DirRow } from "@/components/VenueDirectory";
import type { BusyRow } from "@/components/BusiestNow";
import { AREAS, REGIONS } from "@/lib/regions";
import type { ScoredVenue } from "@/lib/scoring";
import { closingHours } from "@/lib/patterns";
import { NIGHTLIFE_NAME } from "@/lib/relevance";

/** Bars, karaoke, Korean pubs, and anything that publishes hours past midnight. */
export function isNightlife(v: ScoredVenue): boolean {
  if (v.category === "bar_lounge" || v.category === "karaoke" || NIGHTLIFE_NAME.test(v.name)) return true;
  return (closingHours(v.openingHours) || []).some((c) => c != null && c >= 24);
}

const areaName = new Map(AREAS.map((a) => [a.id, a.name]));
const regionName = new Map(REGIONS.map((r) => [r.id, r.name]));

/** Rows for the plain venue list (home page and region pages). */
export function directoryRows(scored: ScoredVenue[]): DirRow[] {
  return scored
    .filter((v) => !v.hidden && !v.mergedInto)
    .sort((a, b) => b.score.score - a.score.score)
    .map((v) => ({
      id: v.id, name: v.name, nameLocal: v.nameLocal, category: v.category, region: v.region,
      areaId: v.areaId,
      areaName: (v.areaId && areaName.get(v.areaId)) || `Elsewhere in ${regionName.get(v.region) || v.region}`,
      address: v.address, lat: v.lat, lng: v.lng,
      rating: v.popularity?.rating, reviews: v.popularity?.reviewCount, score: v.score.score,
      unverified: !v.verified && v.koreanRelevance < 0.75,
      jurisdiction: v.jurisdiction,
      nightlife: isNightlife(v),
    }));
}

/** Rows for "Busiest right now": each venue's 7×5 expected-activity matrix, flattened. */
export function busyRows(scored: ScoredVenue[]): BusyRow[] {
  return scored
    .filter((v) => !v.hidden && !v.mergedInto)
    .map((v) => ({
      id: v.id, name: v.name, nameLocal: v.nameLocal, category: v.category, region: v.region,
      areaName: (v.areaId && areaName.get(v.areaId)) || `Elsewhere in ${regionName.get(v.region) || v.region}`,
      address: v.address, lat: v.lat, lng: v.lng, score: v.score.score,
      rating: v.popularity?.rating, reviews: v.popularity?.reviewCount,
      jurisdiction: v.jurisdiction,
      nightlife: isNightlife(v),
      m: v.pattern.matrix.flat().map((x) => Math.round(x * 100) / 100),
    }));
}
