import { REGIONS, regionFor } from "../regions";
import type { EventCategory, KEvent, Organization, RegionId } from "../types";
import { nowIso, slug } from "../util";

// Event ingesters. Each returns normalized KEvent records with provenance.
// None of them are called unless their keys/config are present.

export function categorize(text: string): EventCategory {
  const t = text.toLowerCase();
  if (/k-?pop|kpop/.test(t)) return "kpop";
  if (/chuseok|seollal|lunar new year|korean new year|hangul day|liberation day/.test(t)) return "holiday";
  if (/food fest|food festival|night market/.test(t)) return "food_festival";
  if (/festival|parade/.test(t)) return "cultural_festival";
  if (/network|career|professional|mixer for professionals/.test(t)) return "networking";
  if (/language exchange|conversation|tandem|eon-?eo/.test(t)) return "language_exchange";
  if (/mixer|social|meetup|happy hour/.test(t)) return "social_mixer";
  if (/volunteer/.test(t)) return "volunteering";
  if (/cooking|kimchi making|cook/.test(t)) return "cooking_class";
  if (/dance class|dance workshop|choreograph/.test(t)) return "dance_class";
  if (/workshop|class|calligraphy|craft|hanbok/.test(t)) return "workshop";
  if (/concert|orchestra|gugak|performance|recital|tour/.test(t)) return "music_performance";
  if (/university|student|campus/.test(t)) return "university";
  return "community_gathering";
}

/** Only extract age ranges the organizer explicitly published. */
export function publishedAge(text: string): string | undefined {
  const m = text.match(/\b(ages?\s*\d{2}\s*[-–to]+\s*\d{2}|\d{2}\s*\+|21\+|18\+|(?:20s|30s)(?:\s*(?:and|&|–|-)\s*(?:20s|30s))?|young professionals?)\b/i);
  return m ? m[0] : undefined;
}

// ---------------- Ticketmaster Discovery API ----------------
export async function ingestTicketmaster(apiKey: string): Promise<KEvent[]> {
  const out: KEvent[] = [];
  const retrievedAt = nowIso();
  const radius: Record<RegionId, number> = { dc: 40, nj: 35, ny: 20 };
  for (const r of REGIONS) {
    for (const keyword of ["Korean", "K-pop", "Korea"]) {
      const p = new URLSearchParams({
        apikey: apiKey, keyword, latlong: `${r.center[1]},${r.center[0]}`, radius: String(radius[r.id]), unit: "miles",
        size: "100", sort: "date,asc", startDateTime: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
      });
      const res = await fetch(`https://app.ticketmaster.com/discovery/v2/events.json?${p}`);
      if (!res.ok) throw new Error(`Ticketmaster ${res.status}`);
      const j = await res.json();
      for (const e of j._embedded?.events || []) {
        const v = e._embedded?.venues?.[0];
        const lat = v?.location ? +v.location.latitude : undefined;
        const lng = v?.location ? +v.location.longitude : undefined;
        const region = lat != null && lng != null ? regionFor(lng, lat) || r.id : r.id;
        const pr = e.priceRanges?.[0];
        const text = `${e.name} ${e.info || ""} ${e.pleaseNote || ""}`;
        out.push({
          id: `tm-${e.id}`, name: e.name, category: categorize(`${e.name} ${e.classifications?.[0]?.genre?.name || ""}`), region,
          venueName: v?.name, address: v ? [v.address?.line1, v.city?.name, v.state?.stateCode].filter(Boolean).join(", ") : undefined,
          lat, lng, start: e.dates?.start?.dateTime || (e.dates?.start?.localDate ? `${e.dates.start.localDate}T19:00:00` : null),
          priceText: pr ? `$${pr.min}–$${pr.max} ${pr.currency}` : undefined, isFree: pr ? pr.min === 0 : null,
          url: e.url, organizer: e.promoter?.name, publishedAgeRange: e.ageRestrictions?.legalAgeEnforced ? "21+" : publishedAge(text),
          provenance: [{ source: "Ticketmaster Discovery API", sourceUrl: e.url, retrievedAt, status: "recent" }],
          lastChecked: retrievedAt,
        });
      }
      await new Promise((res) => setTimeout(res, 250)); // ≤5 req/s limit
    }
  }
  return dedupeEvents(out);
}

// ---------------- Eventbrite (organizer feeds) ----------------
export async function ingestEventbrite(token: string, organizerIds: string[]): Promise<KEvent[]> {
  const out: KEvent[] = [];
  const retrievedAt = nowIso();
  for (const id of organizerIds) {
    const res = await fetch(`https://www.eventbriteapi.com/v3/organizers/${id}/events/?status=live&expand=venue,ticket_availability,organizer`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Eventbrite ${res.status} (organizer ${id})`);
    const j = await res.json();
    for (const e of j.events || []) {
      const v = e.venue;
      const lat = v?.latitude ? +v.latitude : undefined, lng = v?.longitude ? +v.longitude : undefined;
      const region = lat != null && lng != null ? regionFor(lng, lat) : undefined;
      if (!region) continue;
      const text = `${e.name?.text || ""} ${e.summary || ""}`;
      const ta = e.ticket_availability;
      out.push({
        id: `eb-${e.id}`, name: e.name?.text, category: categorize(text), region,
        venueName: v?.name, address: v?.address?.localized_address_display, lat, lng,
        start: e.start?.utc || null, end: e.end?.utc || null,
        priceText: e.is_free ? "Free" : ta?.minimum_ticket_price ? `From ${ta.minimum_ticket_price.display}` : undefined,
        isFree: !!e.is_free, url: e.url, organizer: e.organizer?.name, publishedAgeRange: publishedAge(text),
        provenance: [{ source: "Eventbrite API", sourceUrl: e.url, retrievedAt, status: "recent" }],
        lastChecked: retrievedAt,
      });
    }
  }
  return out;
}

// ---------------- iCal feeds published by organizations ----------------
function icsUnfold(s: string) { return s.replace(/\r?\n[ \t]/g, ""); }
function icsDate(v?: string): string | null {
  if (!v) return null;
  const m = v.match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4] || "12"}:${m[5] || "00"}:${m[6] || "00"}${m[7] ? "Z" : ""}`;
  return new Date(iso).toISOString();
}

export async function ingestIcs(feeds: { url: string; org?: Organization }[]): Promise<KEvent[]> {
  const out: KEvent[] = [];
  const retrievedAt = nowIso();
  for (const f of feeds) {
    const res = await fetch(f.url);
    if (!res.ok) throw new Error(`ICS ${res.status} for ${f.url}`);
    const text = icsUnfold(await res.text());
    for (const block of text.split("BEGIN:VEVENT").slice(1)) {
      const get = (k: string) => block.match(new RegExp(`^${k}(?:;[^:\\n]*)?:(.*)$`, "m"))?.[1]?.trim().replace(/\\,/g, ",").replace(/\\n/g, " ");
      const name = get("SUMMARY");
      const start = icsDate(get("DTSTART"));
      if (!name || !start || new Date(start).getTime() < Date.now() - 864e5) continue;
      const desc = get("DESCRIPTION") || "";
      const geo = get("GEO")?.split(";").map(Number);
      const lat = geo?.[0] ?? f.org?.lat, lng = geo?.[1] ?? f.org?.lng;
      out.push({
        id: `ics-${slug(f.url).slice(0, 20)}-${slug(get("UID") || name + start)}`,
        name, category: categorize(`${name} ${desc}`), region: (lat != null && lng != null && regionFor(lng, lat)) || f.org?.region || "ny",
        venueName: get("LOCATION"), address: get("LOCATION"), lat, lng, start, end: icsDate(get("DTEND")),
        url: get("URL") || f.org?.website, organizer: f.org?.name, publishedAgeRange: publishedAge(`${name} ${desc}`),
        isFree: /\bfree\b/i.test(desc) ? true : null, priceText: /\bfree\b/i.test(desc) ? "Free (per listing)" : undefined,
        recurrenceNote: get("RRULE") ? `Recurring: ${get("RRULE")}` : undefined,
        provenance: [{ source: `iCal feed${f.org ? ` — ${f.org.name}` : ""}`, sourceUrl: f.url, retrievedAt, status: "recent" }],
        lastChecked: retrievedAt,
      });
    }
  }
  return out;
}

export function dedupeEvents(list: KEvent[]) {
  const seen = new Map<string, KEvent>();
  for (const e of list) {
    const k = `${e.name.toLowerCase().replace(/\W/g, "")}|${e.start?.slice(0, 10)}|${(e.venueName || "").toLowerCase()}`;
    if (!seen.has(k)) seen.set(k, e);
  }
  return [...seen.values()];
}
