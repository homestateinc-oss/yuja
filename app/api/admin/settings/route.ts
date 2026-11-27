import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/server/admin";
import { bus } from "@/lib/bus";
import { loadDb, store } from "@/lib/store";

export const dynamic = "force-dynamic";

const W = z.number().min(0).max(100);
const Body = z.object({
  weights: z.object({ footTraffic: W, events: W, popularity: W, culturalRelevance: W, youngAdult: W, recurring: W }).partial().optional(),
  showModerateByDefault: z.boolean().optional(),
  staleAfterHours: z.number().min(1).max(24 * 90).optional(),
  enabledRegions: z.array(z.enum(["dc", "nj", "ny"])).min(1).optional(),
  sourceOverrides: z.record(z.object({ enabled: z.boolean().optional(), refreshMinutes: z.number().min(15).optional() })).optional(),
});

export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const db = await loadDb();
  return NextResponse.json({ settings: db.settings, sources: db.sources, storage: store().kind });
}

export async function PUT(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const db = await loadDb();
  const b = parsed.data;
  const next = {
    ...db.settings,
    ...b,
    weights: { ...db.settings.weights, ...b.weights },
    sourceOverrides: { ...db.settings.sourceOverrides, ...b.sourceOverrides },
  };
  await store().saveSettings(next);
  bus.emit("update", { type: "settings" });
  return NextResponse.json({ settings: next });
}
