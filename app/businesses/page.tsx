import { PageHeader } from "@/components/ui";
import { VenueExplorer } from "@/components/VenueExplorer";
import { getData } from "@/lib/queries";
import { AREAS, REGIONS } from "@/lib/regions";

export const dynamic = "force-dynamic";
export default async function Businesses({ searchParams }: { searchParams: Record<string, string> }) {
  const { scored } = await getData();
  const categoryCounts: Record<string, number> = {};
  for (const v of scored) if (!v.hidden && !v.mergedInto) categoryCounts[v.category] = (categoryCounts[v.category] || 0) + 1;
  return (
    <div>
      <PageHeader title="Korean Businesses & Venues" subtitle="Restaurants, cafes, bakeries, markets, karaoke, studios, churches, cultural centers and campuses. Venue records come from OpenStreetMap (ODbL) and are enriched by Google, Yelp or Foursquare when those keys are configured." />
      <VenueExplorer regions={REGIONS} areas={AREAS} initial={searchParams} categoryCounts={categoryCounts} />
    </div>
  );
}
