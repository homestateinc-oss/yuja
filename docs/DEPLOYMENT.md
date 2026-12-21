# Deployment

## Quickest: Vercel, read-only snapshot (free Hobby plan)

1. Sign in at vercel.com with GitHub → **Add New → Project** → import this repo. No settings are needed.
2. Deploy. `npm run build` first runs `scripts/build-data.ts`, which rebuilds `data/db.json`
   offline from the committed OSM snapshots (`data/osm-venues-*.json`) and curated list,
   and the file is bundled with every server route.

Without `DATABASE_URL` the site is a **read-only snapshot**: browsing, map, rankings and
recommendations all work; admin edits are refused and the daily cron replies `skipped`.
Admin is disabled (503) until you set `ADMIN_TOKEN`. To make it writable and self-refreshing,
add Postgres as in Option A below.

## Option A: Vercel + Supabase (managed)

1. **Database.** Create a Supabase project, which has PostGIS available. Copy the connection string (Settings → Database → URI, use the pooler for serverless) into `DATABASE_URL`, and set `PGSSL=1`.
2. **Schema.** Run this locally with `DATABASE_URL` exported:

   ```bash
   npm run db:migrate
   ```

3. **Seed.** Either run `npm run ingest` locally and then `npm run db:sync` to copy `data/db.json` into Postgres, or skip seeding and let the first cron run fill the database.
4. **Vercel.** Import the repository and set these environment variables in the project settings:
   - `DATABASE_URL`, `PGSSL=1`
   - `ADMIN_TOKEN`: a long random string
   - `CRON_SECRET`: a long random string
   - any provider keys from `.env.example`
   - `NEXT_PUBLIC_MAP_STYLE_URL` (optional)
   - `NOMINATIM_USER_AGENT` with a real contact address for your deployment
5. **Scheduled refresh.** `vercel.json` defines a cron job that calls `/api/cron` once a day (09:17 UTC), the most the free Hobby plan allows. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically. Each run executes only the sources that are due (OSM weekly, events every 6 h, and so on), so calls never exceed provider limits. On the Pro plan you can make it hourly (`0 * * * *`).
6. **Long ingests.** A full OSM sweep (about 8 minutes) exceeds serverless time limits. Run the weekly OSM refresh from a machine or a GitHub Action with `npm run ingest -- --only=osm`, and keep cron for the faster event sources.

Notes:
- The JSON store is **not** suitable for Vercel, whose filesystem is read-only and not shared. Always set `DATABASE_URL` there.
- The update stream (`/api/stream`) works on Vercel's Node runtime. Each open stream holds a function instance, so a deployment with many concurrent viewers should switch the client to polling `/api/status`, or move the stream to a dedicated service.

## Option B: single VM or container (simplest full-featured)

```bash
npm ci
```

```bash
npm run build
```

```bash
DATABASE_URL=postgres://… ADMIN_TOKEN=… ENABLE_SCHEDULER=1 npm start
```

With `ENABLE_SCHEDULER=1`, the server checks for due sources every `SCHEDULER_TICK_MINUTES` (default 15) and runs them in the background. Run one instance with the scheduler on. If you scale out, start the other instances with `ENABLE_SCHEDULER=0`.

Minimal Dockerfile:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "start"]
```

PostgreSQL with PostGIS: use the `postgis/postgis:16-3.4` image, or any managed Postgres that has the `postgis` extension (RDS, Cloud SQL, Neon, Supabase).

## Redis (optional, multi-instance)

One instance needs no Redis. The in-process event bus (`lib/bus.ts`) feeds the update stream, and the stores keep short in-memory caches. With several instances, replace `bus` with Redis pub/sub so every instance's stream sees ingestion events. Lowering the PG store cache TTL (`lib/store/pg-store.ts`, 15 s) also keeps instances consistent.

## Map tiles

The default basemap is CARTO Dark Matter, which is free with attribution and suits low-to-moderate traffic. For production traffic, use a paid or self-hosted vector style (MapTiler, Stadia, Mapbox, or Protomaps PMTiles) and set `NEXT_PUBLIC_MAP_STYLE_URL`. If the style can't load, the map falls back to a plain dark background and still shows every marker.

## Security checklist

- `ADMIN_TOKEN` must be set in production. Without it, admin endpoints return 503 in production.
- `CRON_SECRET` protects `/api/cron`.
- Restrict Google API keys by API and by server IP.
- Keep the provider keys server-side only. Never prefix them with `NEXT_PUBLIC_`.
