import type { DataStatus } from "@/lib/types";

const META: Record<DataStatus, { label: string; cls: string; dot: string; title: string }> = {
  verified_live: { label: "Live", cls: "border-emerald-500/50 text-emerald-300", dot: "bg-emerald-400 animate-pulse", title: "Supplied by the provider as a current reading" },
  recent: { label: "Recent", cls: "border-sky-500/40 text-sky-300", dot: "bg-sky-400", title: "Fetched from a source within the refresh window" },
  historical: { label: "Historical", cls: "border-amber-500/40 text-amber-300", dot: "bg-amber-400", title: "Based on historical or recurring information" },
  estimated: { label: "Estimate", cls: "border-violet-500/40 text-violet-300", dot: "bg-violet-400", title: "Produced by our model — not an observation" },
  unverified: { label: "Unverified", cls: "border-slate-500/40 text-slate-300", dot: "bg-slate-400", title: "Listed but not yet confirmed by an administrator" },
  unavailable: { label: "No data", cls: "border-slate-700 text-slate-500", dot: "bg-slate-600", title: "No source provides this value" },
};

export function StatusBadge({ status, label }: { status: DataStatus; label?: string }) {
  const m = META[status];
  return (
    <span className={`chip ${m.cls}`} title={m.title}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {label || m.label}
    </span>
  );
}

export function StatusLegend() {
  return (
    <div className="flex flex-wrap gap-1.5">
      {(Object.keys(META) as DataStatus[]).map((s) => <StatusBadge key={s} status={s} />)}
    </div>
  );
}
