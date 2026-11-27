import { StatusBadge } from "@/components/StatusBadge";
import { PageHeader } from "@/components/ui";
import { ORG_CATEGORIES } from "@/lib/categories";
import { getData } from "@/lib/queries";
import { REGIONS } from "@/lib/regions";
import type { OrgCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Orgs({ searchParams }: { searchParams: { region?: string; category?: string; q?: string } }) {
  const { db } = await getData();
  const t = searchParams.q?.toLowerCase();
  const orgs = db.organizations.filter((o) =>
    (!searchParams.region || o.region === searchParams.region) && (!searchParams.category || o.category === searchParams.category) &&
    (!t || [o.name, o.mission, o.address].some((x) => x?.toLowerCase().includes(t))));
  const upcomingFor = (name: string) => db.events.filter((e) => e.organizer === name && e.start && new Date(e.start).getTime() > Date.now());
  return (
    <div>
      <PageHeader title="Korean-American Community Organizations" subtitle="Cultural, professional, civic, student, volunteer and social-service organizations. Records are seeded from each organization's public website and stay marked Unverified until an administrator confirms them. Target audience appears only where the organization states it.">
        <form className="flex flex-wrap gap-2">
          <input name="q" defaultValue={searchParams.q} className="input" placeholder="Search…" />
          <select name="region" defaultValue={searchParams.region || ""} className="select"><option value="">All regions</option>{REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          <select name="category" defaultValue={searchParams.category || ""} className="select"><option value="">All types</option>{(Object.keys(ORG_CATEGORIES) as OrgCategory[]).map((c) => <option key={c} value={c}>{ORG_CATEGORIES[c]}</option>)}</select>
          <button className="btn">Filter</button>
        </form>
      </PageHeader>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {orgs.map((o) => {
          const up = upcomingFor(o.name);
          return (
            <article key={o.id} className="panel p-4 flex flex-col gap-2 text-[13px]">
              <div className="flex justify-between gap-2">
                <div>
                  <div className="label">{ORG_CATEGORIES[o.category]} · {REGIONS.find((r) => r.id === o.region)?.short}</div>
                  <h2 className="font-semibold text-[15px] mt-1">{o.name}</h2>
                </div>
                <StatusBadge status={o.verified ? "recent" : "unverified"} label={o.verified ? "Verified" : undefined} />
              </div>
              <p className="text-[var(--text-2)]">{o.mission}</p>
              <dl className="grid grid-cols-[96px_1fr] gap-x-2 gap-y-1 text-[12px]">
                <dt className="text-[var(--text-3)]">Address</dt><dd>{o.address || "Not published"}</dd>
                <dt className="text-[var(--text-3)]">Website</dt><dd><a href={o.website} target="_blank" rel="noreferrer" className="text-blue-300 hover:underline break-all">{o.website.replace(/^https?:\/\//, "")}</a></dd>
                <dt className="text-[var(--text-3)]">Contact</dt><dd>{o.contact || "Via website"}</dd>
                {o.targetAudience && <><dt className="text-[var(--text-3)]">Audience</dt><dd>{o.targetAudience}</dd></>}
                {o.membershipInfo && <><dt className="text-[var(--text-3)]">Membership</dt><dd>{o.membershipInfo}</dd></>}
                {o.volunteerInfo && <><dt className="text-[var(--text-3)]">Volunteer</dt><dd>{o.volunteerInfo}</dd></>}
                {o.socialEvents && <><dt className="text-[var(--text-3)]">Events</dt><dd>{o.socialEvents}</dd></>}
                <dt className="text-[var(--text-3)]">Upcoming</dt><dd>{up.length ? up.slice(0, 3).map((e) => <div key={e.id}>{new Date(e.start!).toLocaleDateString()} — {e.name}</div>) : o.calendarIcsUrl ? "None listed in calendar feed" : "No calendar feed connected"}</dd>
                <dt className="text-[var(--text-3)]">Updated</dt><dd>{new Date(o.lastUpdated).toLocaleDateString()}</dd>
              </dl>
              <div className="mt-auto pt-2 flex flex-wrap gap-1.5 text-[11px] text-[var(--text-3)]">
                {o.provenance.map((p, i) => <a key={i} href={p.sourceUrl} target="_blank" rel="noreferrer" className="chip hover:text-white">{p.source}</a>)}
              </div>
            </article>
          );
        })}
      </div>
      {orgs.length === 0 && <p className="text-[var(--text-3)]">No organizations match.</p>}
    </div>
  );
}
