import { Pool, type PoolClient } from "pg";
import type { Database, KEvent, Organization, Venue } from "../types";
import type { Store } from "./index";

// PostgreSQL + PostGIS implementation. Schema: db/schema.sql.

let pool: Pool | null = null;
function getPool(url: string) {
  if (!pool) pool = new Pool({ connectionString: url, max: 5, ssl: process.env.PGSSL === "1" ? { rejectUnauthorized: false } : undefined });
  return pool;
}

async function tx<T>(url: string, fn: (c: PoolClient) => Promise<T>) {
  const c = await getPool(url).connect();
  try {
    await c.query("BEGIN");
    const r = await fn(c);
    await c.query("COMMIT");
    return r;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

/** Upsert all rows, delete rows not in the list. */
async function replaceAll(c: PoolClient, table: string, ids: string[]) {
  if (ids.length) await c.query(`DELETE FROM ${table} WHERE NOT (id = ANY($1::text[]))`, [ids]);
  else await c.query(`DELETE FROM ${table}`);
}

const point = (lng?: number, lat?: number) => (lng != null && lat != null ? `SRID=4326;POINT(${lng} ${lat})` : null);

let cache: { db: Database; at: number } | null = null;
const TTL = 15_000;

export function pgStore(url: string): Store {
  const q = (sql: string, params?: unknown[]) => getPool(url).query(sql, params);
  const bust = () => { cache = null; };
  return {
    kind: "postgres",
    async load() {
      if (cache && Date.now() - cache.at < TTL) return structuredClone(cache.db);
      const [v, o, e, s, st, h] = await Promise.all([
        q("SELECT data FROM venues"),
        q("SELECT data FROM organizations"),
        q("SELECT data FROM events"),
        q("SELECT data FROM sources"),
        q("SELECT key, value FROM settings"),
        q("SELECT at, area_id, venue_count, event_count, area_score FROM activity_history WHERE at > now() - interval '180 days' ORDER BY at"),
      ]);
      const kv = Object.fromEntries(st.rows.map((r) => [r.key, r.value]));
      const db: Database = {
        venues: v.rows.map((r) => r.data),
        organizations: o.rows.map((r) => r.data),
        events: e.rows.map((r) => r.data),
        areas: kv.areas || [],
        sources: s.rows.map((r) => r.data),
        settings: kv.settings,
        history: h.rows.map((r) => ({ at: r.at.toISOString(), areaId: r.area_id, venueCount: r.venue_count, eventCount: r.event_count, areaScore: r.area_score })),
        meta: kv.meta || { createdAt: new Date().toISOString(), version: 1 },
      };
      cache = { db, at: Date.now() };
      return structuredClone(db);
    },
    async saveVenues(list: Venue[]) {
      await tx(url, async (c) => {
        for (const v of list) {
          await c.query(
            `INSERT INTO venues (id,name,category,region,area_id,zip,geom,korean_relevance,verified,hidden,merged_into,first_seen,last_updated,data)
             VALUES ($1,$2,$3,$4,$5,$6,$7::geography,$8,$9,$10,NULL,$11,$12,$13)
             ON CONFLICT (id) DO UPDATE SET name=$2,category=$3,region=$4,area_id=$5,zip=$6,geom=$7::geography,korean_relevance=$8,
               verified=$9,hidden=$10,first_seen=$11,last_updated=$12,data=$13`,
            [v.id, v.name, v.category, v.region, v.areaId ?? null, v.zip ?? null, point(v.lng, v.lat), v.koreanRelevance, v.verified, !!v.hidden, v.firstSeen, v.lastUpdated, v],
          );
        }
        // merged_into is a FK, so set it after all rows exist
        for (const v of list) if (v.mergedInto) await c.query("UPDATE venues SET merged_into=$2 WHERE id=$1", [v.id, v.mergedInto]);
        await replaceAll(c, "venues", list.map((v) => v.id));
      });
      bust();
    },
    async saveOrganizations(list: Organization[]) {
      await tx(url, async (c) => {
        for (const o of list) {
          await c.query(
            `INSERT INTO organizations (id,name,category,region,geom,website,verified,last_updated,data)
             VALUES ($1,$2,$3,$4,$5::geography,$6,$7,$8,$9)
             ON CONFLICT (id) DO UPDATE SET name=$2,category=$3,region=$4,geom=$5::geography,website=$6,verified=$7,last_updated=$8,data=$9`,
            [o.id, o.name, o.category, o.region, point(o.lng, o.lat), o.website, o.verified, o.lastUpdated, o],
          );
        }
        await replaceAll(c, "organizations", list.map((o) => o.id));
      });
      bust();
    },
    async saveEvents(list: KEvent[]) {
      await tx(url, async (c) => {
        for (const e of list) {
          await c.query(
            `INSERT INTO events (id,name,category,region,geom,starts_at,ends_at,is_free,source,last_checked,data)
             VALUES ($1,$2,$3,$4,$5::geography,$6,$7,$8,$9,$10,$11)
             ON CONFLICT (id) DO UPDATE SET name=$2,category=$3,region=$4,geom=$5::geography,starts_at=$6,ends_at=$7,is_free=$8,source=$9,last_checked=$10,data=$11`,
            [e.id, e.name, e.category, e.region, point(e.lng, e.lat), e.start, e.end ?? null, e.isFree ?? null, e.provenance[0]?.source || "unknown", e.lastChecked, e],
          );
        }
        await replaceAll(c, "events", list.map((e) => e.id));
      });
      bust();
    },
    async saveSettings(s) {
      await q("INSERT INTO settings (key,value) VALUES ('settings',$1) ON CONFLICT (key) DO UPDATE SET value=$1", [s]);
      bust();
    },
    async saveAreas(a) {
      await q("INSERT INTO settings (key,value) VALUES ('areas',$1) ON CONFLICT (key) DO UPDATE SET value=$1", [JSON.stringify(a)]);
      bust();
    },
    async saveSources(list) {
      await tx(url, async (c) => {
        for (const s of list) await c.query("INSERT INTO sources (id,data) VALUES ($1,$2) ON CONFLICT (id) DO UPDATE SET data=$2", [s.id, s]);
      });
      bust();
    },
    async appendHistory(h) {
      await tx(url, async (c) => {
        for (const p of h) {
          await c.query("INSERT INTO activity_history (at,area_id,venue_count,event_count,area_score) VALUES ($1,$2,$3,$4,$5)", [p.at, p.areaId, p.venueCount, p.eventCount, p.areaScore]);
        }
      });
      bust();
    },
    async setMeta(m) {
      const cur = (await q("SELECT value FROM settings WHERE key='meta'")).rows[0]?.value || { createdAt: new Date().toISOString(), version: 1 };
      await q("INSERT INTO settings (key,value) VALUES ('meta',$1) ON CONFLICT (key) DO UPDATE SET value=$1", [{ ...cur, ...m }]);
      bust();
    },
  };
}

/** Nearby search using PostGIS (used by /api/venues when DATABASE_URL is set). */
export async function pgNearby(url: string, lat: number, lng: number, radiusM: number): Promise<Venue[]> {
  const r = await getPool(url).query(
    `SELECT data FROM venues WHERE NOT hidden AND merged_into IS NULL
       AND ST_DWithin(geom, ST_MakePoint($2,$1)::geography, $3)
     ORDER BY geom <-> ST_MakePoint($2,$1)::geography LIMIT 500`,
    [lat, lng, radiusM],
  );
  return r.rows.map((x) => x.data);
}
