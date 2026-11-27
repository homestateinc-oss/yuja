import { AdminDashboard } from "@/components/AdminDashboard";
import { PageHeader } from "@/components/ui";
import { loadDb } from "@/lib/store";

export const dynamic = "force-dynamic";
export default async function Admin() {
  const db = await loadDb();
  const venues = db.venues.filter((v) => !v.mergedInto).map((v) => ({ id: v.id, name: v.name, address: v.address, category: v.category, verified: v.verified, hidden: v.hidden, provenance: v.provenance.slice(0, 1), region: v.region }));
  return (
    <div>
      <PageHeader title="Administrator" subtitle="API integrations and health, refresh settings, scoring weights, coverage, verification and duplicate management. All changes go through /api/admin/* and require ADMIN_TOKEN in production." />
      <AdminDashboard venues={venues} orgs={db.organizations} />
    </div>
  );
}
