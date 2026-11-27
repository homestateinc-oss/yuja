import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/admin";
import { duplicateCandidates } from "@/lib/dedupe";
import { loadDb } from "@/lib/store";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const db = await loadDb();
  const pairs = duplicateCandidates(db.venues).slice(0, 200).map((p) => ({
    distance: p.distance, reason: p.reason,
    a: { id: p.a.id, name: p.a.name, address: p.a.address, source: p.a.provenance[0]?.source },
    b: { id: p.b.id, name: p.b.name, address: p.b.address, source: p.b.provenance[0]?.source },
  }));
  return NextResponse.json({ pairs, mergedCount: db.venues.filter((v) => v.mergedInto).length });
}
