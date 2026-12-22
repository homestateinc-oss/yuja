// Core domain types for K-Social Radar.
// Every record carries provenance so the UI can always say where a value came
// from and how fresh/trustworthy it is. Nothing is presented as "live" unless
// a source actually supplied it as live.

export type RegionId = "dc" | "nj" | "ny";

/** How trustworthy / current a value is. Shown as a badge on every record. */
export type DataStatus =
  | "verified_live" // supplied by a provider as a current/live reading
  | "recent" // fetched from a source within the freshness window
  | "historical" // derived from historical/recurring information
  | "estimated" // produced by our model, not observed
  | "unverified" // listed but not (re)confirmed against a source
  | "unavailable"; // no data from any source

export interface Provenance {
  source: string; // e.g. "OpenStreetMap (Nominatim)", "Ticketmaster Discovery API"
  sourceUrl?: string; // link to the record at the source
  license?: string; // e.g. "ODbL 1.0"
  retrievedAt: string; // ISO timestamp of the fetch
  status: DataStatus;
}

export type VenueCategory =
  | "restaurant"
  | "cafe_bakery"
  | "market"
  | "cultural_center"
  | "nonprofit"
  | "church"
  | "language_school"
  | "professional_assoc"
  | "social_club"
  | "fitness"
  | "dance"
  | "karaoke"
  | "bar_lounge"
  | "university"
  | "shopping"
  | "festival_venue"
  | "other";

export interface Venue {
  id: string;
  name: string;
  nameLocal?: string; // Hangul name when published
  category: VenueCategory;
  region: RegionId;
  areaId?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  lat: number;
  lng: number;
  website?: string;
  phone?: string;
  openingHours?: string; // raw OSM/Google format string
  cuisine?: string;
  /** County, independent city or NYC borough (OSM reverse geocoding). */
  jurisdiction?: string;
  /** Why this place is considered Korean-community relevant. */
  relevanceReason: string;
  /** 0–1: strength of Korean cultural relevance (rule-based, explained). */
  koreanRelevance: number;
  /** 0–1: published young-adult programming / orientation. null = unknown. */
  youngAdultProgramming: number | null;
  /** Public rating/popularity from a provider, when licensed for display. */
  popularity?: { rating?: number; reviewCount?: number; provider: string; retrievedAt: string } | null;
  /** Licensed foot-traffic index 0–1. null unless a licensed provider supplied it. */
  footTraffic?: { index: number; provider: string; retrievedAt: string; live: boolean } | null;
  provenance: Provenance[];
  verified: boolean; // manually verified by an admin
  hidden?: boolean; // admin-suppressed (e.g. closed, duplicate)
  mergedInto?: string; // duplicate management
  firstSeen: string;
  lastUpdated: string;
}

export type OrgCategory =
  | "cultural"
  | "nonprofit_social_services"
  | "professional"
  | "young_adult"
  | "student"
  | "business"
  | "language_culture_program"
  | "volunteer"
  | "civic_policy"
  | "festival_organizer";

export interface Organization {
  id: string;
  name: string;
  category: OrgCategory;
  region: RegionId;
  mission: string;
  address?: string;
  lat?: number;
  lng?: number;
  website: string;
  contact?: string;
  /** Only what the organization itself states. */
  targetAudience?: string;
  volunteerInfo?: string;
  membershipInfo?: string;
  socialEvents?: string;
  /** ICS feed URL, if the org publishes one — used by the event ingester. */
  calendarIcsUrl?: string;
  provenance: Provenance[];
  verified: boolean;
  lastUpdated: string;
}

export type EventCategory =
  | "cultural_festival"
  | "food_festival"
  | "kpop"
  | "music_performance"
  | "networking"
  | "language_exchange"
  | "workshop"
  | "volunteering"
  | "social_mixer"
  | "university"
  | "holiday"
  | "cooking_class"
  | "dance_class"
  | "community_gathering"
  | "other";

export interface KEvent {
  id: string;
  name: string;
  category: EventCategory;
  region: RegionId;
  venueName?: string;
  address?: string;
  lat?: number;
  lng?: number;
  /** ISO start. null = recurring event whose next date is not yet published. */
  start: string | null;
  end?: string | null;
  recurrenceNote?: string; // e.g. "Held annually in early October (historical)"
  priceText?: string;
  isFree?: boolean | null;
  url?: string;
  organizer?: string;
  /** Only when the organizer publishes it (e.g. "Ages 21+", "20s–30s"). */
  publishedAgeRange?: string;
  /** Only when published by the organizer/provider. */
  expectedAudience?: string;
  provenance: Provenance[];
  lastChecked: string;
}

export interface Area {
  id: string;
  name: string;
  region: RegionId;
  state: string;
  center: [number, number]; // [lng, lat]
  bbox: [number, number, number, number]; // [west, south, east, north]
  zips?: string[];
  /** ACS 5-year "Korean alone" population, when ingested from the Census API. */
  census?: {
    koreanPopulation: number;
    totalPopulation: number;
    vintage: string;
    retrievedAt: string;
  } | null;
}

export type TimeSlot = "morning" | "lunch" | "afternoon" | "evening" | "night";
export const TIME_SLOTS: { id: TimeSlot; label: string; hours: string }[] = [
  { id: "morning", label: "Morning", hours: "6–11 AM" },
  { id: "lunch", label: "Lunch", hours: "11 AM–2 PM" },
  { id: "afternoon", label: "Afternoon", hours: "2–5 PM" },
  { id: "evening", label: "Evening", hours: "5–9 PM" },
  { id: "night", label: "Night", hours: "9 PM–1 AM" },
];
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** 7 days × 5 slots, each 0–1, with how it was produced. */
export interface WeeklyPattern {
  matrix: number[][];
  status: DataStatus; // "estimated" for model priors, "historical" for provider data
  basis: string; // human-readable explanation of what produced the numbers
  confidence: "low" | "medium" | "high";
}

export interface ScoreWeights {
  footTraffic: number;
  events: number;
  popularity: number;
  culturalRelevance: number;
  youngAdult: number;
  recurring: number;
}

export interface ScoreBreakdown {
  score: number; // 0–100 over components that have data
  level: ActivityLevel;
  components: {
    key: keyof ScoreWeights;
    label: string;
    value: number | null; // 0–1, null = no data
    weight: number;
    status: DataStatus;
    note: string;
  }[];
  /** share (0–1) of total weight backed by data. Low coverage → low confidence. */
  coverage: number;
  confidence: "low" | "medium" | "high";
}

export type ActivityLevel = "exceptional" | "very_active" | "active" | "moderate" | "low";

export interface SourceStatus {
  id: string;
  name: string;
  kind: "venues" | "events" | "demographics" | "popularity";
  configured: boolean; // has the keys/config it needs
  enabled: boolean;
  lastRunAt?: string;
  lastSuccessAt?: string;
  lastError?: string;
  recordsLastRun?: number;
  refreshMinutes: number; // interval allowed / chosen for this provider
  liveCapable: boolean; // does the provider ever supply live data?
  docsUrl: string;
  notes: string;
}

export interface Settings {
  weights: ScoreWeights;
  showModerateByDefault: boolean;
  staleAfterHours: number;
  enabledRegions: RegionId[];
  sourceOverrides: Record<string, { enabled?: boolean; refreshMinutes?: number }>;
}

export interface HistoryPoint {
  at: string;
  areaId: string;
  venueCount: number;
  eventCount: number;
  areaScore: number;
}

export interface Database {
  venues: Venue[];
  organizations: Organization[];
  events: KEvent[];
  areas: Area[];
  sources: SourceStatus[];
  settings: Settings;
  history: HistoryPoint[];
  meta: { createdAt: string; lastIngestAt?: string; version: number };
}
