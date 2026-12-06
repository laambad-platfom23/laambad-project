"use client";

import { CampaignPopup, CampaignSlider } from "@/components/landing/campaign-banners";
import { SiteFooter } from "@/components/landing/site-footer";
import { cn } from "@/lib/utils";
import { HomeHeader, HomePromoBar } from "./home-header";
import { HomeHero } from "./home-hero";
import { HomeCourses } from "./home-courses";
import { HomeDiplomas, HomeLearningPaths } from "./home-programs";
import { HomeInstructors } from "./home-instructors";
import {
  HomeAboutContact,
  HomeClosing,
  HomeFaq,
  HomeInstructorCta,
  HomePartners,
  HomeStreaks,
  HomeTeam,
} from "./home-sections";

/** The home page, built from the design "Home (Landing)" (2026-12-05). */
export function HomeLanding({ fontClassName }: { fontClassName?: string }) {
  return (
    <div className={cn("lb-home min-h-screen transition-colors duration-300", fontClassName)}>
      <HomePromoBar />
      <HomeHeader />
      {/* A18: running discount campaigns (slide under the header + a pop-up once per visitor) */}
      <CampaignSlider />
      <CampaignPopup />
      <main>
        <HomeHero />
        <HomeCourses />
        <HomeDiplomas />
        <HomeLearningPaths />
        <HomeInstructors />
        <HomeStreaks />
        <HomeTeam />
        <HomeInstructorCta />
        <HomePartners />
        <HomeAboutContact />
        <HomeFaq />
        <HomeClosing />
      </main>
      <SiteFooter />
    </div>
  );
}
