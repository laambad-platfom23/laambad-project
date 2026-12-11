"use client";

/** A83 — My Learning → Mentorship: every class the learner registered for, with both progress bars. */
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { DualProgress, STATUS_BADGE, shortDate } from "@/components/mentorship/class-ui";
import { classApi } from "@/services/api/mentorship";
import { cn, getApiErrorMessage } from "@/lib/utils";

export default function MyMentorshipPage() {
  const q = useQuery({ queryKey: ["my-mentorship"], queryFn: classApi.mine });
  return (
    <div className="space-y-5">
      <PageHeader icon={Sparkles} title="Mentorship" description="Your mentorship programs: the learning path month by month, live sessions, attendance and payments." />
      {q.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-52 rounded-2xl" />
        </div>
      ) : q.isError ? (
        <p className="rounded-2xl border p-6 text-sm text-destructive">{getApiErrorMessage(q.error, "Could not load your programs")}</p>
      ) : !q.data?.length ? (
        <div className="rounded-2xl border border-dashed p-10 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-lb-orange" />
          <p className="mt-3 font-semibold">No mentorship program yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">When you register for a program from its link, it appears here.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {q.data.map((c) => {
            const badge = c.ended ? "ended" : c.status;
            return (
              <Link
                key={c.slug}
                href={`/dashboard/my-mentorship/${encodeURIComponent(c.slug)}`}
                className="group flex min-w-0 flex-col gap-4 rounded-2xl border border-lb-line bg-lb-card p-5 shadow-sm transition-shadow hover:shadow-lb-card"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="m-0 break-words text-[17px] font-bold leading-snug text-lb-ink">{c.title}</h3>
                    <p className="m-0 mt-1 text-[12.5px] text-lb-soft">
                      Mentor: {c.mentor_name}
                      {c.ends_on ? ` · ends ${shortDate(c.ends_on)}` : ""}
                    </p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase", STATUS_BADGE[badge])}>
                    {badge === "accepted" ? "Active" : badge === "pending" ? "Waiting" : badge}
                  </span>
                </div>
                <DualProgress progress={c.progress} compact />
                <div className="flex items-center justify-between gap-3 text-[13.5px]">
                  <span className="min-w-0 truncate text-lb-soft">{c.current ? `Now: ${c.current}` : c.status === "pending" ? "Waiting for approval" : "Open the program"}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-lb-orange transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
