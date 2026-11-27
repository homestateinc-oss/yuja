import { HBars, TrendLines } from "@/components/Charts";
import { Card, PageHeader, Stat } from "@/components/ui";
import { VENUE_CATEGORIES } from "@/lib/categories";
import { getAreas, getData } from "@/lib/queries";
import { REGIONS } from "@/lib/regions";
import { LEVELS } from "@/lib/scoring";

export const dynamic = "force-dynamic";
export default async function Analytics() {
  const { db, scored } = await getData();
  const areas = await getAreas();
  const byCat = Object.entries(scored.reduce<Record<string, number>>((m, v) => ((m[v.category] = (m[v.category] || 0) + 1), m), {}))
    .sort((a, b) => b[1] - a[1]).map(([c, n]) => ({ label: VENUE_CATEGORIES[c as keyof typeof VENUE_CATEGORIES].label, value: n }));
  const byRegion = REGIONS.map((r) => ({ label: r.name, value: scored.filter((v) => v.region === r.id).length }));
  const byLevel = LEVELS.map((l) => ({ label: `${l.label} (${l.min}+)`, value: scored.filter((v) => v.score.level === l.id).length }));
  const comps = scored[0]?.score.components.map((c) => c.key) || [];
  const coverage = comps.map((k) => {
    const withData = scored.filter((v) => v.score.components.find((c) => c.key === k)!.value != null);
    const measured = withData.filter((v) => !["estimated", "unavailable"].includes(v.score.components.find((c) => c.key === k)!.status));
    return { label: scored[0].score.components.find((c) => c.key === k)!.label, value: Math.round((measured.length / Math.max(1, scored.length)) * 100), note: `${withData.length - measured.length} estimated, ${scored.length - withData.length} no data` };
  });
  const bySource = Object.entries(scored.reduce<Record<string, number>>((m, v) => { v.provenance.forEach((p) => (m[p.source] = (m[p.source] || 0) + 1)); return m; }, {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 8).map(([s, n]) => ({ label: s, value: n }));
  const top3 = areas.slice(0, 3);
  const trend = top3.map((a) => ({ name: a.name.split(",")[0], points: db.history.filter((h) => h.areaId === a.areaId).map((h) => ({ at: h.at, v: Math.round(h.areaScore) })) }));
  const avgCoverage = Math.round((scored.reduce((s, v) => s + v.score.coverage, 0) / Math.max(1, scored.length)) * 100);

  return (
    <div className="space-y-4">
      <PageHeader title="Analytics" subtitle="Database composition, score distribution, data coverage and historical trends." />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Venues" value={scored.length} />
        <Stat label="Avg. data coverage" value={`${avgCoverage}%`} note="share of score weight backed by data" />
        <Stat label="Duplicates merged by admin" value={db.venues.filter((v) => v.mergedInto).length} note="auto-merges fold into the kept record" />
        <Stat label="History snapshots" value={db.history.length} />
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Venues by category"><HBars data={byCat} /></Card>
        <Card title="Venues by region"><HBars data={byRegion} /></Card>
        <Card title="Social Activity Score distribution"><HBars data={byLevel} /></Card>
        <Card title="Measured (non-estimated) data per score component, % of venues"><HBars data={coverage} unit="%" /></Card>
        <Card title="Area Opportunity Score over time · top 3 areas"><TrendLines series={trend} /></Card>
        <Card title="Records by source"><HBars data={bySource} /></Card>
      </div>
    </div>
  );
}
