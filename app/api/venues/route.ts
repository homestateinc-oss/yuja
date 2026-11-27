import { NextResponse } from "next/server";
import { filterVenues, getData, parseVenueQuery } from "@/lib/queries";
import { pgNearby } from "@/lib/store/pg-store";

export const dynamic = "force-dynamic";

// GET /api/venues?region=nj&category=cafe_bakery,karaoke&q=fort lee&zip=07024
//   &minScore=60&near=40.85,-73.97&radius=1500&day=4&slot=3&sort=activity|events|updated|relevance|best_time|distance&limit=50
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = parseVenueQuery(sp);
  const { scored } = await getData();
  let pool = scored;
  if (q.near && process.env.DATABASE_URL) {
    // Use PostGIS for the radius search, then apply the remaining filters.
    const ids = new Set((await pgNearby(process.env.DATABASE_URL, q.near.lat, q.near.lng, q.near.radiusM)).map((v) => v.id));
    pool = scored.filter((v) => ids.has(v.id));
  }
  const { venues, total, distances } = filterVenues(pool, q);
  return NextResponse.json({
    total,
    venues: venues.map((v) => ({ ...v, distanceM: distances.get(v.id) })),
  });
}
