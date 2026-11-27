// Copies the local JSON store (data/db.json) into PostgreSQL (DATABASE_URL).
// Useful to seed a fresh production database from a locally ingested snapshot.
import { readFileSync } from "node:fs";
import { pgStore } from "../lib/store/pg-store";
import type { Database } from "../lib/types";
(async () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const db = JSON.parse(readFileSync(process.env.DATA_FILE || "data/db.json", "utf8")) as Database;
  const pg = pgStore(process.env.DATABASE_URL);
  await pg.saveVenues(db.venues);
  await pg.saveOrganizations(db.organizations);
  await pg.saveEvents(db.events);
  await pg.saveSources(db.sources);
  if (db.settings) await pg.saveSettings(db.settings);
  if (db.areas?.length) await pg.saveAreas(db.areas);
  if (db.history?.length) await pg.appendHistory(db.history);
  await pg.setMeta(db.meta);
  console.log(`Synced ${db.venues.length} venues, ${db.organizations.length} orgs, ${db.events.length} events.`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
