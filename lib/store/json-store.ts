import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Database } from "../types";
import type { Store } from "./index";

const FILE = process.env.DATA_FILE || path.join(process.cwd(), "data", "db.json");

function empty(): Database {
  return {
    venues: [], organizations: [], events: [], areas: [], sources: [], history: [],
    settings: undefined as unknown as Database["settings"],
    meta: { createdAt: new Date().toISOString(), version: 1 },
  };
}

let cache: { db: Database; mtime: number } | null = null;

function read(): Database {
  if (!existsSync(FILE)) return empty();
  const raw = readFileSync(FILE, "utf8");
  return JSON.parse(raw) as Database;
}

/** Serverless hosts (Vercel, Netlify…) ship a read-only filesystem. */
export const jsonReadOnly = () =>
  !process.env.JSON_STORE_WRITABLE && Boolean(process.env.VERCEL || process.env.JSON_STORE_READONLY);

function write(db: Database) {
  if (jsonReadOnly()) {
    throw new Error("This deployment is read-only: set DATABASE_URL (Postgres + PostGIS) to save changes.");
  }
  mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(db));
  renameSync(tmp, FILE); // atomic replace
  cache = null;
}

function mutate(fn: (db: Database) => void) {
  const db = read();
  fn(db);
  write(db);
}

export function jsonStore(): Store {
  return {
    kind: "json",
    async load() {
      // Cheap in-process cache; the file is re-read when ingestion rewrites it.
      const { statSync } = await import("node:fs");
      const mtime = existsSync(FILE) ? statSync(FILE).mtimeMs : 0;
      if (!cache || cache.mtime !== mtime) cache = { db: read(), mtime };
      return structuredClone(cache.db);
    },
    async saveVenues(v) { mutate((db) => { db.venues = v; }); },
    async saveEvents(e) { mutate((db) => { db.events = e; }); },
    async saveOrganizations(o) { mutate((db) => { db.organizations = o; }); },
    async saveSettings(s) { mutate((db) => { db.settings = s; }); },
    async saveAreas(a) { mutate((db) => { db.areas = a; }); },
    async saveSources(s) { mutate((db) => { db.sources = s; }); },
    async appendHistory(h) { mutate((db) => { db.history = [...(db.history || []), ...h].slice(-20000); }); },
    async setMeta(m) { mutate((db) => { db.meta = { ...db.meta, ...m }; }); },
  };
}
