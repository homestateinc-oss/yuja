import type { EventCategory, OrgCategory, VenueCategory } from "./types";

export const VENUE_CATEGORIES: Record<VenueCategory, { label: string; color: string; icon: string }> = {
  restaurant: { label: "Korean restaurants", color: "#3b82f6", icon: "🍲" },
  cafe_bakery: { label: "Cafes & bakeries", color: "#06b6d4", icon: "☕" },
  market: { label: "Supermarkets", color: "#22c55e", icon: "🛒" },
  shopping: { label: "Shopping centers", color: "#84cc16", icon: "🛍️" },
  cultural_center: { label: "Cultural centers", color: "#a855f7", icon: "🏛️" },
  nonprofit: { label: "Nonprofits", color: "#d946ef", icon: "🤝" },
  church: { label: "Korean churches", color: "#f59e0b", icon: "⛪" },
  language_school: { label: "Language schools", color: "#eab308", icon: "가" },
  professional_assoc: { label: "Professional assoc.", color: "#f97316", icon: "💼" },
  social_club: { label: "Social clubs", color: "#ec4899", icon: "✨" },
  fitness: { label: "Fitness studios", color: "#10b981", icon: "🏋️" },
  dance: { label: "Dance studios", color: "#f43f5e", icon: "💃" },
  karaoke: { label: "Karaoke (noraebang)", color: "#8b5cf6", icon: "🎤" },
  bar_lounge: { label: "Bars & lounges", color: "#6366f1", icon: "🍶" },
  university: { label: "Universities", color: "#0ea5e9", icon: "🎓" },
  festival_venue: { label: "Festival venues", color: "#e11d48", icon: "🎪" },
  other: { label: "Other", color: "#64748b", icon: "📍" },
};

export const ORG_CATEGORIES: Record<OrgCategory, string> = {
  cultural: "Cultural association",
  nonprofit_social_services: "Nonprofit / social services",
  professional: "Professional association",
  young_adult: "Young-adult organization",
  student: "Student association",
  business: "Business organization",
  language_culture_program: "Language & culture program",
  volunteer: "Volunteer organization",
  civic_policy: "Civic & policy",
  festival_organizer: "Festival organizer",
};

export const EVENT_CATEGORIES: Record<EventCategory, string> = {
  cultural_festival: "Cultural festival",
  food_festival: "Food festival",
  kpop: "K-pop",
  music_performance: "Music performance",
  networking: "Professional networking",
  language_exchange: "Language exchange",
  workshop: "Cultural workshop",
  volunteering: "Volunteering",
  social_mixer: "Social mixer",
  university: "University event",
  holiday: "Korean holiday celebration",
  cooking_class: "Cooking class",
  dance_class: "Dance class",
  community_gathering: "Community gathering",
  other: "Other",
};

// Venue categories that are social/recreational (used by area rankings).
export const SOCIAL_CATEGORIES: VenueCategory[] = ["cafe_bakery", "karaoke", "bar_lounge", "fitness", "dance", "social_club"];
