# Database Schema

The full DDL is in [`db/schema.sql`](../db/schema.sql) (PostgreSQL 14+ with PostGIS 3). Apply it with `npm run db:migrate`.

## Design

Each entity table has **typed columns for what is filtered, joined or indexed** (region, category, geometry, timestamps, verification flags), plus a **`data jsonb`** column holding the complete record, including its provenance array. This keeps geo queries fast and lets the record shape grow (new provider fields) without a migration for every attribute.

## Tables

| Table | Purpose | Key columns |
|---|---|---|
| `venues` | Businesses, cultural centers, churches, campuses, organization offices | `geom geography(Point)` (GiST), `region`, `category`, `area_id`, `zip`, `korean_relevance`, `verified`, `hidden`, `merged_into` → `venues.id`, `first_seen`, `last_updated` |
| `organizations` | Community organization directory | `geom`, `category`, `region`, `website`, `verified` |
| `events` | Events from every source | `starts_at` (NULL = recurring with no published date), `geom`, `is_free`, `source`, `last_checked` |
| `sources` | Integration health: last run, last success, last error, record count | `id` |
| `settings` | Key/value rows: `settings` (weights, coverage, overrides), `meta` (last ingest), `areas` (census enrichment) | `key` |
| `activity_history` | Historical snapshot per area per ingestion run | `(area_id, at)` index |

## Provenance (inside `data`)

```jsonc
"provenance": [
  { "source": "OpenStreetMap (Nominatim)", "sourceUrl": "https://www.openstreetmap.org/node/…",
    "license": "ODbL 1.0 © OpenStreetMap contributors", "retrievedAt": "2026-11-26T05:12:00Z", "status": "recent" },
  { "source": "Yelp Fusion API", "sourceUrl": "https://www.yelp.com/biz/…", "retrievedAt": "…", "status": "recent" }
]
```

`status` ∈ `verified_live | recent | historical | estimated | unverified | unavailable`.

## Example queries

Venues within 1 km of a point, nearest first:

```sql
SELECT data FROM venues
WHERE NOT hidden AND merged_into IS NULL
  AND ST_DWithin(geom, ST_MakePoint(-73.9866, 40.7477)::geography, 1000)
ORDER BY geom <-> ST_MakePoint(-73.9866, 40.7477)::geography;
```

Venue density by area:

```sql
SELECT area_id, count(*) FROM venues WHERE NOT hidden AND merged_into IS NULL GROUP BY 1 ORDER BY 2 DESC;
```

Trend for one area:

```sql
SELECT date_trunc('day', at) d, avg(area_score) FROM activity_history WHERE area_id = 'fort_lee' GROUP BY 1 ORDER BY 1;
```

## JSON store

Without `DATABASE_URL`, the same structure lives in `data/db.json`, which is written atomically through a temp file and a rename. Use it for development and single-user setups. `npm run db:sync` copies it into Postgres.
