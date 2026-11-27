import { EventsView } from "@/components/EventsView";
import { PageHeader } from "@/components/ui";
import { getData } from "@/lib/queries";
import { REGIONS } from "@/lib/regions";

export const dynamic = "force-dynamic";
export default async function Events() {
  const { db } = await getData();
  const active = db.sources.filter((s) => s.kind === "events" && s.lastSuccessAt).map((s) => s.name);
  return (
    <div>
      <PageHeader title="Events & Activities" subtitle="Festivals, K-pop, performances, networking, language exchanges, workshops, volunteering and holiday celebrations, from Ticketmaster, Eventbrite organizer feeds and organizations' own calendars. Audience details are shown only when the organizer publishes them." />
      <EventsView events={db.events} regions={REGIONS} sourcesActive={active} />
    </div>
  );
}
