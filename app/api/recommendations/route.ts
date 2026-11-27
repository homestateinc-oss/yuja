import { NextResponse } from "next/server";
import { getRecommendations } from "@/lib/queries";
import type { RegionId } from "@/lib/types";

export const dynamic = "force-dynamic";
// GET /api/recommendations?q=Best places Friday evening in Northern Virginia
//   or structured: ?region=nj&days=5,6&slots=3,4&kind=venues&category=cafe_bakery
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const nums = (k: string) => sp.get(k)?.split(",").map(Number).filter((n) => !Number.isNaN(n));
  const res = await getRecommendations({
    text: sp.get("q") || undefined,
    region: (sp.get("region") as RegionId) || undefined,
    days: nums("days"),
    slots: nums("slots"),
    kind: (sp.get("kind") as never) || undefined,
    categories: (sp.get("category")?.split(",") as never) || undefined,
    limit: sp.get("limit") ? Number(sp.get("limit")) : undefined,
  });
  return NextResponse.json(res);
}
