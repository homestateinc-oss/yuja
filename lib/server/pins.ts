import type { KEvent } from "../types";
import type { EventPin } from "@/components/MapView";
export function eventPins(events: KEvent[]): EventPin[] {
  return events.filter((e) => e.lat != null && e.lng != null && (!e.start || new Date(e.start).getTime() > Date.now() - 864e5))
    .map((e) => ({ id: e.id, name: e.name, lat: e.lat!, lng: e.lng!, start: e.start, url: e.url, venueName: e.venueName, source: e.provenance[0]?.source || "" }));
}
