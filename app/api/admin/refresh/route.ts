import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/admin";
import { isRunning, runIngest } from "@/lib/ingest/run";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// POST /api/admin/refresh  { "only": ["ticketmaster"], "force": true }
// Starts ingestion in the background; progress arrives over /api/stream.
const logs: string[] = [];
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  if (isRunning()) return NextResponse.json({ status: "already running", log: logs.slice(-50) }, { status: 409 });
  const body = await req.json().catch(() => ({}));
  logs.length = 0;
  runIngest({ only: body.only, force: body.force ?? true, log: (s) => logs.push(`${new Date().toISOString().slice(11, 19)} ${s}`) }).catch((e) => logs.push(`ERROR ${e.message}`));
  return NextResponse.json({ status: "started" });
}
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  return NextResponse.json({ running: isRunning(), log: logs.slice(-100) });
}
