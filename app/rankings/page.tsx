import { Heatmap } from "@/components/Heatmap";
import { LevelPill } from "@/components/ScoreBreakdown";
import { StatusBadge } from "@/components/StatusBadge";
import { Bar, PageHeader } from "@/components/ui";
import { getAreas } from "@/lib/queries";
import { REGIONS } from "@/lib/regions";
import type { DataStatus } from "@/lib/types";
import { DAYS, TIME_SLOTS } from "@/lib/types";

export const dynamic = "force-dynamic";
export default async function Rankings({ searchParams }: { searchParams: { region?: string } }) {
  const areas = (await getAreas()).filter((a) => !searchParams.region || a.region === searchParams.region);
  return (
    <div className="space-y-4">
      <PageHeader title="Area Rankings" subtitle="Area Opportunity Score: eight components, each normalized against the highest-scoring area, averaged over the components that have data, then discounted for missing data (score × (0.5 + 0.5 × coverage)).">
        <form className="flex gap-2"><select name="region" defaultValue={searchParams.region || ""} className="select"><option value="">All regions</option>{REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select><button className="btn">Apply</button></form>
      </PageHeader>
      <div className="space-y-3">
        {areas.map((a, i) => (
          <details key={a.areaId} className="panel group" open={i < 2}>
            <summary className="cursor-pointer list-none p-4 grid grid-cols-[32px_1fr_auto] md:grid-cols-[32px_1.4fr_1fr_auto_auto] gap-3 items-center">
              <span className="num text-[var(--text-3)] text-lg">{i + 1}</span>
              <span><span className="font-semibold">{a.name}</span><span className="block text-[11px] text-[var(--text-3)]">{REGIONS.find((r) => r.id === a.region)?.short} · {a.counts.venues} venues · {a.counts.organizations} orgs · {a.counts.events} upcoming events</span></span>
              <span className="hidden md:block"><Bar value={a.score} /></span>
              <LevelPill level={a.level} score={a.score} />
              <span className="hidden md:inline chip">{Math.round(a.coverage * 100)}% coverage</span>
            </summary>
            <div className="px-4 pb-4 grid lg:grid-cols-[1.4fr_1fr] gap-4">
              <table className="data">
                <thead><tr><th>Component</th><th className="text-right">Raw</th><th className="text-right">Normalized</th><th>Status</th><th>Basis</th></tr></thead>
                <tbody>{a.metrics.map((m) => (
                  <tr key={m.key}><td>{m.label}</td><td className="text-right num">{m.raw == null ? "—" : m.key === "relevance" && m.raw < 1 ? `${(m.raw * 100).toFixed(1)}%` : m.raw}</td><td className="text-right num">{m.normalized == null ? "—" : Math.round(m.normalized * 100)}</td><td><StatusBadge status={m.status as DataStatus} /></td><td className="text-[11px] text-[var(--text-3)]">{m.note}</td></tr>
                ))}</tbody>
              </table>
              <div>
                <div className="label mb-2">Weekly pattern (estimate)</div>
                <Heatmap matrix={a.pattern} compact caption={`Best: ${a.best.map((b) => `${DAYS[b.day]} ${TIME_SLOTS[b.slot].label.toLowerCase()}`).join(", ")}`} />
                <div className="label mt-3 mb-1">Top venues</div>
                <ul className="text-[12px] space-y-0.5">{a.topVenues.map((v) => <li key={v.id} className="flex justify-between"><span className="truncate">{v.name}</span><span className="num">{v.score}</span></li>)}</ul>
              </div>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
