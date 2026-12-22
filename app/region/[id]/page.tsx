import Link from "next/link";
import { notFound } from "next/navigation";
import { Heatmap } from "@/components/Heatmap";
import { MapView } from "@/components/MapView";
import { Recommender } from "@/components/Recommender";
import { VenueDirectory } from "@/components/VenueDirectory";
import { BusiestNow } from "@/components/BusiestNow";
import { busyRows, directoryRows } from "@/lib/server/directory";
import { LevelPill } from "@/components/ScoreBreakdown";
import { StatusBadge } from "@/components/StatusBadge";
import { Bar, Card, MoreLink, PageHeader, Stat } from "@/components/ui";
import { VENUE_CATEGORIES } from "@/lib/categories";
import { aggregatePattern, bestSlots, nowSlotET } from "@/lib/patterns";
import { getAreas, getData } from "@/lib/queries";
import { REGIONS, regionById } from "@/lib/regions";
import { eventPins } from "@/lib/server/pins";
import { DAYS, TIME_SLOTS } from "@/lib/types";
import { toLite } from "@/lib/view";

export const dynamic = "force-dynamic";

const PRESETS: Record<string, string[]> = {
  dc: ["Best places to visit Friday evening in Northern Virginia", "Best Korean cafes and social venues in the DC metropolitan area", "Korean restaurants in Maryland Saturday lunch"],
  nj: ["Highest-activity Korean cultural areas in New Jersey this weekend", "Korean cafes in New Jersey Sunday afternoon", "Karaoke in New Jersey Friday night"],
  ny: ["Upcoming Korean-American networking events in New York", "Karaoke and late-night spots in New York Saturday night", "Korean cafes in New York weekday afternoon"],
};

export default async function RegionPage({ params }: { params: { id: string } }) {
  const region = regionById(params.id);
  if (!region) notFound();
  const { db, scored } = await getData();
  const venues = scored.filter((v) => v.region === region.id);
  const areas = (await getAreas()).filter((a) => a.region === region.id);
  const events = db.events.filter((e) => e.region === region.id);
  const pattern = aggregatePattern(venues.map((v) => v.pattern));
  const top = [...venues].sort((a, b) => b.score.score - a.score.score).slice(0, 10);
  const orgs = db.organizations.filter((o) => o.region === region.id);
  return (
    <div className="space-y-5">
      <PageHeader title={region.name} subtitle={region.description}>
        <div className="flex gap-2">{REGIONS.map((r) => <Link key={r.id} href={`/region/${r.id}`} className={`chip ${r.id === region.id ? "chip-on" : ""}`}>{r.short}</Link>)}</div>
      </PageHeader>
      <BusiestNow rows={busyRows(venues)} now={nowSlotET()} limit={10} />
      <VenueDirectory rows={directoryRows(venues)} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Venues" value={venues.length} />
        <Stat label="Areas" value={areas.length} />
        <Stat label="Organizations" value={orgs.length} />
        <Stat label="Events listed" value={events.length} note={`${events.filter((e) => e.start).length} dated`} />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <Card title="Area ranking" action={<MoreLink href="/rankings" />}>
          <ol className="space-y-2.5">
            {areas.map((a, i) => (
              <li key={a.areaId}>
                <div className="flex justify-between text-[13px]"><span><span className="num text-[var(--text-3)] mr-2">{i + 1}</span>{a.name}</span><span className="num">{a.score}</span></div>
                <Bar value={a.score} />
                <div className="text-[11px] text-[var(--text-3)] mt-0.5">{a.counts.venues} venues · best {a.best.slice(0, 2).map((b) => `${DAYS[b.day]} ${TIME_SLOTS[b.slot].label.toLowerCase()}`).join(", ")}</div>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Weekly activity" action={<StatusBadge status="estimated" />}>
          <Heatmap matrix={pattern} caption="Aggregate of all venues in this region" />
          <div className="text-[12px] mt-2"><span className="text-[var(--text-3)]">Best estimated times: </span>{bestSlots(pattern, 3).map((b) => `${DAYS[b.day]} ${TIME_SLOTS[b.slot].label.toLowerCase()}`).join(" · ")}</div>
        </Card>
        <Card title="Recommendations">
          <Recommender presets={PRESETS[region.id]} limit={4} />
        </Card>
      </div>
      <Card title="Highest-scoring venues">
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>Venue</th><th>Category</th><th>Area</th><th>Score</th><th>Coverage</th></tr></thead>
            <tbody>{top.map((v) => (
              <tr key={v.id}><td>{v.name}<div className="text-[11px] text-[var(--text-3)]">{v.address}</div></td><td>{VENUE_CATEGORIES[v.category].label}</td><td>{areas.find((a) => a.areaId === v.areaId)?.name || "—"}</td><td><LevelPill level={v.score.level} score={v.score.score} /></td><td className="num">{Math.round(v.score.coverage * 100)}%</td></tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
      <Card title="Map">
        <MapView venues={venues.map(toLite)} events={eventPins(events)} regions={REGIONS} initialRegion={region.id} height="520px" showModerateDefault={db.settings.showModerateByDefault} />
      </Card>
    </div>
  );
}
