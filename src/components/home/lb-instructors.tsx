"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Users } from "lucide-react";
import apiClient from "@/services/api/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Container, Eyebrow, LbButton, Reveal } from "./lb-ui";

type PublicInstructor = { id: string; name: string; avatar_url: string | null; course_count: number; student_count: number };
type InstructorsPage = { data: PublicInstructor[]; total: number; page: number; pages: number };

const SHOWN = 6;

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "L"
  );
}

/** Portrait area (305×236): photo top-centred, or a navy box with orange initials when there is no photo. */
function Portrait({ name, src }: { name: string; src: string | null }) {
  const [broken, setBroken] = useState(false);
  const photo = !!src && !broken;
  return (
    <div className="relative aspect-[305/236] overflow-hidden rounded-[14px] bg-gradient-to-br from-[#16345E] to-lb-navy">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- migrated photos of unknown size
        <img
          src={src!}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.05]"
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center pb-8 text-[52px] font-extrabold tracking-[-0.02em] text-lb-orange" aria-hidden>
          {initials(name)}
        </span>
      )}
      {photo ? <div className="absolute inset-0 bg-gradient-to-b from-[rgba(11,31,58,0)] from-50% to-[rgba(11,31,58,0.78)]" aria-hidden /> : null}
      <div className="absolute inset-x-0 bottom-0 p-3">
        <p className="m-0 truncate text-[17px] font-bold leading-6 text-white">{name}</p>
        <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-white/80">
          <span className="h-1.5 w-1.5 rounded-full bg-lb-orange" aria-hidden />
          Instructor
        </p>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, value, label }: { icon: typeof BookOpen; value: number; label: string }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-lb-tint text-lb-orange">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 leading-tight">
        <b className="block text-base font-bold text-lb-ink tabular-nums">{value.toLocaleString("en-US")}</b>
        <span className="block text-xs text-lb-soft">{label}</span>
      </span>
    </span>
  );
}

/** "Learn from experienced instructors" (Figma "Instructors · New"): the 6 instructors with the most learners. */
export function LbInstructors() {
  const { data, isLoading } = useQuery({
    queryKey: ["public-instructors", 1, SHOWN],
    queryFn: () =>
      apiClient.get<InstructorsPage>("/api/public/instructors", { params: { page: 1, page_size: SHOWN } }).then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });
  if (!isLoading && (!data || data.total === 0)) return null;

  return (
    <section id="instructors" className="relative scroll-mt-24 overflow-hidden bg-lb-subtle py-16 sm:py-20 lg:py-[88px]">
      <div className="pointer-events-none absolute -left-48 -top-40 h-[560px] w-[560px] rounded-full bg-[radial-gradient(closest-side,rgba(255,143,0,0.12),transparent)]" aria-hidden />
      <Container className="relative">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3.5">
            <Eyebrow>Our instructors</Eyebrow>
            <h2 className="m-0 max-w-[640px] text-[clamp(1.875rem,1.35rem+2.2vw,3rem)] font-bold leading-[1.15] tracking-[-0.02em] text-lb-ink">
              Learn from experienced <br className="hidden sm:block" />
              <span className="text-lb-orange">instructors</span>
            </h2>
            <p lang="so" className="m-0 text-[15px] leading-6 text-lb-soft">
              {data ? `${data.total} macallin oo leh koorsooyin la daabacay.` : "Macallimiinta Laambad."}
            </p>
          </div>
          <LbButton href="/instructors" tone="navy" className="self-start py-3 text-sm sm:self-auto">
            All instructors
          </LbButton>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {isLoading
            ? Array.from({ length: SHOWN }).map((_, i) => <Skeleton key={i} className="h-[380px] rounded-[20px]" />)
            : data?.data.slice(0, SHOWN).map((ins, n) => (
                <Reveal key={ins.id} delay={(n % 3) * 80}>
                  <article className="group flex h-full flex-col gap-3 rounded-[20px] border border-lb-line bg-lb-card p-2 pb-3 shadow-lb-landing transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-lb-orange/40 hover:shadow-lb-hover">
                    <Portrait name={ins.name} src={ins.avatar_url} />
                    <div className="flex items-center px-2 py-1">
                      <Stat icon={BookOpen} value={ins.course_count} label={ins.course_count === 1 ? "Course" : "Courses"} />
                      <span className="mx-3 h-9 w-px bg-lb-line" aria-hidden />
                      <Stat icon={Users} value={ins.student_count} label={ins.student_count === 1 ? "Student" : "Students"} />
                    </div>
                    <Link
                      href={`/instructors/${ins.id}`}
                      className="mx-1 flex h-10 items-center justify-center gap-2 rounded-[10px] bg-lb-muted text-sm font-semibold text-lb-ink transition-colors hover:bg-lb-inverse hover:text-white"
                    >
                      View profile <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </article>
                </Reveal>
              ))}
        </div>
      </Container>
    </section>
  );
}
