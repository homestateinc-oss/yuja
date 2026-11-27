"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface Status {
  lastIngestAt: string | null;
  storage: string;
  counts: { venues: number; organizations: number; events: number; upcomingEvents: number };
  sources: { id: string; name: string; configured: boolean; enabled: boolean; lastError?: string; stale: boolean; lastSuccessAt?: string }[];
  liveSourcesActive: boolean;
}

function ago(iso?: string | null) {
  if (!iso) return "never";
  const m = (Date.now() - new Date(iso).getTime()) / 60000;
  if (m < 1) return "just now";
  if (m < 60) return `${Math.round(m)} min ago`;
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
}

// Subscribes to /api/stream (SSE). When the server reports a newer ingestion,
// the current route re-renders with fresh data — no full page reload.
export function LiveStatus() {
  const [s, setS] = useState<Status | null>(null);
  const [conn, setConn] = useState<"connecting" | "open" | "down">("connecting");
  const last = useRef<string | null>(null);
  const router = useRouter();
  const [, tick] = useState(0);

  useEffect(() => {
    const es = new EventSource("/api/stream");
    const on = (ev: MessageEvent) => {
      const data = JSON.parse(ev.data) as Status;
      setS(data);
      setConn("open");
      if (last.current && data.lastIngestAt !== last.current) router.refresh();
      last.current = data.lastIngestAt;
    };
    es.addEventListener("hello", on);
    es.addEventListener("update", on);
    es.addEventListener("heartbeat", on);
    es.onerror = () => setConn("down");
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => { es.close(); clearInterval(t); };
  }, [router]);

  const errors = s?.sources.filter((x) => x.lastError) || [];
  const stale = s?.sources.filter((x) => x.stale) || [];
  return (
    <div className="flex flex-wrap items-center gap-2 text-[12px]">
      <span className={`chip ${conn === "open" ? "border-emerald-500/40 text-emerald-300" : conn === "down" ? "border-rose-500/40 text-rose-300" : ""}`}
        title="Connection to the update stream. Updates arrive when a data refresh completes.">
        <span className={`h-1.5 w-1.5 rounded-full ${conn === "open" ? "bg-emerald-400" : conn === "down" ? "bg-rose-400" : "bg-slate-400"}`} />
        {conn === "open" ? "Auto-updating" : conn === "down" ? "Stream offline" : "Connecting"}
      </span>
      <span className="chip" title={s?.lastIngestAt || ""}>Data refreshed {ago(s?.lastIngestAt)}</span>
      {s && !s.liveSourcesActive && (
        <span className="chip border-violet-500/40 text-violet-300" title="No connected provider supplies live readings. Activity levels are estimates or historical patterns.">
          No live feeds · showing estimates
        </span>
      )}
      {errors.length > 0 && <a href="/admin" className="chip border-rose-500/50 text-rose-300" title={errors.map((e) => `${e.name}: ${e.lastError}`).join("\n")}>⚠ {errors.length} source error{errors.length > 1 ? "s" : ""}</a>}
      {stale.length > 0 && <a href="/admin" className="chip border-amber-500/50 text-amber-300" title={stale.map((e) => e.name).join(", ")}>⏱ {stale.length} stale dataset{stale.length > 1 ? "s" : ""}</a>}
    </div>
  );
}
