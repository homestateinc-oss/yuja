"use client";
import { useState } from "react";
import { DAYS, TIME_SLOTS } from "@/lib/types";

// Weekly heatmap (7 days × 5 slots). One-hue sequential ramp (blue): near-zero
// recedes into the surface, higher = lighter. Hover a cell for the value.
const RAMP = ["#0f1526", "#0f4a96", "#1757ac", "#1b64be", "#2370cd", "#257de0", "#338ced", "#519ced", "#6aabf1", "#84b9f3", "#b6d5f8"];
export function rampColor(v: number) { return RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.round(v * (RAMP.length - 1))))]; }
const word = (v: number) => (v >= 0.9 ? "Very high" : v >= 0.75 ? "High" : v >= 0.55 ? "Active" : v >= 0.35 ? "Moderate" : v > 0.05 ? "Low" : "Minimal / closed");

export function Heatmap({ matrix, compact = false, caption }: { matrix: number[][]; compact?: boolean; caption?: string }) {
  const [hover, setHover] = useState<{ d: number; s: number } | null>(null);
  const cell = compact ? "h-5" : "h-8";
  return (
    <div>
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: `${compact ? 34 : 44}px repeat(5, minmax(0,1fr))` }}>
        <div />
        {TIME_SLOTS.map((t) => (
          <div key={t.id} className="text-[10px] text-[var(--text-3)] text-center truncate" title={t.hours}>{compact ? t.label.slice(0, 3) : t.label}</div>
        ))}
        {matrix.map((row, d) => (
          <div key={d} className="contents">
            <div className="text-[11px] text-[var(--text-2)] flex items-center">{DAYS[d]}</div>
            {row.map((v, s) => (
              <div key={s} onMouseEnter={() => setHover({ d, s })} onMouseLeave={() => setHover(null)}
                className={`${cell} rounded-[4px] cursor-default ${hover?.d === d && hover?.s === s ? "ring-2 ring-white/70" : ""}`}
                style={{ background: rampColor(v) }} aria-label={`${DAYS[d]} ${TIME_SLOTS[s].label}: ${word(v)}`} />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--text-3)] min-h-[16px]">
        <span>{hover ? <span className="text-[var(--text)]">{DAYS[hover.d]} {TIME_SLOTS[hover.s].label} ({TIME_SLOTS[hover.s].hours}): <b>{word(matrix[hover.d][hover.s])}</b> · {Math.round(matrix[hover.d][hover.s] * 100)}/100</span> : caption}</span>
        <span className="flex items-center gap-1 shrink-0">Low<span className="inline-flex">{[0.1, 0.3, 0.5, 0.7, 0.9].map((x) => <span key={x} className="h-2 w-3" style={{ background: rampColor(x) }} />)}</span>High</span>
      </div>
    </div>
  );
}

export function HeatmapTable({ matrix }: { matrix: number[][] }) {
  return (
    <table className="data num">
      <thead><tr><th>Day</th>{TIME_SLOTS.map((t) => <th key={t.id}>{t.label}</th>)}</tr></thead>
      <tbody>{matrix.map((r, d) => <tr key={d}><td>{DAYS[d]}</td>{r.map((v, s) => <td key={s}>{word(v)}</td>)}</tr>)}</tbody>
    </table>
  );
}
