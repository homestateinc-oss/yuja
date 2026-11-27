import type { Area, Database, HistoryPoint, KEvent, Organization, Settings, SourceStatus, Venue } from "../types";
import { SOURCE_DEFS, sourceConfigured } from "../sources";
import { jsonStore } from "./json-store";
import { pgStore } from "./pg-store";

// Persistence layer. With DATABASE_URL set, PostgreSQL + PostGIS is used
// (see db/schema.sql). Without it, a JSON file (data/db.json) is used so the
// app runs locally with zero setup. Both implement the same interface.

export interface Store {
  load(): Promise<Database>;
  saveVenues(v: Venue[]): Promise<void>;
  saveEvents(e: KEvent[]): Promise<void>;
  saveOrganizations(o: Organization[]): Promise<void>;
  saveSettings(s: Settings): Promise<void>;
  saveSources(s: SourceStatus[]): Promise<void>;
  saveAreas(a: Area[]): Promise<void>;
  appendHistory(h: HistoryPoint[]): Promise<void>;
  setMeta(m: Partial<Database["meta"]>): Promise<void>;
  kind: "postgres" | "json";
}

export const DEFAULT_SETTINGS: Settings = {
  weights: { footTraffic: 30, events: 20, popularity: 15, culturalRelevance: 15, youngAdult: 10, recurring: 10 },
  showModerateByDefault: false,
  staleAfterHours: 24 * 8,
  enabledRegions: ["dc", "nj", "ny"],
  sourceOverrides: {},
};

let _store: Store | null = null;
export function store(): Store {
  if (!_store) _store = process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : jsonStore();
  return _store;
}

/** Load the database and decorate sources with live config state. */
export async function loadDb(): Promise<Database> {
  const db = await store().load();
  db.settings = { ...DEFAULT_SETTINGS, ...db.settings, weights: { ...DEFAULT_SETTINGS.weights, ...db.settings?.weights } };
  const byId = new Map(db.sources.map((s) => [s.id, s]));
  db.sources = SOURCE_DEFS.map((d) => {
    const prev = byId.get(d.id);
    const ov = db.settings.sourceOverrides[d.id] || {};
    const { env: _env, ...rest } = d;
    return {
      ...rest,
      ...(prev ? { lastRunAt: prev.lastRunAt, lastSuccessAt: prev.lastSuccessAt, lastError: prev.lastError, recordsLastRun: prev.recordsLastRun } : {}),
      enabled: ov.enabled ?? d.enabled,
      refreshMinutes: ov.refreshMinutes ?? d.refreshMinutes,
      configured: sourceConfigured(d),
    };
  });
  return db;
}
