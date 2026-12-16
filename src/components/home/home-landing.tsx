"use client";

import { CampaignPopup, CampaignSlider } from "@/components/landing/campaign-banners";
import { cn } from "@/lib/utils";
import { LbHeader } from "./lb-header";
import { LbHero } from "./lb-hero";
import { LbImpact } from "./lb-impact";
import { LbCategories } from "./lb-categories";
import { LbFeatured } from "./lb-featured";
import { LbMentorship } from "./lb-mentorship";
import { LbInstructors } from "./lb-instructors";
import { LbAbout, LbWhy } from "./lb-about";
import { LbTestimonials } from "./lb-testimonials";
import { LbLeaderboard } from "./lb-leaderboard";
import { LbFaq } from "./lb-faq";
import { LbFooter } from "./lb-footer";

/**
 * The home page, built from the Figma file "Lamaabr ui design website" → "Laambard Home page option22"
 * (light) and "· Dark" (2026-12-07). Same layout in both themes; only the Laambad Theme tokens change.
 */
export function HomeLanding({ fontClassName }: { fontClassName?: string }) {
  return (
    <div className={cn("lb-home min-h-screen overflow-x-clip", fontClassName)}>
      <LbHeader />
      <main>
        {/* A18/A68: running discount campaigns — straight under the menu, then the hero (+ a pop-up once per visitor) */}
        <CampaignSlider />
        <CampaignPopup />
        <LbHero />
        <LbImpact />
        <LbCategories />
        <LbMentorship />
        <LbFeatured />
        <LbInstructors />
        <LbAbout />
        <LbWhy />
        <LbTestimonials />
        <LbLeaderboard />
        <LbFaq />
      </main>
      <LbFooter />
    </div>
  );
}
