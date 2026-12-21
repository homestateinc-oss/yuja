import { NextResponse } from "next/server";
import { isRunning, runIngest } from "@/lib/ingest/run";
import { jsonReadOnly } from "@/lib/store/json-store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// For Vercel Cron or any external scheduler: GET /api/cron with
// Authorization: Bearer $CRON_SECRET. Runs only the sources that are due.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!process.env.DATABASE_URL && jsonReadOnly()) {
    return NextResponse.json({ status: "skipped", reason: "read-only deployment; set DATABASE_URL to enable refreshes" });
  }
  if (isRunning()) return NextResponse.json({ status: "already running" });
  const log: string[] = [];
  await runIngest({ log: (s) => log.push(s) });
  return NextResponse.json({ status: "ok", log });
}
