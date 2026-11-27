// Quick sanity checks for the pure logic: npm run selftest
import assert from "node:assert/strict";
import { upsertVenues } from "../lib/dedupe";
import { parseOpeningHours } from "../lib/patterns";
import { parseRec } from "../lib/recommend";
import { isNonVenue, koreanRelevance } from "../lib/relevance";
import { buildContext, scoreVenue } from "../lib/scoring";
import { DEFAULT_SETTINGS } from "../lib/store";
import type { Database, Venue } from "../lib/types";

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log(`✓ ${name}`); };

t("opening hours: weekday + weekend ranges", () => {
  const h = parseOpeningHours("Mo-Fr 11:00-22:00; Sa,Su 10:00-23:00")!;
  assert.equal(h[0][0], false); // Mon morning closed (opens 11)
  assert.equal(h[0][1], true); // Mon lunch
  assert.equal(h[0][3], true); // Mon evening
  assert.equal(h[5][4], true); // Sat night (21-23 ≥ 1h)
});
t("opening hours: past midnight + 24/7 + unparseable", () => {
  assert.equal(parseOpeningHours("Mo-Su 17:00-02:00")![4][4], true);
  assert.equal(parseOpeningHours("24/7")![6][0], true);
  assert.equal(parseOpeningHours("by appointment"), null);
});
t("relevance rules", () => {
  assert.equal(koreanRelevance("Sa Rit Gol", { cuisine: "korean" })!.score, 0.9);
  assert.equal(koreanRelevance("Tous Les Jours", {})!.reason.includes("Korean brand"), true);
  assert.equal(koreanRelevance("대한곱창", {})!.score, 0.95);
  assert.equal(koreanRelevance("Joe's Pizza", { cuisine: "pizza" }), null);
  assert.equal(isNonVenue("Korean War Veterans Parkway"), true);
  assert.equal(isNonVenue("Grace Street"), false);
});
const base = (id: string, name: string, lat: number, lng: number): Venue => ({
  id, name, category: "restaurant", region: "ny", lat, lng, relevanceReason: "x", koreanRelevance: 0.9, youngAdultProgramming: null,
  provenance: [{ source: id.startsWith("y") ? "Yelp" : "OSM", retrievedAt: "2026-01-01T00:00:00Z", status: "recent" }], verified: false,
  firstSeen: "2026-01-01T00:00:00Z", lastUpdated: "2026-01-01T00:00:00Z",
});
t("dedupe: cross-source match within 60 m merges provenance", () => {
  const r = upsertVenues([base("osm-1", "The Kunjip", 40.7477, -73.9871)], [base("yelp-1", "Kunjip Restaurant", 40.74775, -73.98712)]);
  assert.equal(r.venues.length, 1);
  assert.equal(r.merged, 1);
  assert.equal(r.venues[0].provenance.length, 2);
});
t("dedupe: different names nearby are kept separate", () => {
  const r = upsertVenues([base("osm-1", "The Kunjip", 40.7477, -73.9871)], [base("osm-2", "Pocha 32", 40.74772, -73.98715)]);
  assert.equal(r.venues.length, 2);
});
t("score: missing components lower coverage and score; never fabricated", () => {
  const v = base("osm-1", "A", 40.7477, -73.9871);
  const db = { venues: [v], events: [], sources: [], settings: DEFAULT_SETTINGS } as unknown as Database;
  const s = scoreVenue(v, buildContext(db));
  assert.equal(s.components.find((c) => c.key === "popularity")!.value, null);
  assert.equal(s.components.find((c) => c.key === "events")!.status, "unavailable");
  assert.ok(s.coverage < 0.5);
  assert.ok(s.score < 60, `score ${s.score} should be discounted`);
  assert.equal(s.components.find((c) => c.key === "footTraffic")!.status, "estimated");
});
t("recommendation parsing", () => {
  const q = parseRec("Best places to visit Friday evening in Northern Virginia");
  assert.deepEqual([q.region, q.state, q.days, q.slots, q.kind], ["dc", "VA", [4], [3], "venues"]);
  assert.equal(parseRec("Upcoming Korean-American networking events in New York").kind, "events");
  assert.equal(parseRec("Highest-activity Korean cultural areas in New Jersey this weekend").kind, "areas");
});
console.log(`\n${n} checks passed`);
