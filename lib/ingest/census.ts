import { AREAS } from "../regions";
import type { Area } from "../types";
import { nowIso } from "../util";

// U.S. Census Bureau ACS 5-year estimates by ZIP Code Tabulation Area.
// Table B02015 ("Asian alone by selected groups") — the "Korean" variable is
// looked up by label at runtime rather than hard-coded, so a renumbered table
// in a future vintage doesn't silently return the wrong group.
// This describes RESIDENTS of an area. It is shown as neighborhood context and
// is never used to imply who is present at a given venue.

const VINTAGE = process.env.CENSUS_ACS_VINTAGE || "2023";

export async function ingestCensus(): Promise<Area[]> {
  const key = process.env.CENSUS_API_KEY ? `&key=${process.env.CENSUS_API_KEY}` : "";
  const base = `https://api.census.gov/data/${VINTAGE}/acs/acs5`;
  const vars = await (await fetch(`${base}/groups/B02015.json`)).json();
  const koreanVar = Object.entries(vars.variables as Record<string, { label: string }>).find(
    ([k, v]) => k.endsWith("E") && /!!Korean$/.test(v.label),
  )?.[0];
  if (!koreanVar) throw new Error("Could not find Korean variable in ACS table B02015");
  const zips = [...new Set(AREAS.flatMap((a) => a.zips || []))];
  const url = `${base}?get=${koreanVar},B01003_001E&for=zip%20code%20tabulation%20area:${zips.join(",")}${key}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Census ${res.status}`);
  const rows = (await res.json()) as string[][];
  const byZip = new Map(rows.slice(1).map((r) => [r[2], { korean: +r[0] || 0, total: +r[1] || 0 }]));
  const retrievedAt = nowIso();
  return AREAS.map((a) => {
    const vals = (a.zips || []).map((z) => byZip.get(z)).filter(Boolean) as { korean: number; total: number }[];
    if (!vals.length) return { ...a, census: null };
    return {
      ...a,
      census: {
        koreanPopulation: vals.reduce((s, v) => s + v.korean, 0),
        totalPopulation: vals.reduce((s, v) => s + v.total, 0),
        vintage: `ACS 5-year ${VINTAGE} (${koreanVar}, ZCTAs ${a.zips!.join(", ")})`,
        retrievedAt,
      },
    };
  });
}
