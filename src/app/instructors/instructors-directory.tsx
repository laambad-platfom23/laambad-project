"use client";

import { useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Container, Eyebrow, LbButton } from "@/components/home/lb-ui";
import { InstructorCard, type PublicInstructor } from "@/components/home/lb-instructors";
import { cn } from "@/lib/utils";

const SORTS = [
  { id: "courses", label: "Most courses" },
  { id: "students", label: "Most students" },
  { id: "name", label: "A–Z" },
] as const;

/** Search + sort over the instructors, then the cards (the same card as on the home page). */
export function InstructorsDirectory({ instructors, learners }: { instructors: PublicInstructor[]; learners: number }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<(typeof SORTS)[number]["id"]>("courses");

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = t ? instructors.filter((i) => i.name.toLowerCase().includes(t)) : [...instructors];
    if (sort === "students") list.sort((a, b) => b.student_count - a.student_count || a.name.localeCompare(b.name));
    else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    else list.sort((a, b) => b.course_count - a.course_count || a.name.localeCompare(b.name));
    return list;
  }, [instructors, q, sort]);

  return (
    <>
      <section className="border-b border-lb-line bg-lb-subtle py-12 sm:py-16">
        <Container>
          <Eyebrow>Our instructors</Eyebrow>
          <h1 className="m-0 mt-3 max-w-[760px] text-[clamp(2rem,1.3rem+2.6vw,3.25rem)] font-extrabold leading-[1.12] tracking-[-0.02em] text-lb-ink">
            Meet our <span className="text-lb-orange">instructors</span>
          </h1>
          <p className="m-0 mt-3 max-w-[640px] text-[15px] leading-7 text-lb-soft sm:text-base">
            Experienced teachers and professionals who share practical skills on Laambad. Open a profile to see their
            courses, reviews and background.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 text-sm font-semibold text-lb-ink">
            <span className="rounded-full border border-lb-line bg-lb-card px-4 py-2">{instructors.length} instructors</span>
            {learners > 0 ? (
              <span className="rounded-full border border-lb-line bg-lb-card px-4 py-2">{learners.toLocaleString("en-US")}+ learners</span>
            ) : null}
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-14">
        <Container>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-lb-soft" aria-hidden />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search an instructor…"
                aria-label="Search an instructor"
                className="h-11 pl-10"
              />
            </div>
            <div className="flex gap-1 rounded-xl bg-lb-muted p-1" role="tablist" aria-label="Sort">
              {SORTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={sort === s.id}
                  onClick={() => setSort(s.id)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors",
                    sort === s.id ? "bg-lb-card text-lb-ink shadow-sm" : "text-lb-soft hover:text-lb-ink",
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {shown.length ? (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4">
              {shown.map((ins) => (
                <InstructorCard key={ins.id} ins={ins} />
              ))}
            </div>
          ) : (
            <div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-lb-line p-10 text-center">
              <Users className="h-8 w-8 text-lb-soft" aria-hidden />
              <p className="m-0 text-sm text-lb-soft">{instructors.length ? "No instructor matches that name." : "No instructors yet."}</p>
            </div>
          )}

          <div className="mt-14 flex flex-col items-center gap-3 rounded-3xl bg-lb-navy px-6 py-10 text-center">
            <h2 className="m-0 text-2xl font-bold text-white">Want to teach on Laambad?</h2>
            <p className="m-0 max-w-[520px] text-sm leading-6 text-white/80">Share your skills with thousands of learners. Send an application — our team reviews it and gets back to you.</p>
            <LbButton href="/instructor/apply" className="mt-2 py-3 text-sm">Become an instructor</LbButton>
          </div>
        </Container>
      </section>
    </>
  );
}
