import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CURATED_ORGS, CURATED_RECURRING_EVENTS, CURATED_VENUES } from "../../data/curated";
import { upsertVenues } from "../dedupe";
import { bus } from "../bus";
import { AREAS, areaFor, regionFor } from "../regions";
import { jKey, readJurisdictionCache } from "../jurisdiction";
import { isNonVenue, NIGHTLIFE_NAME } from "../relevance";
import { scoreAreas } from "../scoring";
import { loadDb, store } from "../store";
import type { Database, KEvent, Organization, SourceStatus, Venue } from "../types";
import { hoursSince, nowIso } from "../util";
import { ingestCensus } from "./census";
import { dedupeEvents, ingestEventbrite, ingestIcs, ingestTicketmaster } from "./events";
import { geocode, ingestNominatim } from "./nominatim";
import { enrichFoursquare, enrichGooglePlaces, enrichYelp } from "./popularity";
import { discoverGooglePlaces } from "./google-discovery";

// Ingestion orchestrator. Called by `npm run ingest`, by the admin "Refresh"
// button and by the background scheduler. Each source runs independently; a
// failure is recorded on that source (shown in Admin → API health) and does
// not stop the others.

type Log = (s: string) => void;
let running = false;
export const isRunning = () => running;

const GEOCODE_CACHE = path.join(process.cwd(), "data", "geocode-cache.json");
function readGeoCache(): Record<string, { lat: number; lng: number; display: string; osmUrl: string } | null> {
  try { return JSON.parse(readFileSync(GEOCODE_CACHE, "utf8")); } catch { return {}; }
}

async function cachedGeocode(q: string) {
  const c = readGeoCache();
  if (q in c) return c[q];
  const r = await geocode(q);
  c[q] = r;
  writeFileSync(GEOCODE_CACHE, JSON.stringify(c, null, 1));
  return r;
}

async function runSource(db: Database, id: string, log: Log, fn: () => Promise<number>) {
  const s = db.sources.find((x) => x.id === id)!;
  if (!s.enabled) { log(`- ${s.name}: disabled`); return; }
  if (!s.configured) { log(`- ${s.name}: not configured (missing API key) — skipped`); return; }
  s.lastRunAt = nowIso();
  bus.emit("update", { type: "source_start", id });
  try {
    const n = await fn();
    s.lastSuccessAt = nowIso();
    s.lastError = undefined;
    s.recordsLastRun = n;
    log(`✓ ${s.name}: ${n} records`);
  } catch (e) {
    s.lastError = (e as Error).message;
    log(`✗ ${s.name}: ${s.lastError}`);
  }
  await store().saveSources(db.sources);
  bus.emit("update", { type: "source_done", id });
}

export interface RunOptions {
  only?: string[]; // source ids
  force?: boolean; // ignore refresh intervals
  osmFromFile?: string; // load a pre-fetched OSM dump instead of querying
  googleFromFile?: string; // load a pre-fetched Google discovery file (gitignored) instead of querying
  log?: Log;
}

export async function runIngest(opts: RunOptions = {}) {
  if (running) throw new Error("Ingestion already running");
  running = true;
  const log = opts.log || console.log;
  try {
    const db = await loadDb();
    const due = (id: string) => {
      if (opts.only && !opts.only.includes(id)) return false;
      if (opts.force || opts.only) return true;
      const s = db.sources.find((x) => x.id === id)!;
      return hoursSince(s.lastSuccessAt) * 60 >= s.refreshMinutes;
    };

    // ---- curated seed (always idempotent) ----
    if (!opts.only || opts.only.includes("curated")) {
      await seedCurated(db, log);
    }

    // ---- venues: OSM ----
    if (due("osm_nominatim")) {
      await runSource(db, "osm_nominatim", log, async () => {
        let venues: Venue[];
        if (opts.osmFromFile && opts.osmFromFile.split(",").every((f) => existsSync(f))) {
          venues = opts.osmFromFile.split(",").flatMap((f) => (JSON.parse(readFileSync(f, "utf8")).venues as Venue[]));
          log(`  loaded ${venues.length} OSM venues from ${opts.osmFromFile}`);
        } else {
          venues = (await ingestNominatim({ log })).venues;
        }
        venues = venues
          .filter((v) => !isNonVenue(v.name))
          // Korean pubs saved as restaurants in older snapshots
          .map((v) => (v.category === "restaurant" && NIGHTLIFE_NAME.test(v.name) ? { ...v, category: "bar_lounge" as const } : v));
        const r = upsertVenues(db.venues, venues);
        db.venues = r.venues;
        log(`  +${r.added} new, ${r.updated} updated, ${r.merged} merged as duplicates`);
        await store().saveVenues(db.venues);
        return venues.length;
      });
    }

    // ---- popularity enrichment ----
    const active = () => db.venues.filter((v) => !v.hidden && !v.mergedInto);
    const applyEnrichment = async (rows: (Pick<Venue, "id"> & Partial<Venue>)[]) => {
      const byId = new Map(rows.map((r) => [r.id, r]));
      db.venues = db.venues.map((v) => (byId.has(v.id) ? { ...v, ...byId.get(v.id), lastUpdated: nowIso() } : v));
      await store().saveVenues(db.venues);
      return rows.length;
    };
    if (opts.googleFromFile && existsSync(opts.googleFromFile)) {
      const g = db.sources.find((x) => x.id === "google_places");
      if (g) g.configured = true; // a saved discovery file needs no key
    }
    if (due("google_places")) await runSource(db, "google_places", log, async () => {
      // 1) discovery: find Korean businesses OSM doesn't have
      let found: Venue[];
      if (opts.googleFromFile && existsSync(opts.googleFromFile)) {
        found = JSON.parse(readFileSync(opts.googleFromFile, "utf8")).venues as Venue[];
        log(`  loaded ${found.length} Google venues from ${opts.googleFromFile}`);
      } else {
        found = (await discoverGooglePlaces({ apiKey: process.env.GOOGLE_PLACES_API_KEY!, log })).venues;
      }
      const r = upsertVenues(db.venues, found.filter((v) => !isNonVenue(v.name)));
      db.venues = r.venues;
      log(`  Google discovery: +${r.added} new, ${r.updated} updated, ${r.merged} merged with existing`);
      await store().saveVenues(db.venues);
      // 2) ratings for venues that came from elsewhere (skipped when loading from a file)
      if (opts.googleFromFile || process.env.GOOGLE_ENRICH === "0") return found.length;
      const others = active().filter((v) => !v.id.startsWith("gpl-") && !v.popularity);
      return found.length + (await applyEnrichment(await enrichGooglePlaces(others, process.env.GOOGLE_PLACES_API_KEY!)));
    });
    if (due("yelp")) await runSource(db, "yelp", log, async () => applyEnrichment(await enrichYelp(active(), process.env.YELP_API_KEY!)));
    if (due("foursquare")) await runSource(db, "foursquare", log, async () => applyEnrichment(await enrichFoursquare(active(), process.env.FOURSQUARE_API_KEY!)));

    // ---- events ----
    const replaceEvents = async (prefix: string, incoming: KEvent[]) => {
      // keep curated + other sources, replace this source's events; drop past ones
      const keep = db.events.filter((e) => !e.id.startsWith(prefix));
      db.events = dedupeEvents([...keep, ...incoming]).filter((e) => !e.start || new Date(e.end || e.start).getTime() > Date.now() - 864e5);
      await store().saveEvents(db.events);
      return incoming.length;
    };
    if (due("ticketmaster")) await runSource(db, "ticketmaster", log, async () => replaceEvents("tm-", await ingestTicketmaster(process.env.TICKETMASTER_API_KEY!)));
    if (due("eventbrite")) {
      const ids = (process.env.EVENTBRITE_ORGANIZER_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
      await runSource(db, "eventbrite", log, async () => replaceEvents("eb-", await ingestEventbrite(process.env.EVENTBRITE_TOKEN!, ids)));
    }
    if (due("ics_calendars")) {
      const feeds = [
        ...db.organizations.filter((o) => o.calendarIcsUrl).map((o) => ({ url: o.calendarIcsUrl!, org: o })),
        ...(process.env.ICS_FEEDS || "").split(",").map((u) => u.trim()).filter(Boolean).map((url) => ({ url })),
      ];
      if (feeds.length) await runSource(db, "ics_calendars", log, async () => replaceEvents("ics-", await ingestIcs(feeds)));
      else log("- Public organization calendars: no feeds configured yet — skipped");
    }

    // ---- demographics ----
    if (due("census_acs")) {
      await runSource(db, "census_acs", log, async () => {
        const areas = await ingestCensus();
        db.areas = areas;
        await store().saveAreas(areas);
        return areas.filter((a) => a.census).length;
      });
    }

    // ---- county / city / borough (offline, from the committed cache) ----
    {
      const jc = readJurisdictionCache();
      let tagged = 0, moved = 0;
      db.venues = db.venues.map((v) => {
        const j = jc[jKey(v.lat, v.lng)];
        if (!j) return v;
        tagged++;
        let areaId = v.areaId;
        // An area box can spill over a border (e.g. Rosslyn VA inside the D.C. box):
        // keep the venue in an area of its real state.
        const cur = AREAS.find((a) => a.id === areaId);
        if (cur && cur.state !== j.state) {
          const better = AREAS.find((a) => a.region === v.region && a.state === j.state && v.lng >= a.bbox[0] && v.lng <= a.bbox[2] && v.lat >= a.bbox[1] && v.lat <= a.bbox[3]);
          areaId = better?.id;
          moved++;
        }
        return v.jurisdiction === j.name && v.areaId === areaId ? v : { ...v, jurisdiction: j.name, areaId };
      });
      await store().saveVenues(db.venues);
      if (tagged) log(`  county/city tagged on ${tagged} venues${moved ? `, ${moved} moved to an area in their own state` : ""}`);
    }

    // ---- recompute & snapshot history ----
    const fresh = await loadDb();
    const areaScores = scoreAreas(fresh);
    const at = nowIso();
    await store().appendHistory(areaScores.map((a) => ({ at, areaId: a.areaId, venueCount: a.counts.venues, eventCount: a.counts.events, areaScore: a.score })));
    await store().setMeta({ lastIngestAt: at });
    bus.emit("update", { type: "ingest_complete", at });
    log(`Done. ${fresh.venues.length} venues, ${fresh.organizations.length} organizations, ${fresh.events.length} events.`);
  } finally {
    running = false;
  }
}

async function seedCurated(db: Database, log: Log) {
  const retrievedAt = nowIso();
  // Organizations
  const orgs: Organization[] = [];
  for (const c of CURATED_ORGS) {
    const prev = db.organizations.find((o) => o.id === c.id);
    const g = c.geocodeQuery ? await cachedGeocode(c.geocodeQuery) : null;
    orgs.push({
      ...c,
      lat: g?.lat, lng: g?.lng,
      provenance: [
        { source: "Curated from organization's public website", sourceUrl: c.website, retrievedAt: prev?.provenance[0]?.retrievedAt || retrievedAt, status: prev?.verified ? "recent" : "unverified" },
        ...(g ? [{ source: "Address geocoded via OpenStreetMap (Nominatim)", sourceUrl: g.osmUrl, license: "ODbL 1.0", retrievedAt, status: "recent" as const }] : []),
      ],
      verified: prev?.verified ?? false,
      calendarIcsUrl: prev?.calendarIcsUrl ?? c.calendarIcsUrl,
      lastUpdated: prev?.lastUpdated || retrievedAt,
    });
  }
  // keep admin-added orgs
  const curatedIds = new Set(CURATED_ORGS.map((c) => c.id));
  db.organizations = [...orgs, ...db.organizations.filter((o) => !curatedIds.has(o.id))];
  await store().saveOrganizations(db.organizations);

  // Organizations with an address also appear on the map as venues.
  const orgVenues: Venue[] = orgs.filter((o) => o.lat != null).map((o) => {
    const region = regionFor(o.lng!, o.lat!) || o.region;
    return {
      id: `org-${o.id}`, name: o.name,
      category: o.category === "cultural" ? "cultural_center" : o.category === "professional" ? "professional_assoc" : "nonprofit",
      region, areaId: areaFor(o.lng!, o.lat!, region)?.id, address: o.address, lat: o.lat!, lng: o.lng!, website: o.website,
      relevanceReason: "Korean-American community organization", koreanRelevance: 1, youngAdultProgramming: null,
      provenance: o.provenance, verified: o.verified, firstSeen: retrievedAt, lastUpdated: retrievedAt,
    };
  });
  const uniVenues: Venue[] = [];
  for (const u of CURATED_VENUES) {
    const g = await cachedGeocode(u.geocodeQuery);
    if (!g) { log(`  ! could not geocode ${u.name}`); continue; }
    const region = regionFor(g.lng, g.lat);
    if (!region) { log(`  ! ${u.name} outside coverage`); continue; }
    uniVenues.push({
      id: u.id, name: u.name, category: u.category, region, areaId: areaFor(g.lng, g.lat, region)?.id, address: g.display.split(",").slice(0, 4).join(","),
      lat: g.lat, lng: g.lng, website: u.website, relevanceReason: u.relevanceReason, koreanRelevance: u.koreanRelevance, youngAdultProgramming: null,
      provenance: [{ source: "Curated (campus) + OpenStreetMap geocode", sourceUrl: g.osmUrl, license: "ODbL 1.0", retrievedAt, status: "unverified" }],
      verified: false, firstSeen: retrievedAt, lastUpdated: retrievedAt,
    });
  }
  const r = upsertVenues(db.venues, [...orgVenues, ...uniVenues]);
  db.venues = r.venues;
  await store().saveVenues(db.venues);

  // Recurring events (historical, no upcoming date)
  const rec: KEvent[] = [];
  for (const e of CURATED_RECURRING_EVENTS) {
    const g = e.geocodeQuery ? await cachedGeocode(e.geocodeQuery) : null;
    rec.push({
      id: e.id, name: e.name, category: e.category, region: e.region, venueName: e.venueName, lat: g?.lat, lng: g?.lng,
      start: null, recurrenceNote: e.recurrenceNote, organizer: e.organizer, url: e.url, isFree: null,
      provenance: [{ source: "Curated — historical recurring event", sourceUrl: e.url, retrievedAt, status: "historical" }],
      lastChecked: retrievedAt,
    });
  }
  db.events = [...db.events.filter((x) => !x.id.startsWith("rec-")), ...rec];
  await store().saveEvents(db.events);
  log(`✓ Curated seed: ${orgs.length} organizations, ${uniVenues.length} campuses, ${rec.length} recurring events`);
}

export type { SourceStatus };
