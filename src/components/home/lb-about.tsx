"use client";

import Image from "next/image";
import { Award, Clock, GraduationCap, ListChecks, UserCheck, type LucideIcon } from "lucide-react";
import { useSiteSettings } from "@/hooks/use-site-settings";
import { Container, Eyebrow, LbButton, Reveal, SectionTitle } from "./lb-ui";

const ABOUT_FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: GraduationCap, title: "Experienced instructors", text: "Learn from practitioners who use real-life examples to teach job-ready skills." },
  { icon: ListChecks, title: "Quality curriculum", text: "Follow a structured curriculum that builds practical skills step by step." },
  { icon: Award, title: "Recognized certificate", text: "Earn a certificate that proves your skills to employers and clients." },
];

/** "Digital skills training for the future" (Figma "About Laambad · New"). The photo can be replaced in Site CMS. */
export function LbAbout() {
  const { data: settings } = useSiteSettings();
  const cmsPhoto = settings?.about_image?.trim();
  const photo = cmsPhoto || "/images/home/hero-slide-2.webp";

  return (
    <section id="about" className="relative scroll-mt-24 overflow-hidden bg-lb-page py-16 sm:py-20 lg:py-[88px]">
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-[520px] w-[520px] rounded-full bg-[radial-gradient(closest-side,rgba(255,143,0,0.12),transparent)]" aria-hidden />
      <Container className="relative grid items-center gap-10 lg:grid-cols-[minmax(0,503px)_minmax(0,1fr)] lg:gap-14">
        <Reveal>
          <div className="relative aspect-[503/385] overflow-hidden rounded-3xl shadow-lb-media">
            <Image
              src={photo}
              alt="Learners working together with their instructor"
              fill
              sizes="(max-width: 1024px) 100vw, 503px"
              className="object-cover"
              unoptimized={photo.startsWith("http")}
            />
          </div>
        </Reveal>

        <Reveal delay={100} className="flex flex-col items-start gap-4">
          <Eyebrow>About Laambad</Eyebrow>
          <SectionTitle before="Digital skills training for the " highlight="future" className="max-w-[460px]" />
          <p className="m-0 max-w-[500px] text-[15px] leading-6 text-lb-soft sm:text-base sm:leading-[26px]">
            Laambad is an e-learning platform offering practical courses taught by experienced instructors — so students gain job-ready skills and
            certificates, ready for freelancing or professional work.
          </p>
          <ul className="m-0 mt-2 flex list-none flex-col gap-5 p-0">
            {ABOUT_FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lb-tint text-lb-orange">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span>
                  <b className="block text-base font-semibold leading-6 text-lb-ink">{title}</b>
                  <span className="block max-w-[400px] text-sm leading-[22px] text-lb-soft">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <LbButton href="/courses" className="py-3 text-sm">
              Explore courses
            </LbButton>
            <LbButton href="/instructors" tone="outline" arrow={false} className="py-3 text-sm">
              Meet our instructors
            </LbButton>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

const WHY: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: UserCheck, title: "Experienced Instructors", text: "Learn from practitioners who teach real, job-ready skills." },
  { icon: ListChecks, title: "Quality Curriculum", text: "Structured, practical courses that build your skills step by step." },
  { icon: Award, title: "Recognized Certificate", text: "Earn a certificate that proves your skills to employers and clients." },
  { icon: Clock, title: "Learn at Your Own Pace", text: "Study anywhere, anytime — on your schedule and your device." },
];

function WhyCard({ item, delay }: { item: (typeof WHY)[number]; delay: number }) {
  const Icon = item.icon;
  return (
    <Reveal delay={delay} className="h-full">
      <div className="flex h-full flex-col gap-3 rounded-[20px] border border-lb-line bg-lb-card p-6 shadow-lb-landing transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-lb-orange/40 hover:shadow-lb-hover">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-lb-muted text-lb-ink">
          <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden />
        </span>
        <b className="mt-1 text-[17px] font-semibold leading-6 text-lb-ink">{item.title}</b>
        <span className="text-sm leading-[22px] text-lb-soft">{item.text}</span>
      </div>
    </Reveal>
  );
}

/** "Why choose Laambad?" (Figma "Why Choose Laambad"): 2 cards, photo, 2 cards; stacks on tablet / phone. */
export function LbWhy() {
  return (
    <section id="why" className="scroll-mt-24 bg-lb-subtle py-16 sm:py-20 lg:py-[88px]">
      <Container>
        <div className="mx-auto flex max-w-[640px] flex-col items-center gap-3.5 text-center">
          <Eyebrow>Why Laambad</Eyebrow>
          <SectionTitle before="Why choose " highlight="Laambad" after="?" />
          <p className="m-0 max-w-[560px] text-[15px] leading-6 text-lb-soft sm:text-base sm:leading-[26px]">
            We elevate your learning experience through practical courses, expert support and proven results.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:mt-12 lg:grid-cols-[1fr_1.3fr_1fr] lg:gap-6">
          <div className="grid gap-5 sm:col-span-2 sm:grid-cols-2 lg:col-span-1 lg:grid-cols-1 lg:gap-6">
            <WhyCard item={WHY[0]} delay={0} />
            <WhyCard item={WHY[1]} delay={80} />
          </div>
          <Reveal className="order-first sm:col-span-2 lg:order-none lg:col-span-1">
            <div className="relative h-[300px] overflow-hidden rounded-3xl shadow-lb-media sm:h-[360px] lg:h-full lg:min-h-[420px]">
              <Image
                src="/images/home/hero-slide-1.webp"
                alt="Learners discussing a lesson together"
                fill
                sizes="(max-width: 1024px) 100vw, 400px"
                className="object-cover"
              />
              <span className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full bg-white py-1.5 pl-1.5 pr-4 text-[13px] font-semibold text-lb-navy shadow-lb-landing">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-lb-orange text-lb-navy">
                  <GraduationCap className="h-4 w-4" aria-hidden />
                </span>
                Learn. Build Skills. Grow.
              </span>
            </div>
          </Reveal>
          <div className="grid gap-5 sm:col-span-2 sm:grid-cols-2 lg:col-span-1 lg:grid-cols-1 lg:gap-6">
            <WhyCard item={WHY[2]} delay={160} />
            <WhyCard item={WHY[3]} delay={240} />
          </div>
        </div>
      </Container>
    </section>
  );
}
