import { bus } from "@/lib/bus";
import { getStatus } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Server-Sent Events: pushes data-status snapshots whenever ingestion updates
// a source, plus a heartbeat every 30 s. Clients refresh their views when
// lastIngestAt changes — no page reload needed. This reflects how fresh OUR
// data is; it doesn't imply providers send continuous live readings.
export async function GET(req: Request) {
  const enc = new TextEncoder();
  let closed = false;
  const stream = new ReadableStream({
    async start(ctrl) {
      const send = async (type: string) => {
        if (closed) return;
        try {
          const status = await getStatus();
          ctrl.enqueue(enc.encode(`event: ${type}\ndata: ${JSON.stringify(status)}\n\n`));
        } catch { /* ignore transient read errors */ }
      };
      const onUpdate = () => void send("update");
      bus.on("update", onUpdate);
      const hb = setInterval(() => void send("heartbeat"), 30_000);
      await send("hello");
      req.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(hb);
        bus.off("update", onUpdate);
        try { ctrl.close(); } catch {}
      });
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
}
