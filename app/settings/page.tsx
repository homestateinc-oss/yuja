import Link from "next/link";
import { StatusBadge, StatusLegend } from "@/components/StatusBadge";
import { Card, PageHeader } from "@/components/ui";
import { getStatus } from "@/lib/queries";
import { DEFAULT_SETTINGS } from "@/lib/store";
import { LEVELS } from "@/lib/scoring";

export const dynamic = "force-dynamic";
export default async function Settings() {
  const st = await getStatus();
  const w = DEFAULT_SETTINGS.weights;
  return (
    <div className="space-y-4">
      <PageHeader title="Settings" subtitle="Data sources, how the scores work and how to read the labels. Administrators change weights, refresh intervals and verification in the admin dashboard.">
        <Link href="/admin" className="btn btn-primary">Open admin dashboard →</Link>
      </PageHeader>
      <Card title="Data sources">
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>Source</th><th>Kind</th><th>Status</th><th>Last success</th><th>Refresh</th><th>Live-capable</th><th>Notes</th></tr></thead>
            <tbody>{st.sources.map((s) => (
              <tr key={s.id}>
                <td className="font-medium"><a href={s.docsUrl.split(" ")[0]} target="_blank" rel="noreferrer" className="hover:underline">{s.name}</a></td>
                <td>{s.kind}</td>
                <td>{!s.enabled ? <span className="chip">Disabled</span> : !s.configured ? <span className="chip border-slate-600">Needs API key</span> : s.lastError ? <span className="chip border-rose-500/50 text-rose-300" title={s.lastError}>Error</span> : s.stale ? <span className="chip border-amber-500/50 text-amber-300">Stale</span> : s.lastSuccessAt ? <span className="chip border-emerald-500/40 text-emerald-300">OK</span> : <span className="chip">Not run yet</span>}</td>
                <td className="text-[12px]">{s.lastSuccessAt ? new Date(s.lastSuccessAt).toLocaleString() : "—"}</td>
                <td className="num text-[12px]">{s.refreshMinutes >= 1440 ? `${Math.round(s.refreshMinutes / 1440)} d` : `${Math.round(s.refreshMinutes / 60)} h`}</td>
                <td>{s.liveCapable ? "Yes" : "No"}</td>
                <td className="text-[11px] text-[var(--text-3)] max-w-md">{s.notes}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="text-[12px] text-[var(--text-3)] mt-3">API keys are read from server-side environment variables only (see <code>.env.example</code> and <code>docs/API_INTEGRATIONS.md</code>). They are never sent to the browser.</p>
      </Card>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Data-status labels">
          <StatusLegend />
          <ul className="mt-3 text-[12px] text-[var(--text-2)] space-y-1">
            <li><b>Live</b> — only when a provider supplies a current reading and permits its display. None of the default sources do.</li>
            <li><b>Recent</b> — fetched from a source within its refresh window.</li>
            <li><b>Historical</b> — recurring events or historical patterns.</li>
            <li><b>Estimate</b> — produced by this app&apos;s model (weekly patterns, venue-density proxy). Never an observation.</li>
            <li><b>Unverified</b> — not yet confirmed by an administrator.</li>
          </ul>
        </Card>
        <Card title="Social Activity Score">
          <table className="data"><tbody>
            <tr><td>Public foot traffic</td><td className="num text-right">{w.footTraffic}%</td><td className="text-[11px] text-[var(--text-3)]">Licensed feed, else venue-density proxy (estimate)</td></tr>
            <tr><td>Event activity</td><td className="num text-right">{w.events}%</td><td className="text-[11px] text-[var(--text-3)]">Sourced events within 150 m, next 30 days</td></tr>
            <tr><td>Venue popularity</td><td className="num text-right">{w.popularity}%</td><td className="text-[11px] text-[var(--text-3)]">Rating + review volume (Google/Yelp/Foursquare)</td></tr>
            <tr><td>Korean cultural relevance</td><td className="num text-right">{w.culturalRelevance}%</td><td className="text-[11px] text-[var(--text-3)]">Rule-based: Hangul name, cuisine tag, Korean brand, name keywords</td></tr>
            <tr><td>Young-adult programming</td><td className="num text-right">{w.youngAdult}%</td><td className="text-[11px] text-[var(--text-3)]">Organizer-published age ranges, campuses, admin-set from published programming</td></tr>
            <tr><td>Recurring social activities</td><td className="num text-right">{w.recurring}%</td><td className="text-[11px] text-[var(--text-3)]">Recurring events, else category estimate</td></tr>
          </tbody></table>
          <p className="text-[12px] text-[var(--text-2)] mt-3">score = 100 × (weighted mean of components with data) × (0.5 + 0.5 × coverage). Levels: {LEVELS.map((l) => `${l.label} ${l.min}+`).join(" · ")}.</p>
          <p className="text-[12px] text-[var(--text-3)] mt-2">The score describes public activity and cultural relevance of a <b>place</b>. It does not estimate, and must not be read as, the ethnicity, gender or age of the people there.</p>
          <div className="mt-2"><StatusBadge status="estimated" label="Weights are adjustable in Admin" /></div>
        </Card>
      </div>
    </div>
  );
}
