import type { Metadata } from "next";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { LbFooter } from "@/components/home/lb-footer";
import { MentorshipList } from "@/components/programs/mentorship-list";

export const metadata: Metadata = {
  title: "Mentorship classes — Laambad",
  description: "Learn with a mentor, week by week. See which Laambad mentorship classes are open for registration.",
};

/** Every mentorship class, open or closed, on the public website. */
export default function MentorshipClassesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-lb-page">
      <MarketingSiteHeader showPromo={false} />
      <main className="flex-1">
        <MentorshipList />
      </main>
      <LbFooter />
    </div>
  );
}
