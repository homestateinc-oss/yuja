import Link from "next/link";
import { Heatmap } from "@/components/Heatmap";
import { Recommender } from "@/components/Recommender";
import { VenueDirectory, type DirRow } from "@/components/VenueDirectory";
import { LevelPill } from "@/components/ScoreBreakdown";
import { StatusBadge, StatusLegend } from "@/components/StatusBadge";
import { Bar, Card, MoreLink, PageHeader, Stat } from "@/components/ui";
import { ORG_CATEGORIES, VENUE_CATEGORIES } from "@/lib/categories";
import { aggregatePattern, bestSlots, nowSlotET } from "@/lib/patterns";
import { getAreas, getData } from "@/lib/queries";
import { PRESET_QUERIES } from "@/lib/recommend";
import { AREAS, REGIONS } from "@/lib/regions";
import { DAYS, TIME_SLOTS } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Overview() {
  const { db, scored } = await getData();
  const areas = await getAreas();
  const now = nowSlotET();
  const upcoming = db.events.filter((e) => e.start && new Date(e.start).getTime() > Date.now()).sort((a, b) => a.start!.localeCompare(b.start!));
  const recurring = db.events.filter((e) => !e.start);
  const nowTop = now
    ? [...scored].map((v) => ({ v, x: v.pattern.matrix[now.day][now.slot] * 0.6 + (v.score.score / 100) * 0.4 })).filter((x) => x.v.pattern.matrix[now.day][now.slot] > 0.4).sort((a, b) => b.x - a.x).slice(0, 6)
    : [];
  const overall = aggregatePattern(scored.map((v) => v.pattern));
  const districts = [...areas].sort((a, b) => b.counts.venues - a.counts.venues).slice(0, 6);
  const newest = [...scored].sort((a, b) => b.firstSeen.localeCompare(a.firstSeen) || b.score.score - a.score.score).slice(0, 6);
  const recent = [...scored].sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated)).slice(0, 6);
  const activeSources = db.sources.filter((s) => s.lastSuccessAt).length;
  const areaName = new Map(AREAS.map((a) => [a.id, a.name]));
  const regionName = new Map(REGIONS.map((r) => [r.id, r.name]));
  const directory: DirRow[] = scored
    .filter((v) => !v.hidden && !v.mergedInto)
    .sort((a, b) => b.score.score - a.score.score)
    .map((v) => ({
      id: v.id, name: v.name, nameLocal: v.nameLocal, category: v.category, region: v.region,
      areaId: v.areaId, areaName: (v.areaId && areaName.get(v.areaId)) || `Elsewhere in ${regionName.get(v.region) || v.region}`,
      address: v.address, lat: v.lat, lng: v.lng,
      rating: v.popularity?.rating, reviews: v.popularity?.reviewCount, score: v.score.score,
      unverified: !v.verified && v.koreanRelevance < 0.75,
    }));

  return (
    <div className="space-y-5">
      <PageHeader title="Overview" subtitle="Where Korean-American cultural, social, professional and community activity is happening across the D.C. metro, New Jersey and New York — and when it is most active. Every value carries its source and a data-status label.">
        <StatusLegend />
      </PageHeader>

      {db.venues.length === 0 && (
        <div className="panel p-4 border-amber-500/40 text-amber-200 text-sm">No data yet. Run <code className="font-mono">npm run ingest</code> to load venues from OpenStreetMap and the curated organization directory.</div>
      )}

      <VenueDirectory rows={directory} regions={REGIONS.map((r) => ({ id: r.id, name: r.name }))} />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Mapped venues" value={scored.length} note={`${scored.filter((v) => v.verified).length} admin-verified`} />
        <Stat label="Organizations" value={db.organizations.length} note={`${db.organizations.filter((o) => o.verified).length} verified`} />
        <Stat label="Upcoming events" value={upcoming.length} note={`+${recurring.length} recurring (date TBA)`} />
        <Stat label="Areas tracked" value={areas.length} note={`${REGIONS.length} regions`} />
        <Stat label="Sources reporting" value={`${activeSources}/${db.sources.length}`} note="see Settings → Data sources" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card title="Highest-activity areas" action={<MoreLink href="/rankings" />} className="lg:col-span-1">
          <ol className="space-y-2.5">
            {areas.slice(0, 7).map((a, i) => (
              <li key={a.areaId}>
                <div className="flex items-center justify-between text-[13px]">
                  <span><span className="num text-[var(--text-3)] mr-2">{i + 1}</span>{a.name}</span>
                  <span className="num">{a.score}</span>
                </div>
                <Bar value={a.score} />
              </li>
            ))}
          </ol>
          <p className="text-[11px] text-[var(--text-3)] mt-3">Area Opportunity Score — see Area Rankings for the 8 components and their data status.</p>
        </Card>

        <Card title={now ? `Right now · ${DAYS[now.day]} ${TIME_SLOTS[now.slot].label} (ET)` : "Right now"} action={<StatusBadge status="estimated" />}>
          {!now && <p className="text-[13px] text-[var(--text-3)]">1–6 AM is outside the modeled hours.</p>}
          <ul className="space-y-2">
            {nowTop.map(({ v }) => (
              <li key={v.id} className="flex items-center justify-between gap-2 text-[13px]">
                <span className="truncate">{VENUE_CATEGORIES[v.category].icon} {v.name}<span className="block text-[11px] text-[var(--text-3)] truncate">{v.address}</span></span>
                <LevelPill level={v.score.level} score={v.score.score} />
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-[var(--text-3)] mt-3">
            Current public activity indicators: <b>no connected provider supplies live readings</b>{db.sources.some((s) => s.liveCapable && s.configured) ? "" : " (connect a licensed foot-traffic feed in Settings)"}. This list is a model estimate from category, published hours and listed events.
          </p>
        </Card>

        <Card title="Recommended destinations">
          <Recommender presets={PRESET_QUERIES.slice(0, 3)} limit={3} />
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card title="Weekly activity heatmap · all regions" action={<StatusBadge status="estimated" />}>
          <Heatmap matrix={overall} caption="Relative, aggregated over all mapped venues" />
          <div className="mt-3 text-[12px]">
            <div className="label mb-1">Best estimated visiting times</div>
            {REGIONS.map((r) => {
              const best = bestSlots(aggregatePattern(scored.filter((v) => v.region === r.id).map((v) => v.pattern)), 2);
              return <div key={r.id} className="flex justify-between"><span className="text-[var(--text-2)]">{r.short}</span><span>{best.map((b) => `${DAYS[b.day]} ${TIME_SLOTS[b.slot].label.toLowerCase()}`).join(" · ")}</span></div>;
            })}
          </div>
        </Card>

        <Card title="Top Korean cultural districts" action={<MoreLink href="/rankings" />}>
          <table className="data">
            <thead><tr><th>Area</th><th className="text-right">Venues</th><th className="text-right">Social</th><th className="text-right">Orgs</th></tr></thead>
            <tbody>{districts.map((a) => <tr key={a.areaId}><td>{a.name}</td><td className="text-right num">{a.counts.venues}</td><td className="text-right num">{a.counts.social}</td><td className="text-right num">{a.counts.organizations}</td></tr>)}</tbody>
          </table>
        </Card>

        <Card title="Upcoming events" action={<MoreLink href="/events" />}>
          {upcoming.length === 0 && <p className="text-[12px] text-[var(--text-3)] mb-2">No dated events from connected sources yet. Configure Ticketmaster, Eventbrite organizer feeds or organization iCal calendars.</p>}
          <ul className="space-y-2">
            {[...upcoming.slice(0, 5), ...recurring.slice(0, Math.max(0, 5 - upcoming.length))].map((e) => (
              <li key={e.id} className="panel-2 p-2 text-[13px]">
                <div className="flex justify-between gap-2"><span className="font-medium">{e.name}</span><StatusBadge status={e.provenance[0].status} /></div>
                <div className="text-[11px] text-[var(--text-3)]">{e.start ? new Date(e.start).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : e.recurrenceNote} · {e.venueName}</div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card title="New business discoveries" action={<MoreLink href="/businesses?sort=updated" />}>
          <ul className="space-y-1.5 text-[13px]">
            {newest.map((v) => <li key={v.id} className="flex justify-between gap-2"><span className="truncate">{VENUE_CATEGORIES[v.category].icon} {v.name}</span><span className="text-[11px] text-[var(--text-3)] shrink-0">first seen {new Date(v.firstSeen).toLocaleDateString()}</span></li>)}
          </ul>
        </Card>
        <Card title="Organization directory" action={<MoreLink href="/organizations" />}>
          <ul className="space-y-1.5 text-[13px]">
            {db.organizations.slice(0, 6).map((o) => <li key={o.id} className="flex justify-between gap-2"><a href={o.website} target="_blank" rel="noreferrer" className="truncate hover:underline">{o.name}</a><span className="text-[11px] text-[var(--text-3)] shrink-0">{ORG_CATEGORIES[o.category]}</span></li>)}
          </ul>
        </Card>
        <Card title="Recently updated information">
          <ul className="space-y-1.5 text-[13px]">
            {recent.map((v) => <li key={v.id} className="flex justify-between gap-2"><span className="truncate">{v.name}</span><span className="text-[11px] text-[var(--text-3)] shrink-0">{v.provenance[v.provenance.length - 1].source.split(" (")[0]} · {new Date(v.lastUpdated).toLocaleDateString()}</span></li>)}
          </ul>
          <Link href="/map" className="btn btn-primary mt-4 w-full justify-center">Open the live map →</Link>
        </Card>
      </div>
    </div>
  );
}
