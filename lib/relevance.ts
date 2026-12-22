import type { VenueCategory } from "./types";

// Rule-based Korean cultural relevance. Each rule is explainable, and the
// reason is stored with the venue and shown in the UI. This measures the
// *venue's* cultural relevance (cuisine, brand, published name) — it says
// nothing about who visits.

const HANGUL = /[가-힯ᄀ-ᇿ㄰-㆏]/;

// Korean-founded / Korean-owned chains commonly found in these metros.
const KOREAN_BRANDS: { re: RegExp; label: string }[] = [
  { re: /\bh[\s-]?mart\b/i, label: "H Mart (Korean-American supermarket chain)" },
  { re: /\blotte plaza\b/i, label: "Lotte Plaza Market (Korean supermarket chain)" },
  { re: /\bparis baguette\b/i, label: "Paris Baguette (Korean bakery-cafe chain)" },
  { re: /\btous les jours\b/i, label: "Tous les Jours (Korean bakery-cafe chain)" },
  { re: /\bbonchon\b/i, label: "Bonchon (Korean fried chicken chain)" },
  { re: /\bkyochon\b/i, label: "Kyochon (Korean fried chicken chain)" },
  { re: /\bbb\.?q chicken\b/i, label: "bb.q Chicken (Korean fried chicken chain)" },
  { re: /\bcaf[eé] bene\b/i, label: "Caffe Bene (Korean cafe chain)" },
  { re: /\bmom'?s touch\b/i, label: "Mom's Touch (Korean chicken chain)" },
  { re: /\bbaekjeong\b/i, label: "Baekjeong (Korean BBQ)" },
  { re: /\bgen korean\b/i, label: "Gen Korean BBQ" },
  { re: /\bhanyang mart\b/i, label: "Hanyang Mart (Korean grocery)" },
  { re: /\bmega mart\b/i, label: "Mega Mart (Korean grocery)" },
  { re: /\bcupbop\b/i, label: "Cupbop (Korean BBQ in a cup)" },
];

const KOREAN_WORDS =
  /\b(korean|korea|seoul|busan|jeju|gangnam|hongdae|itaewon|myeongdong|insadong|daegu|incheon|gwangju|daejeon|jeonju|hanguk|hanin|kimbap|gimbap|bibimbap|bulgogi|galbi|kalbi|samgyeopsal|tteok|dduk|tteokbokki|jjigae|sundubu|soondubu|naengmyeon|pocha|pojangmacha|soju|makgeolli|noraebang|hanok|hansik|banchan|kimchi|bingsu|hotteok|jajang|jjajang|dakgalbi|gamjatang|seolleongtang|mandu|k-?bbq|k-?pop|k-?town|k-?beauty|hanbok|jjimjilbang|ramyeon|japchae|chimaek|chimac)\b/i;

export interface RelevanceResult {
  score: number; // 0–1
  reason: string;
}

export function koreanRelevance(
  name: string,
  tags: Record<string, string | undefined>,
  ctx: { koreatown?: string; category?: string } = {},
): RelevanceResult | null {
  const cuisine = (tags.cuisine || "").toLowerCase();
  const nameKo = tags["name:ko"];
  if (HANGUL.test(name) || nameKo) return { score: 0.95, reason: `Hangul name published${nameKo ? ` (${nameKo})` : ""}` };
  if (cuisine.split(/[;,]/).map((s) => s.trim()).includes("korean")) {
    return { score: 0.9, reason: `OSM cuisine tag: ${cuisine}` };
  }
  const brand = KOREAN_BRANDS.find((b) => b.re.test(name) || (tags.brand && b.re.test(tags.brand)));
  if (brand) return { score: 0.85, reason: `Korean brand: ${brand.label}` };
  const w = name.match(KOREAN_WORDS);
  if (w) return { score: /korea|korean|hanin/i.test(w[0]) ? 0.85 : 0.75, reason: `Name contains "${w[0]}"` };
  // Weaker signal: inside a neighborhood OSM itself maps as "Koreatown". Only social venue
  // types count, and branded (chain) places are skipped, since those are rarely Korean-run.
  if (
    ctx.koreatown &&
    ctx.category &&
    KOREATOWN_CATEGORIES.has(ctx.category) &&
    !tags.brand &&
    !cuisine && // a non-Korean cuisine tag (pizza, thai, mexican…) rules it out
    !NON_KOREAN_HINTS.test(name)
  ) {
    return { score: 0.7, reason: `In OSM-mapped neighborhood "${ctx.koreatown}" (no Korean name/tag; lower confidence)` };
  }
  return null;
}

const KOREATOWN_CATEGORIES = new Set([
  "restaurant", "cafe_bakery", "karaoke", "bar_lounge", "market", "shopping", "fitness", "dance", "language_school",
]);

// Names that signal a clearly non-Korean business, used only for the weak Koreatown rule.
const NON_KOREAN_HINTS =
  /\b(pizza|pizzeria|kabob|kebab|taco|taqueria|casa|pollo|habanero|habenero|venezolano|pho|c[àa] ph[êe]|thai|sushi|peking|china|chinese|mexican|salvadoran|tikal|halal|curry|chapina|guatemal|irish|shoprite|stop & shop|gregory.s|ainsworth|rattle n hum|safeway|giant|pizza hut|mcdonald|starbucks|7-eleven|cvs)\b/i;

/** Neighborhood name if an OSM address places the venue in a mapped Koreatown. */
export function koreatownOf(addr: Record<string, string | undefined> | undefined): string | undefined {
  if (!addr) return undefined;
  for (const k of ["neighbourhood", "quarter", "suburb"]) {
    const v = addr[k];
    if (v && /korea\s?town/i.test(v)) return v;
  }
  return undefined;
}

/** Map OSM tags to our category. */
/** Names that mark a Korean pub / drinking spot (pocha, soju bar, hof…). */
export const NIGHTLIFE_NAME = /pocha|pojangmacha|포차|soju|\bhof\b|nogari|술집/i;

export function categoryFromOsm(cls: string, type: string, name: string): VenueCategory {
  const n = name.toLowerCase();
  if (type === "karaoke_box" || /karaoke|noraebang|노래/.test(n)) return "karaoke";
  // Korean pubs (pocha, soju/hof bars) are often tagged as restaurants in OSM.
  if (NIGHTLIFE_NAME.test(n)) return "bar_lounge";
  if (cls === "amenity" && (type === "restaurant" || type === "fast_food" || type === "food_court")) {
    if (/caf[eé]|bakery|bingsu|dessert|tea\b/.test(n)) return "cafe_bakery";
    return "restaurant";
  }
  if (type === "cafe" || type === "bakery" || type === "pastry" || type === "confectionery" || type === "ice_cream") return "cafe_bakery";
  if (type === "supermarket" || type === "convenience" || type === "greengrocer" || type === "deli") return "market";
  if (type === "mall" || type === "department_store" || type === "cosmetics" || type === "beauty" || type === "hairdresser") return "shopping";
  if (type === "bar" || type === "pub" || type === "nightclub" || type === "biergarten") return "bar_lounge";
  if (type === "place_of_worship" || /church|presbyterian|methodist|baptist|교회/.test(n)) return "church";
  if (type === "community_centre" || type === "arts_centre" || /cultural cent|culture cent/.test(n)) return "cultural_center";
  if (type === "fitness_centre" || type === "sports_centre" || /taekwondo|fitness|pilates|yoga|gym\b/.test(n)) return "fitness";
  if (type === "dance" || /dance/.test(n)) return "dance";
  if (type === "language_school" || /language|hangul school|korean school/.test(n)) return "language_school";
  if (type === "university" || type === "college") return "university";
  if (type === "social_facility" || type === "ngo" || type === "association") return "nonprofit";
  return "other";
}

// Things that match a Korean keyword but are not public gathering places
// (roads, boundaries, war memorials). Applied to every ingested venue.
const NON_VENUE_CLASSES = new Set(["highway", "railway", "boundary", "place", "landuse", "waterway", "natural"]);
const NON_VENUE_NAMES = /\b(korean war|war veterans|parkway|expressway|highway|interchange|office|4rabet)\b/i;
export function isNonVenue(name: string, osmClass?: string) {
  return (osmClass != null && NON_VENUE_CLASSES.has(osmClass)) || NON_VENUE_NAMES.test(name.trim());
}
