// Curated seed records: long-established, publicly listed Korean-American
// organizations, campuses and recurring annual events.
//
// HOW THESE ARE MARKED
//   • status "unverified" until an administrator confirms them against the
//     organization's own website (Admin → Verification). The address is
//     geocoded through OpenStreetMap at seed time; a successful geocode is
//     recorded as a second provenance entry.
//   • Missions are short neutral summaries — the org's own site is the
//     authority and is linked on every record.
//   • Recurring events carry start: null and a recurrenceNote, because the next
//     date is not published yet. They are labeled "historical", never upcoming.
//
// Add organizations here or through the admin dashboard.

import type { EventCategory, OrgCategory, RegionId, VenueCategory } from "../lib/types";

export interface CuratedOrg {
  id: string;
  name: string;
  category: OrgCategory;
  region: RegionId;
  mission: string;
  address?: string;
  geocodeQuery?: string;
  website: string;
  targetAudience?: string;
  volunteerInfo?: string;
  membershipInfo?: string;
  socialEvents?: string;
  calendarIcsUrl?: string;
}

export const CURATED_ORGS: CuratedOrg[] = [
  // ---------- DC Metro ----------
  {
    id: "kcc-dc", name: "Korean Cultural Center Washington, D.C.", category: "cultural", region: "dc",
    mission: "Cultural arm of the Embassy of the Republic of Korea; exhibitions, film screenings, performances, lectures and Korean language & culture classes open to the public.",
    address: "2370 Massachusetts Ave NW, Washington, DC 20008", geocodeQuery: "2370 Massachusetts Avenue NW, Washington, DC",
    website: "https://www.koreaculturedc.org", socialEvents: "Public programs and classes — see the center's calendar.",
  },
  {
    id: "kei", name: "Korea Economic Institute of America (KEI)", category: "civic_policy", region: "dc",
    mission: "Non-partisan institute promoting dialogue and understanding between the U.S. and Korea; hosts public talks and young-professional programs.",
    address: "1800 K St NW, Washington, DC 20006", geocodeQuery: "1800 K Street NW, Washington, DC",
    website: "https://keia.org", socialEvents: "Public policy events, many livestreamed.",
  },
  {
    id: "kcsc-gw", name: "Korean Community Service Center of Greater Washington (KCSC)", category: "nonprofit_social_services", region: "dc",
    mission: "Social services, counseling, education and civic programs for the Korean-American community in the D.C. area.",
    address: "7700 Little River Turnpike, Annandale, VA 22003", geocodeQuery: "7700 Little River Turnpike, Annandale, VA",
    website: "https://www.kcscgw.org", volunteerInfo: "Volunteer opportunities listed on the organization's website.",
  },
  {
    id: "ksea", name: "Korean-American Scientists and Engineers Association (KSEA)", category: "professional", region: "dc",
    mission: "Professional association for Korean-American scientists and engineers; conferences, mentoring and young-generation programs.",
    address: "1952 Gallows Rd, Vienna, VA 22182", geocodeQuery: "1952 Gallows Road, Tysons, VA",
    website: "https://www.ksea.org", membershipInfo: "Individual and student membership; local chapters.",
  },
  {
    id: "cka", name: "Council of Korean Americans (CKA)", category: "civic_policy", region: "dc",
    mission: "National organization of Korean-American leaders focused on civic engagement and community voice.",
    website: "https://www.councilofkoreanamericans.org",
  },
  // ---------- New York ----------
  {
    id: "kcc-ny", name: "Korean Cultural Center New York", category: "cultural", region: "ny",
    mission: "Korean government cultural center presenting exhibitions, performances, film, classes and K-culture programs.",
    address: "122 E 32nd St, New York, NY 10016", geocodeQuery: "122 East 32nd Street, New York, NY",
    website: "https://www.koreanculture.org", socialEvents: "Public exhibitions, performances and classes.",
  },
  {
    id: "korea-society", name: "The Korea Society", category: "cultural", region: "ny",
    mission: "Nonprofit dedicated to U.S.–Korea understanding through public programs on policy, arts, culture and education.",
    address: "350 Madison Ave, New York, NY 10017", geocodeQuery: "350 Madison Avenue, New York, NY",
    website: "https://www.koreasociety.org", socialEvents: "Public talks, film and cultural programs.",
  },
  {
    id: "kcs-ny", name: "KCS — Korean Community Services of Metropolitan New York", category: "nonprofit_social_services", region: "ny",
    mission: "Multi-service community organization: health, workforce, immigration, youth, senior and community programs.",
    address: "203-05 32nd Ave, Bayside, NY 11361", geocodeQuery: "203-05 32nd Avenue, Bayside, NY",
    website: "https://www.kcsny.org", volunteerInfo: "Volunteer programs listed on the organization's website.",
  },
  {
    id: "kaagny", name: "Korean American Association of Greater New York", category: "festival_organizer", region: "ny",
    mission: "Community association representing Korean Americans in the New York area; organizer of the annual Korean parade.",
    address: "149 W 24th St, New York, NY 10011", geocodeQuery: "149 West 24th Street, New York, NY",
    website: "https://www.nykorean.org",
  },
  {
    id: "kacf", name: "Korean American Community Foundation (KACF)", category: "volunteer", region: "ny",
    mission: "Community foundation that funds and strengthens nonprofits serving Korean Americans in the New York area.",
    website: "https://www.kacfny.org", volunteerInfo: "Volunteer and giving programs — see website.",
  },
  {
    id: "kafsc", name: "Korean American Family Service Center (KAFSC)", category: "nonprofit_social_services", region: "ny",
    mission: "Services for survivors of domestic and sexual violence and their families, with community education and volunteer programs.",
    website: "https://www.kafsc.org", volunteerInfo: "Volunteer trainings — see website.",
  },
  {
    id: "minkwon", name: "MinKwon Center for Community Action", category: "civic_policy", region: "ny",
    mission: "Community organizing, civic participation and services for Korean and Asian American communities in Queens.",
    website: "https://minkwon.org", volunteerInfo: "Volunteer and youth programs — see website.",
  },
  {
    id: "kace", name: "Korean American Civic Empowerment (KACE)", category: "civic_policy", region: "ny",
    mission: "Promotes civic participation of Korean Americans; voter education and internship programs.",
    website: "https://www.kace.org", targetAudience: "Runs internship programs for students and young adults (per organization).",
  },
  {
    id: "kalagny", name: "Korean American Lawyers Association of Greater New York (KALAGNY)", category: "professional", region: "ny",
    mission: "Bar association for Korean-American attorneys and law students; networking, mentoring and pro bono programs.",
    website: "https://www.kalagny.org", membershipInfo: "Attorney and law-student membership.",
  },
];

export interface CuratedVenue {
  id: string;
  name: string;
  category: VenueCategory;
  geocodeQuery: string;
  website: string;
  relevanceReason: string;
  koreanRelevance: number;
}

// Campuses with long-running Korean Student Associations. The KSA is a
// student group; check the university's student-organization directory for
// current officers and events.
export const CURATED_VENUES: CuratedVenue[] = [
  { id: "uni-columbia", name: "Columbia University (Morningside campus)", category: "university", geocodeQuery: "Columbia University, 116th Street, New York", website: "https://www.columbia.edu", relevanceReason: "Campus with a Korean Students Association (verify in student-org directory)", koreanRelevance: 0.6 },
  { id: "uni-nyu", name: "New York University (Washington Square)", category: "university", geocodeQuery: "Washington Square Park, New York", website: "https://www.nyu.edu", relevanceReason: "Campus with a Korean Student Association (verify in student-org directory)", koreanRelevance: 0.6 },
  { id: "uni-qc", name: "Queens College, CUNY", category: "university", geocodeQuery: "65-30 Kissena Boulevard, Queens, NY", website: "https://www.qc.cuny.edu", relevanceReason: "Flushing campus with a Korean student association (verify)", koreanRelevance: 0.6 },
  { id: "uni-rutgers", name: "Rutgers University–New Brunswick", category: "university", geocodeQuery: "Rutgers University, New Brunswick", website: "https://www.rutgers.edu", relevanceReason: "Campus with a Korean Student Association (verify)", koreanRelevance: 0.6 },
  { id: "uni-gmu", name: "George Mason University (Fairfax)", category: "university", geocodeQuery: "George Mason University, Fairfax, VA", website: "https://www.gmu.edu", relevanceReason: "Fairfax campus near Annandale/Centreville; Korean Student Association (verify)", koreanRelevance: 0.6 },
  { id: "uni-umd", name: "University of Maryland, College Park", category: "university", geocodeQuery: "University of Maryland, College Park", website: "https://umd.edu", relevanceReason: "Campus with a Korean Student Association (verify)", koreanRelevance: 0.6 },
  { id: "uni-gwu", name: "George Washington University", category: "university", geocodeQuery: "George Washington University, Washington, DC", website: "https://www.gwu.edu", relevanceReason: "Campus with a Korean Student Association (verify)", koreanRelevance: 0.6 },
  { id: "uni-georgetown", name: "Georgetown University", category: "university", geocodeQuery: "Georgetown University, Washington, DC", website: "https://www.georgetown.edu", relevanceReason: "Campus with a Korean Student Association (verify)", koreanRelevance: 0.6 },
];

export interface CuratedRecurringEvent {
  id: string;
  name: string;
  category: EventCategory;
  region: RegionId;
  venueName: string;
  geocodeQuery?: string;
  recurrenceNote: string;
  organizer: string;
  url?: string;
}

export const CURATED_RECURRING_EVENTS: CuratedRecurringEvent[] = [
  {
    id: "rec-ny-korean-parade", name: "Korean Parade (New York)", category: "cultural_festival", region: "ny",
    venueName: "Midtown Manhattan (route varies by year)", geocodeQuery: "Herald Square, New York",
    recurrenceNote: "Held annually in the fall (historically late Sept / early Oct). Next date not yet published — check organizer.",
    organizer: "Korean American Association of Greater New York", url: "https://www.nykorean.org",
  },
  {
    id: "rec-nj-chuseok", name: "Korean Harvest & Folk Festival (Chuseok)", category: "holiday", region: "nj",
    venueName: "Overpeck County Park (historical location)", geocodeQuery: "Overpeck County Park, Leonia, NJ",
    recurrenceNote: "Held annually around Chuseok (Sept/Oct) in Bergen County. Date and location must be confirmed for each year.",
    organizer: "Korean American Association of New Jersey (historical organizer)",
  },
];
