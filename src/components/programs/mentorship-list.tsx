"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Users } from "lucide-react";
import apiClient from "@/services/api/client";
import { Reveal } from "@/components/ui/reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { ProgramHero } from "@/components/programs/program-hero";
import { ClassCard, type HomeClass } from "@/components/home/lb-mentorship";

/** /mentorship — every mentorship class on the public website, each Open or Closed (server: hero.publicClassList). */
export function MentorshipList() {
  const { data, isLoading } = useQuery({
    queryKey: ["public-mentorship-classes"],
    queryFn: () => apiClient.get<{ data: HomeClass[] }>("/api/public/mentorship").then((r) => r.data.data ?? []),
    staleTime: 60_000,
  });
  const list = data ?? [];
  const open = list.filter((c) => c.status === "open").length;

  return (
    <>
      <ProgramHero
        eyebrow="Programs"
        title="Mentorship classes"
        icon={Users}
        text="Learn with a mentor, week by week: register, and once you are accepted you join the class and its courses."
        chips={[
          list.length ? `${list.length} ${list.length === 1 ? "class" : "classes"}` : "",
          open ? `${open} open for registration` : "",
          "Weekly schedule",
        ].filter(Boolean)}
      />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[420px] rounded-[20px]" />
            ))}
          </div>
        ) : !list.length ? (
          <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
            <Users className="mx-auto h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 font-semibold">No mentorship classes yet</p>
            <p className="mt-1 text-sm text-muted-foreground">New classes are coming soon. Meanwhile, browse the courses.</p>
            <Link href="/courses" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
              Browse courses <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c, i) => (
              <Reveal key={c.slug} delay={(i % 3) * 60}>
                <ClassCard c={c} />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
