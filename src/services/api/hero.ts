/** A81 — the home header slides (Site CMS → "Home header"). */
import apiClient from "./client";
import type { HeroSlide, HeroSlideConfig, HeroType } from "@/server/services/hero";

export type { HeroSlide, HeroSlideConfig, HeroType };

export const heroApi = {
  /** public: the slides ready to show (CDN 1 min) */
  get: () => apiClient.get<{ data: HeroSlide[] }>("/api/public/hero").then((r) => r.data.data ?? []),
};

export const HERO_TYPE_LABELS: Record<HeroType, { label: string; hint: string }> = {
  image: { label: "Picture", hint: "A photo or a designed banner. It can open a page when clicked." },
  discount: { label: "Discount offer", hint: "A running campaign or a course on sale, with its % off and a countdown." },
  registration: { label: "Mentorship class", hint: "A mentorship class (Open, or Closed with its start day) or a course taking learners." },
  leaderboard: { label: "Leaderboard winner", hint: "The top learners of the week or the month." },
};
