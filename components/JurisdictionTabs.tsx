"use client";

import { useMemo } from "react";

// Filter buttons for county / independent city / borough (e.g. Washington, D.C.,
// Arlington County, Fairfax County). Shown when the rows in view are all from one
// region, so the list stays short and meaningful.
export function JurisdictionTabs({
  rows,
  value,
  onChange,
}: {
  rows: { jurisdiction?: string; region: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const r of rows) c.set(r.jurisdiction || "Other / unknown", (c.get(r.jurisdiction || "Other / unknown") || 0) + 1);
    return [...c.entries()].sort((a, b) => (a[0] === "Other / unknown" ? 1 : b[0] === "Other / unknown" ? -1 : b[1] - a[1]));
  }, [rows]);
  const oneRegion = new Set(rows.map((r) => r.region)).size === 1;
  if (!oneRegion || counts.length < 2) return null;
  return (
    <div role="tablist" aria-label="Filter by county or city" className="flex gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible pb-2 mb-1 -mx-1 px-1">
      <button role="tab" aria-selected={value === "all"} onClick={() => onChange("all")} className={`chip !text-[12px] !py-1 !px-2.5 ${value === "all" ? "chip-on" : ""}`}>
        All counties <span className="font-mono opacity-70">{rows.length}</span>
      </button>
      {counts.map(([j, n]) => (
        <button key={j} role="tab" aria-selected={value === j} onClick={() => onChange(value === j ? "all" : j)} className={`chip !text-[12px] !py-1 !px-2.5 ${value === j ? "chip-on" : ""}`}>
          {j} <span className="font-mono opacity-70">{n}</span>
        </button>
      ))}
    </div>
  );
}

export const jurisdictionMatch = (r: { jurisdiction?: string }, value: string) =>
  value === "all" || (r.jurisdiction || "Other / unknown") === value;
