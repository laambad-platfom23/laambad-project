"use client";

import Image from "next/image";
import { Award, BookOpen, GraduationCap, Users, type LucideIcon } from "lucide-react";
import { usePublicCategories } from "@/hooks/use-public-categories";
import { subjectCategories } from "@/lib/category-display";
import { cn } from "@/lib/utils";
import { Container, Eyebrow, SectionTitle, useCountUp, useInView } from "./lb-ui";
import { useHomeStats } from "./home-data";

/** Navy stat card (same navy in both themes); the number counts up when the section scrolls into view. */
function StatCard({
  value,
  text,
  icon: Icon,
  start,
  show,
  delay,
}: {
  value: number;
  text: string;
  icon: LucideIcon;
  start: boolean;
  show: boolean;
  delay: number;
}) {
  const n = useCountUp(value, start);
  return (
    <div
      className={cn(
        "flex min-h-[170px] flex-col justify-between gap-5 rounded-3xl p-6 shadow-[0_16px_36px_-12px_rgba(11,31,58,0.35)] ring-1 ring-white/[0.06] transition-[opacity,transform] duration-700 sm:min-h-[190px] sm:p-7",
        show ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
      )}
      style={{ backgroundImage: "linear-gradient(149.5deg, #16345E 0%, #0B1F3A 71.4%)", transitionDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 flex items-start gap-0.5 text-[clamp(2.5rem,2rem+2vw,3.25rem)] font-bold leading-none tracking-[-0.02em] text-white tabular-nums">
          {n.toLocaleString("en-US")}
          <span className="text-lb-orange">+</span>
        </p>
        <Icon className="h-[34px] w-[34px] shrink-0 text-lb-orange" strokeWidth={1.6} aria-hidden />
      </div>
      <p className="m-0 max-w-[267px] text-base leading-6 text-white/[0.78]">{text}</p>
    </div>
  );
}

/** "Our Impact in Numbers" (Figma "Impact in Numbers · Animated"): real numbers from /api/public/stats. */
export function LbImpact() {
  const { data } = useHomeStats();
  const { data: cats } = usePublicCategories();
  const { ref, inView } = useInView<HTMLDivElement>(0.2);
  const ready = inView && !!data;
  const years = useCountUp(data?.years ?? 0, ready);
  const categories = subjectCategories(cats).length;

  const cards = [
    { value: data?.students ?? 0, text: "Students actively learning practical skills on Laambad.", icon: Users },
    {
      value: data?.courses ?? 0,
      text: categories ? `Courses available across ${categories} categories of study.` : "Courses available across many categories of study.",
      icon: BookOpen,
    },
    { value: data?.instructors ?? 0, text: "Expert instructors teaching real, job-ready skills.", icon: GraduationCap },
    { value: data?.certificates ?? 0, text: "Certificates issued to learners who completed courses.", icon: Award },
  ];

  return (
    <section id="impact" className="scroll-mt-24 bg-lb-subtle py-16 sm:py-20 lg:py-16">
      <Container>
        <div className="mx-auto flex max-w-[640px] flex-col items-center gap-3.5 text-center">
          <Eyebrow pill>Our impact</Eyebrow>
          <SectionTitle before="Our Impact in " highlight="Numbers" />
          <p className="m-0 max-w-[560px] text-base leading-7 text-lb-soft sm:text-lg">
            A growing learning community, creating real skills and real opportunities for a brighter future.
          </p>
        </div>

        <div ref={ref} className="mt-10 grid gap-5 sm:mt-12 sm:gap-6 lg:grid-cols-[330px_1fr]">
          <div
            className={cn(
              "relative min-h-[340px] overflow-hidden rounded-[28px] shadow-[0_18px_40px_-10px_rgba(11,31,58,0.18)] transition-[opacity,transform] duration-700 sm:min-h-[380px] lg:min-h-[404px]",
              inView ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
            )}
          >
            <Image
              src="/images/home/hero-slide-3.webp"
              alt="An instructor helping a learner with her notes"
              fill
              sizes="(max-width: 1024px) 100vw, 330px"
              className="object-cover object-[38%_30%]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[rgba(11,31,58,0)] from-30% to-[rgba(11,31,58,0.92)]" aria-hidden />
            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-7">
              <p className="m-0 flex items-start gap-0.5 text-[64px] font-extrabold leading-[70px] tracking-[-0.03em] text-white tabular-nums">
                {years || (data ? data.years : "")}
                <span className="text-lb-orange">+</span>
              </p>
              <p className="m-0 text-xl font-semibold leading-[26px] text-white">Years of Experience</p>
              <p className="m-0 max-w-[270px] text-[15px] leading-[22px] text-white/80">
                Empowering learners with quality education since {data?.since_year ?? 2021}.
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 sm:gap-6">
            {cards.map((c, n) => (
              <StatCard key={c.text} {...c} start={ready} show={inView} delay={120 + n * 90} />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
