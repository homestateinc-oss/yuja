import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/server/admin";
import { bus } from "@/lib/bus";
import { loadDb, store } from "@/lib/store";
import { nowIso } from "@/lib/util";

export const dynamic = "force-dynamic";

const Body = z.object({
  verified: z.boolean().optional(),
  hidden: z.boolean().optional(),
  mergeInto: z.string().optional(), // mark this record a duplicate of another
  youngAdultProgramming: z.number().min(0).max(1).nullable().optional(),
  note: z.string().max(500).optional(),
});

// PATCH /api/admin/venues/:id — verification, suppression, duplicate merge.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const db = await loadDb();
  const id = decodeURIComponent(params.id);
  const v = db.venues.find((x) => x.id === id);
  if (!v) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const b = parsed.data;
  if (b.mergeInto) {
    const target = db.venues.find((x) => x.id === b.mergeInto);
    if (!target || target.id === v.id) return NextResponse.json({ error: "Invalid merge target" }, { status: 400 });
    v.mergedInto = target.id;
    v.hidden = true;
    target.provenance = [...target.provenance, ...v.provenance];
  }
  if (b.verified !== undefined) {
    v.verified = b.verified;
    if (b.verified) v.provenance = [...v.provenance, { source: `Verified by administrator${b.note ? `: ${b.note}` : ""}`, retrievedAt: nowIso(), status: "recent" }];
  }
  if (b.hidden !== undefined) v.hidden = b.hidden;
  if (b.youngAdultProgramming !== undefined) v.youngAdultProgramming = b.youngAdultProgramming;
  v.lastUpdated = nowIso();
  await store().saveVenues(db.venues);
  bus.emit("update", { type: "venue", id });
  return NextResponse.json(v);
}
