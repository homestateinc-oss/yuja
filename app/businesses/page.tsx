import { PageHeader } from "@/components/ui";
import { VenueExplorer } from "@/components/VenueExplorer";
import { AREAS, REGIONS } from "@/lib/regions";

export const dynamic = "force-dynamic";
export default function Businesses({ searchParams }: { searchParams: Record<string, string> }) {
  return (
    <div>
      <PageHeader title="Korean Businesses & Venues" subtitle="Restaurants, cafes, bakeries, markets, karaoke, studios, churches, cultural centers and campuses. Venue records come from OpenStreetMap (ODbL) and are enriched by Google, Yelp or Foursquare when those keys are configured." />
      <VenueExplorer regions={REGIONS} areas={AREAS} initial={searchParams} />
    </div>
  );
}
