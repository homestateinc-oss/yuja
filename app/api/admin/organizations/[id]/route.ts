import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/server/admin";
import { loadDb, store } from "@/lib/store";
import { nowIso } from "@/lib/util";

export const dynamic = "force-dynamic";
const Body = z.object({
  verified: z.boolean().optional(),
  calendarIcsUrl: z.string().url().or(z.literal("")).optional(),
  targetAudience: z.string().max(300).optional(),
  volunteerInfo: z.string().max(500).optional(),
  socialEvents: z.string().max(500).optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const db = await loadDb();
  const o = db.organizations.find((x) => x.id === params.id);
  if (!o) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const b = parsed.data;
  if (b.verified !== undefined) {
    o.verified = b.verified;
    o.provenance = o.provenance.map((p, i) => (i === 0 ? { ...p, status: b.verified ? "recent" : "unverified", retrievedAt: nowIso() } : p));
  }
  if (b.calendarIcsUrl !== undefined) o.calendarIcsUrl = b.calendarIcsUrl || undefined;
  for (const k of ["targetAudience", "volunteerInfo", "socialEvents"] as const) if (b[k] !== undefined) o[k] = b[k] || undefined;
  o.lastUpdated = nowIso();
  await store().saveOrganizations(db.organizations);
  return NextResponse.json(o);
}
