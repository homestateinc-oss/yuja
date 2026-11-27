-- K-Social Radar — PostgreSQL + PostGIS schema
-- Apply with:  npm run db:migrate   (or psql "$DATABASE_URL" -f db/schema.sql)
-- Idempotent: safe to run repeatedly.

CREATE EXTENSION IF NOT EXISTS postgis;

-- Venues: businesses, cultural centers, churches, universities, etc.
-- Key fields are real columns (filterable / indexable); the full record,
-- including provenance, lives in `data` so the schema can evolve without
-- migrations for every new attribute.
CREATE TABLE IF NOT EXISTS venues (
  id                text PRIMARY KEY,
  name              text NOT NULL,
  category          text NOT NULL,
  region            text NOT NULL CHECK (region IN ('dc','nj','ny')),
  area_id           text,
  zip               text,
  geom              geography(Point, 4326) NOT NULL,
  korean_relevance  real NOT NULL,
  verified          boolean NOT NULL DEFAULT false,
  hidden            boolean NOT NULL DEFAULT false,
  merged_into       text REFERENCES venues(id) ON DELETE SET NULL,
  first_seen        timestamptz NOT NULL,
  last_updated      timestamptz NOT NULL,
  data              jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS venues_geom_idx     ON venues USING gist (geom);
CREATE INDEX IF NOT EXISTS venues_region_idx   ON venues (region, category);
CREATE INDEX IF NOT EXISTS venues_area_idx     ON venues (area_id);
CREATE INDEX IF NOT EXISTS venues_updated_idx  ON venues (last_updated DESC);
CREATE INDEX IF NOT EXISTS venues_name_trgm    ON venues (lower(name));

CREATE TABLE IF NOT EXISTS organizations (
  id            text PRIMARY KEY,
  name          text NOT NULL,
  category      text NOT NULL,
  region        text NOT NULL,
  geom          geography(Point, 4326),
  website       text NOT NULL,
  verified      boolean NOT NULL DEFAULT false,
  last_updated  timestamptz NOT NULL,
  data          jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS organizations_geom_idx ON organizations USING gist (geom);

CREATE TABLE IF NOT EXISTS events (
  id            text PRIMARY KEY,
  name          text NOT NULL,
  category      text NOT NULL,
  region        text NOT NULL,
  geom          geography(Point, 4326),
  starts_at     timestamptz,            -- NULL = recurring, next date unpublished
  ends_at       timestamptz,
  is_free       boolean,
  source        text NOT NULL,
  last_checked  timestamptz NOT NULL,
  data          jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS events_start_idx ON events (starts_at);
CREATE INDEX IF NOT EXISTS events_geom_idx  ON events USING gist (geom);

-- Data-source health (one row per integration)
CREATE TABLE IF NOT EXISTS sources (
  id    text PRIMARY KEY,
  data  jsonb NOT NULL
);

-- Key/value settings: scoring weights, coverage, refresh overrides
CREATE TABLE IF NOT EXISTS settings (
  key    text PRIMARY KEY,
  value  jsonb NOT NULL
);

-- Preserved historical trend snapshots, one row per area per ingestion run
CREATE TABLE IF NOT EXISTS activity_history (
  id           bigserial PRIMARY KEY,
  at           timestamptz NOT NULL,
  area_id      text NOT NULL,
  venue_count  integer NOT NULL,
  event_count  integer NOT NULL,
  area_score   real NOT NULL
);
CREATE INDEX IF NOT EXISTS activity_history_area_idx ON activity_history (area_id, at DESC);

-- Example geospatial query (used by /api/venues?near=lat,lng&radius=m):
--   SELECT data FROM venues
--   WHERE NOT hidden AND merged_into IS NULL
--     AND ST_DWithin(geom, ST_MakePoint($lng,$lat)::geography, $radius)
--   ORDER BY geom <-> ST_MakePoint($lng,$lat)::geography;
