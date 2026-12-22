import type { Area, RegionId } from "./types";

// Geographic coverage. To add a city later, add a region + its areas here and
// re-run `npm run ingest` — every page, ranking and ingester is driven off this file.

export interface Region {
  id: RegionId;
  name: string;
  short: string;
  center: [number, number];
  zoom: number;
  bbox: [number, number, number, number];
  description: string;
}

export const REGIONS: Region[] = [
  {
    id: "dc",
    name: "Washington, D.C. Metro",
    short: "DC Metro",
    center: [-77.15, 38.95],
    zoom: 9.4,
    bbox: [-77.55, 38.7, -76.7, 39.35],
    description: "Washington, D.C.; Fairfax and Arlington counties in Virginia; Montgomery and Howard counties in Maryland.",
  },
  {
    id: "nj",
    name: "New Jersey",
    short: "New Jersey",
    center: [-74.12, 40.72],
    zoom: 9.3,
    bbox: [-74.5, 40.38, -73.93, 40.98],
    description: "Bergen County Korean corridor (Fort Lee, Palisades Park, Leonia, Ridgefield, Englewood) plus Edison, East Brunswick and Jersey City.",
  },
  {
    id: "ny",
    name: "New York City",
    short: "New York",
    center: [-73.9, 40.74],
    zoom: 10.6,
    bbox: [-74.03, 40.65, -73.74, 40.8],
    description: "Manhattan Koreatown, Flushing, Murray Hill & Bayside (Queens), Long Island City, Astoria and Brooklyn.",
  },
];

// Areas are evaluated in array order when assigning a venue to an area, so
// small, specific areas (e.g. Manhattan Koreatown) are listed before larger
// ones that overlap them.
type AreaDef = Omit<Area, "census">;
export const AREAS: AreaDef[] = [
  // ---- DC Metro ----
  { id: "annandale", name: "Annandale, VA", region: "dc", state: "VA", center: [-77.196, 38.831], bbox: [-77.25, 38.8, -77.15, 38.865], zips: ["22003", "22151"] },
  { id: "falls_church", name: "Seven Corners / Bailey's Crossroads, VA", region: "dc", state: "VA", center: [-77.175, 38.88], bbox: [-77.21, 38.865, -77.15, 38.905], zips: ["22041", "22042", "22044", "22046"] },
  { id: "centreville", name: "Centreville, VA", region: "dc", state: "VA", center: [-77.43, 38.842], bbox: [-77.47, 38.82, -77.4, 38.865], zips: ["20120", "20121"] },
  { id: "chantilly", name: "Chantilly, VA", region: "dc", state: "VA", center: [-77.435, 38.89], bbox: [-77.47, 38.865, -77.4, 38.92], zips: ["20151", "20152"] },
  { id: "springfield_burke", name: "Springfield / Burke, VA", region: "dc", state: "VA", center: [-77.23, 38.775], bbox: [-77.3, 38.745, -77.16, 38.8], zips: ["22150", "22152", "22015"] },
  { id: "fairfax", name: "Fairfax / Merrifield / Vienna, VA", region: "dc", state: "VA", center: [-77.26, 38.87], bbox: [-77.33, 38.84, -77.21, 38.91], zips: ["22030", "22031", "22180", "22182"] },
  { id: "washington_dc", name: "Washington, D.C. (core)", region: "dc", state: "DC", center: [-77.036, 38.905], bbox: [-77.08, 38.885, -77.0, 38.93], zips: ["20001", "20005", "20008", "20009", "20036"] },
  { id: "arlington", name: "Arlington, VA", region: "dc", state: "VA", center: [-77.1, 38.88], bbox: [-77.172, 38.827, -77.04, 38.934], zips: ["22201", "22202", "22203", "22204", "22205", "22206", "22207", "22209"] },
  { id: "rockville", name: "Rockville, MD", region: "dc", state: "MD", center: [-77.146, 39.08], bbox: [-77.185, 39.05, -77.1, 39.11], zips: ["20850", "20852", "20853"] },
  { id: "gaithersburg", name: "Gaithersburg, MD", region: "dc", state: "MD", center: [-77.205, 39.13], bbox: [-77.25, 39.11, -77.16, 39.165], zips: ["20877", "20878"] },
  { id: "ellicott_city", name: "Ellicott City / Columbia (Rt. 40), MD", region: "dc", state: "MD", center: [-76.83, 39.275], bbox: [-76.885, 39.245, -76.77, 39.3], zips: ["21042", "21043"] },
  // ---- New Jersey ----
  { id: "palisades_park", name: "Palisades Park, NJ", region: "nj", state: "NJ", center: [-73.997, 40.848], bbox: [-74.006, 40.838, -73.985, 40.858], zips: ["07650"] },
  { id: "fort_lee", name: "Fort Lee, NJ", region: "nj", state: "NJ", center: [-73.973, 40.851], bbox: [-73.985, 40.838, -73.955, 40.866], zips: ["07024"] },
  { id: "leonia", name: "Leonia, NJ", region: "nj", state: "NJ", center: [-73.988, 40.862], bbox: [-74.0, 40.858, -73.976, 40.875], zips: ["07605"] },
  { id: "ridgefield", name: "Ridgefield, NJ", region: "nj", state: "NJ", center: [-74.009, 40.834], bbox: [-74.025, 40.82, -73.998, 40.838], zips: ["07657"] },
  { id: "edgewater", name: "Edgewater, NJ", region: "nj", state: "NJ", center: [-73.973, 40.822], bbox: [-73.99, 40.8, -73.958, 40.838], zips: ["07020"] },
  { id: "englewood", name: "Englewood / Englewood Cliffs, NJ", region: "nj", state: "NJ", center: [-73.965, 40.89], bbox: [-73.99, 40.875, -73.94, 40.91], zips: ["07631", "07632"] },
  { id: "hackensack", name: "Hackensack, NJ", region: "nj", state: "NJ", center: [-74.044, 40.886], bbox: [-74.07, 40.865, -74.025, 40.905], zips: ["07601"] },
  { id: "bergenfield", name: "Bergenfield, NJ", region: "nj", state: "NJ", center: [-73.998, 40.927], bbox: [-74.02, 40.912, -73.985, 40.942], zips: ["07621"] },
  { id: "paramus", name: "Paramus, NJ", region: "nj", state: "NJ", center: [-74.07, 40.945], bbox: [-74.1, 40.925, -74.04, 40.97], zips: ["07652"] },
  { id: "jersey_city", name: "Jersey City, NJ", region: "nj", state: "NJ", center: [-74.06, 40.725], bbox: [-74.09, 40.7, -74.03, 40.75], zips: ["07302", "07306", "07310"] },
  { id: "edison", name: "Edison, NJ", region: "nj", state: "NJ", center: [-74.38, 40.52], bbox: [-74.43, 40.49, -74.33, 40.56], zips: ["08817", "08820", "08837"] },
  { id: "east_brunswick", name: "East Brunswick, NJ", region: "nj", state: "NJ", center: [-74.415, 40.428], bbox: [-74.45, 40.4, -74.38, 40.45], zips: ["08816"] },
  // ---- New York ----
  { id: "ktown_manhattan", name: "Manhattan Koreatown, NY", region: "ny", state: "NY", center: [-73.987, 40.7477], bbox: [-73.992, 40.744, -73.982, 40.751], zips: ["10001", "10016"] },
  { id: "manhattan", name: "Manhattan (Midtown & Downtown)", region: "ny", state: "NY", center: [-73.98, 40.745], bbox: [-74.015, 40.7, -73.94, 40.78], zips: ["10003", "10016", "10017", "10022"] },
  { id: "murray_hill_queens", name: "Murray Hill, Queens, NY", region: "ny", state: "NY", center: [-73.812, 40.762], bbox: [-73.822, 40.755, -73.8, 40.768], zips: ["11354", "11355"] },
  { id: "flushing", name: "Flushing, NY", region: "ny", state: "NY", center: [-73.83, 40.76], bbox: [-73.85, 40.745, -73.8, 40.775], zips: ["11354", "11355", "11358"] },
  { id: "bayside", name: "Bayside, NY", region: "ny", state: "NY", center: [-73.77, 40.765], bbox: [-73.8, 40.75, -73.75, 40.785], zips: ["11360", "11361"] },
  { id: "lic_astoria", name: "Long Island City / Astoria, NY", region: "ny", state: "NY", center: [-73.93, 40.758], bbox: [-73.96, 40.74, -73.9, 40.78], zips: ["11101", "11102", "11103", "11106"] },
  { id: "brooklyn", name: "Brooklyn (Williamsburg / Downtown)", region: "ny", state: "NY", center: [-73.96, 40.695], bbox: [-74.0, 40.66, -73.93, 40.725], zips: ["11201", "11211", "11249"] },
];

export function regionById(id: string) {
  return REGIONS.find((r) => r.id === id);
}

export function areaFor(lng: number, lat: number, region?: RegionId): AreaDef | undefined {
  return AREAS.find(
    (a) =>
      (!region || a.region === region) &&
      lng >= a.bbox[0] && lng <= a.bbox[2] && lat >= a.bbox[1] && lat <= a.bbox[3],
  );
}

export function regionFor(lng: number, lat: number): RegionId | undefined {
  // Area match first (more precise), then region bbox.
  const a = areaFor(lng, lat);
  if (a) return a.region;
  return REGIONS.find((r) => lng >= r.bbox[0] && lng <= r.bbox[2] && lat >= r.bbox[1] && lat <= r.bbox[3])?.id;
}

/**
 * Counties / cities each region is limited to. Venues tagged with any other
 * jurisdiction are left out of every public list, ranking and count (admin still
 * sees them). D.C. area: the District plus Fairfax and Arlington counties (VA)
 * and Montgomery and Howard counties (MD). Independent cities such as the City of
 * Fairfax, Falls Church and Alexandria are not part of Fairfax County.
 */
export const REGION_JURISDICTIONS: Partial<Record<RegionId, string[]>> = {
  dc: ["Washington, D.C.", "Fairfax County", "Arlington County", "Montgomery County", "Howard County"],
};

export function inScope(v: { region: RegionId; jurisdiction?: string; areaId?: string }): boolean {
  const allowed = REGION_JURISDICTIONS[v.region];
  if (!allowed) return true;
  if (v.jurisdiction) return allowed.includes(v.jurisdiction);
  return !!v.areaId; // not looked up yet: keep only if inside a tracked area
}
