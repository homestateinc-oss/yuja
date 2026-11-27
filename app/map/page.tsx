import { MapView } from "@/components/MapView";
import { getData } from "@/lib/queries";
import { REGIONS } from "@/lib/regions";
import { eventPins } from "@/lib/server/pins";
import { toLite } from "@/lib/view";

export const dynamic = "force-dynamic";

export default async function MapPage({ searchParams }: { searchParams: { region?: string } }) {
  const { db, scored } = await getData();
  return (
    <div className="-mt-1">
      <MapView venues={scored.map(toLite)} events={eventPins(db.events)} regions={REGIONS} initialRegion={searchParams.region} showModerateDefault={db.settings.showModerateByDefault} />
    </div>
  );
}
