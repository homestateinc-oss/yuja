"use client";
import { useEffect, useState } from "react";
import type { DataStatus } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

interface Res {
  interpretation: string;
  items: { kind: string; id: string; name: string; subtitle: string; score: number | null; reasons: { text: string; status: DataStatus }[]; url?: string }[];
  notes: string[];
}

export function Recommender({ presets, initial, limit = 6 }: { presets: string[]; initial?: string; limit?: number }) {
  const [q, setQ] = useState(initial || presets[0]);
  const [res, setRes] = useState<Res | null>(null);
  const [loading, setLoading] = useState(false);
  const run = async (text: string) => {
    setQ(text); setLoading(true);
    try { setRes(await (await fetch(`/api/recommendations?q=${encodeURIComponent(text)}&limit=${limit}`)).json()); } finally { setLoading(false); }
  };
  useEffect(() => { run(initial || presets[0]); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  return (
    <div className="space-y-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(q); }}>
        <input className="input flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Best Korean cafes Saturday afternoon in Fort Lee" />
        <button className="btn btn-primary" type="submit">{loading ? "…" : "Recommend"}</button>
      </form>
      <div className="flex flex-wrap gap-1.5">{presets.map((p) => <button key={p} className="chip !whitespace-normal text-left max-w-full !flex-shrink hover:border-blue-500/50" onClick={() => run(p)}>{p}</button>)}</div>
      {res && (
        <div>
          <div className="text-[12px] text-[var(--text-3)] mb-2">Interpreted as: <span className="text-[var(--text-2)]">{res.interpretation}</span></div>
          {res.items.length === 0 && <div className="text-[13px] text-[var(--text-3)]">No matches with the current data.</div>}
          <ol className="space-y-2">
            {res.items.map((it, i) => (
              <li key={it.id} className="panel-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium text-[14px]"><span className="text-[var(--text-3)] num mr-2">{i + 1}</span>{it.url ? <a href={it.url} target="_blank" rel="noreferrer" className="hover:underline">{it.name}</a> : it.name}</div>
                    <div className="text-[12px] text-[var(--text-3)]">{it.subtitle}</div>
                  </div>
                  {it.score != null && <span className="num text-[13px] text-blue-200">{it.score}</span>}
                </div>
                <ul className="mt-2 space-y-1">
                  {it.reasons.map((r, j) => <li key={j} className="flex items-start gap-2 text-[12px]"><StatusBadge status={r.status} /><span className="text-[var(--text-2)]">{r.text}</span></li>)}
                </ul>
              </li>
            ))}
          </ol>
          {res.notes.map((n) => <p key={n} className="mt-2 text-[11px] text-[var(--text-3)]">{n}</p>)}
        </div>
      )}
    </div>
  );
}
