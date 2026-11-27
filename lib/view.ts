import type { ScoredVenue } from "./scoring";

// Slim projection sent to client components (map, tables, heatmaps).
export interface VenueLite {
  id: string; name: string; nameLocal?: string; category: ScoredVenue["category"]; region: string; areaId?: string;
  lat: number; lng: number; address?: string; zip?: string; score: number; level: ScoredVenue["score"]["level"];
  coverage: number; relevance: number; verified: boolean; events: number; lastUpdated: string; pattern: number[][];
}
export function toLite(v: ScoredVenue): VenueLite {
  return {
    id: v.id, name: v.name, nameLocal: v.nameLocal, category: v.category, region: v.region, areaId: v.areaId,
    lat: v.lat, lng: v.lng, address: v.address, zip: v.zip, score: v.score.score, level: v.score.level,
    coverage: v.score.coverage, relevance: v.koreanRelevance, verified: v.verified, events: v.events.length, lastUpdated: v.lastUpdated,
    pattern: v.pattern.matrix.map((r) => r.map((x) => Math.round(x * 100) / 100)),
  };
}
