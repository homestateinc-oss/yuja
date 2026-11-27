import type { ScoreBreakdown as SB } from "@/lib/types";
import { LEVELS } from "@/lib/scoring";
import { StatusBadge } from "./StatusBadge";

export function LevelPill({ level, score }: { level: SB["level"]; score?: number }) {
  const m = LEVELS.find((l) => l.id === level)!;
  return (
    <span className="chip" style={{ borderColor: m.color + "88", color: "#e6ebf5" }}>
      <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />
      {score != null && <b className="num">{score}</b>} {m.label}
    </span>
  );
}

export function ScoreBreakdown({ s }: { s: SB }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <LevelPill level={s.level} score={s.score} />
        <span className="chip" title="Share of the scoring weight backed by data. Missing components lower the score.">
          {Math.round(s.coverage * 100)}% data coverage · {s.confidence} confidence
        </span>
      </div>
      {s.components.map((c) => (
        <div key={c.key} className="text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--text-2)]">{c.label} <span className="text-[var(--text-3)] num">({c.weight})</span></span>
            <span className="flex items-center gap-2">
              <span className="num">{c.value == null ? "—" : Math.round(c.value * 100)}</span>
              <StatusBadge status={c.status} />
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-[#121a30] overflow-hidden">
            {c.value != null && <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-500" style={{ width: `${c.value * 100}%` }} />}
          </div>
          <div className="text-[11px] text-[var(--text-3)] mt-0.5">{c.note}</div>
        </div>
      ))}
    </div>
  );
}
