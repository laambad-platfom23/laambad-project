import type { Metadata } from "next";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { LbFooter } from "@/components/home/lb-footer";
import { publicInstructors, publicStats } from "@/server/services/public-stats";
import type { PublicInstructor } from "@/components/home/lb-instructors";
import { InstructorsDirectory } from "./instructors-directory";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Meet our instructors — Laambad",
  description: "The instructors who teach on Laambad: their courses, their learners and their profiles.",
  alternates: { canonical: "/instructors" },
};

/** Every instructor with at least one published course (the public list is paged by 24). */
async function loadAll(): Promise<PublicInstructor[]> {
  try {
    const first = await publicInstructors(1, 24);
    const rest = await Promise.all(Array.from({ length: first.pages - 1 }, (_, i) => publicInstructors(i + 2, 24)));
    return JSON.parse(JSON.stringify([first, ...rest].flatMap((p) => p.data)));
  } catch {
    return [];
  }
}

/** A68: "Meet our instructors" — its own page (the home page links here with "All instructors"). */
export default async function InstructorsPage() {
  // A79: the learners count is the same as on the home page (each learner once, not once per instructor)
  const [instructors, learners] = await Promise.all([loadAll(), publicStats().then((s) => s.students).catch(() => 0)]);
  return (
    <div className="flex min-h-screen flex-col bg-lb-page">
      <MarketingSiteHeader />
      <main className="flex-1">
        <InstructorsDirectory instructors={instructors} learners={learners} />
      </main>
      <LbFooter />
    </div>
  );
}
