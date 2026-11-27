"use client";
import { useState } from "react";

// Small, dependency-free charts. Single-series bars use one hue; the trend
// line uses fixed categorical slots 1–3 with a legend and direct end labels.

export function HBars({ data, unit = "", color = "var(--series-1)" }: { data: { label: string; value: number; note?: string }[]; unit?: string; color?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-1.5">
      {data.map((d, i) => (
        <div key={d.label} className="grid grid-cols-[140px_1fr_48px] items-center gap-2 text-[12px]" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
          <span className="truncate text-[var(--text-2)]" title={d.label}>{d.label}</span>
          <div className="h-4 relative">
            <div className="h-full rounded-r-[4px]" style={{ width: `${(d.value / max) * 100}%`, background: color, opacity: hover === null || hover === i ? 1 : 0.45 }} />
            {hover === i && d.note && <div className="absolute left-0 -top-7 z-10 panel px-2 py-1 text-[11px] whitespace-nowrap">{d.note}</div>}
          </div>
          <span className="num text-right">{d.value}{unit}</span>
        </div>
      ))}
    </div>
  );
}

const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)"];

export function TrendLines({ series }: { series: { name: string; points: { at: string; v: number }[] }[] }) {
  const [hx, setHx] = useState<number | null>(null);
  const W = 640, H = 220, P = { l: 36, r: 120, t: 12, b: 24 };
  const times = [...new Set(series.flatMap((s) => s.points.map((p) => p.at)))].sort();
  if (times.length < 2) return <p className="text-[12px] text-[var(--text-3)]">Trend history needs at least two ingestion runs. Each run stores a snapshot per area (activity_history), so this chart fills in as the scheduler runs.</p>;
  const x = (t: string) => P.l + (times.indexOf(t) / (times.length - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - v / 100) * (H - P.t - P.b);
  return (
    <div>
      <div className="flex gap-3 text-[11px] mb-1">{series.map((s, i) => <span key={s.name} className="flex items-center gap-1"><span className="h-0.5 w-4" style={{ background: SERIES[i] }} />{s.name}</span>)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseLeave={() => setHx(null)}
        onMouseMove={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; const i = Math.round(((px - P.l) / (W - P.l - P.r)) * (times.length - 1)); setHx(Math.max(0, Math.min(times.length - 1, i))); }}>
        {[0, 25, 50, 75, 100].map((g) => <g key={g}><line x1={P.l} x2={W - P.r} y1={y(g)} y2={y(g)} stroke="#1c2742" /><text x={P.l - 6} y={y(g) + 3} fontSize="10" fill="#66728c" textAnchor="end">{g}</text></g>)}
        {series.map((s, i) => (
          <g key={s.name}>
            <polyline fill="none" stroke={SERIES[i]} strokeWidth="2" points={s.points.map((p) => `${x(p.at)},${y(p.v)}`).join(" ")} />
            {s.points.length > 0 && <text x={x(s.points[s.points.length - 1].at) + 6} y={y(s.points[s.points.length - 1].v) + 3} fontSize="10" fill="#9aa6c0">{s.name}</text>}
          </g>
        ))}
        {hx != null && (
          <g>
            <line x1={x(times[hx])} x2={x(times[hx])} y1={P.t} y2={H - P.b} stroke="#66728c" strokeDasharray="3 3" />
            {series.map((s, i) => { const p = s.points.find((q) => q.at === times[hx]); return p ? <circle key={i} cx={x(p.at)} cy={y(p.v)} r="4" fill={SERIES[i]} stroke="#0b0f1a" strokeWidth="2" /> : null; })}
          </g>
        )}
        <text x={P.l} y={H - 6} fontSize="10" fill="#66728c">{new Date(times[0]).toLocaleDateString()}</text>
        <text x={W - P.r} y={H - 6} fontSize="10" fill="#66728c" textAnchor="end">{new Date(times[times.length - 1]).toLocaleDateString()}</text>
      </svg>
      {hx != null && <div className="text-[11px] text-[var(--text-2)]">{new Date(times[hx]).toLocaleString()}: {series.map((s) => `${s.name} ${s.points.find((p) => p.at === times[hx])?.v ?? "—"}`).join(" · ")}</div>}
    </div>
  );
}
