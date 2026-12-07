"use client";

import { CampaignPopup, CampaignSlider } from "@/components/landing/campaign-banners";
import { cn } from "@/lib/utils";
import { LbHeader } from "./lb-header";
import { LbHero } from "./lb-hero";
import { LbImpact } from "./lb-impact";
import { LbCategories } from "./lb-categories";
import { LbFeatured } from "./lb-featured";
import { LbLearningPaths } from "./lb-learning-paths";
import { LbInstructors } from "./lb-instructors";
import { LbAbout, LbWhy } from "./lb-about";
import { LbTestimonials } from "./lb-testimonials";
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
        <LbHero />
        {/* A18: running discount campaigns (slide under the hero + a pop-up once per visitor) */}
        <CampaignSlider />
        <CampaignPopup />
        <LbImpact />
        <LbCategories />
        <LbFeatured />
        <LbLearningPaths />
        <LbInstructors />
        <LbAbout />
        <LbWhy />
        <LbTestimonials />
        <LbFaq />
      </main>
      <LbFooter />
    </div>
  );
}
