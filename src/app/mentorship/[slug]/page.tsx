import type { Metadata } from "next";
import { Suspense } from "react";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { LbFooter } from "@/components/home/lb-footer";
import { MentorshipPage } from "@/components/programs/mentorship-page";

type Props = { params: Promise<{ slug: string }> };

/** A80: a mentorship program page. Public: listed on /mentorship and open to search engines. */
export const metadata: Metadata = {
  title: "Mentorship program — Laambad",
};

export default async function MentorshipProgramPage({ params }: Props) {
  const { slug } = await params;
  return (
    <div className="flex min-h-screen flex-col bg-lb-page">
      <MarketingSiteHeader showPromo={false} />
      <main className="flex-1">
        <Suspense fallback={null}>
          <MentorshipPage slug={slug} />
        </Suspense>
      </main>
      <LbFooter />
    </div>
  );
}
