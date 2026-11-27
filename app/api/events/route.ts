import { NextResponse } from "next/server";
import { filterEvents, getData } from "@/lib/queries";

export const dynamic = "force-dynamic";
// GET /api/events?region=ny&category=networking&free=free|paid&from=ISO&to=ISO&age=1&q=...
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const { db } = await getData();
  const events = filterEvents(db.events, {
    region: sp.get("region") || undefined,
    category: sp.get("category") || undefined,
    free: (sp.get("free") as "free" | "paid") || undefined,
    from: sp.get("from") || undefined,
    to: sp.get("to") || undefined,
    age: sp.get("age") === "1",
    q: sp.get("q") || undefined,
    includeRecurring: sp.get("recurring") !== "0",
  });
  return NextResponse.json({ total: events.length, events });
}
