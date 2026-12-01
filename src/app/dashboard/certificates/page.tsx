"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award, CheckCircle2, ClipboardCheck, Clock, Link2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { certificatesApi } from "@/services/api/certificates";
import { cn } from "@/lib/utils";
import type { Certificate } from "@/types";
import { PageTitle } from "@/components/dashboard/page-header";

const PAGE = 9;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
* My certificates (A25 redesign: certificate cards; Phase 2: a simple list) — "Course" + the course title, and on the right
 * Course | View Certificate (a copy-link button to share the public check). Below: the courses still on their way.
 */
export default function CertificatesPage() {
  const { data: certificates, isLoading } = useQuery<Certificate[]>({
    queryKey: ["my-certificates"],
    queryFn: async () => (await certificatesApi.list()).data.data,
  });
  const progress = useQuery({
    queryKey: ["certificate-progress"],
    queryFn: () => certificatesApi.progress().then((r) => r.data.data),
  });
  const [page, setPage] = useState(1);

  const share = (verificationId: string) => {
    const url = `${window.location.origin}/verify/${verificationId}`;
    void navigator.clipboard?.writeText(url);
    toast.success("Link copied — anyone can check your certificate with it");
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }
  const list = certificates ?? [];
  const shown = list.slice((page - 1) * PAGE, page * PAGE);
  const almost = (progress.data ?? []).filter((c) => !c.ready && c.lessons.done > 0);

  return (
    <div className="space-y-8">
      <div>
        <PageTitle icon={Award}>Certificates {list.length ? <span className="rounded-full bg-muted px-2.5 py-0.5 text-sm font-semibold text-muted-foreground">{list.length}</span> : null}
</PageTitle>
        <p className="mt-1 text-muted-foreground">A certificate comes when every lesson is done and every quiz and assignment of the course is passed.</p>
      </div>

      {!list.length ? (
        <div className="rounded-2xl border border-dashed px-6 py-14 text-center">
          <Award className="mx-auto h-12 w-12 text-muted-foreground/30" />
          <p className="mt-3 font-semibold">No certificates yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Finish a course — its lessons, quizzes and assignments — to earn your first certificate.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* A25: each certificate as a small certificate card */}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((cert) => {
              const title = cert.course_title ?? cert.course?.title ?? "Course certificate";
              const slug = cert.course?.slug;
              return (
                <article
                  key={cert.id}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-[0_10px_30px_-18px_rgba(11,31,58,0.45)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-18px_rgba(11,31,58,0.5)]"
                >
                  <div className="relative overflow-hidden bg-gradient-to-br from-[#0B1F3A] via-[#13325c] to-[#0B1F3A] px-5 pb-8 pt-5 text-white">
                    <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-[14px] border-[#E84A27]/25" />
                    <div className="pointer-events-none absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-[#E84A27]/15" />
                    <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#FF8A66]">Certificate of completion</p>
                    <h3 className="relative mt-2 line-clamp-2 min-h-[2.6em] text-lg font-bold leading-snug" title={title}>
                      {title}
                    </h3>
                    <span className="absolute bottom-0 right-5 flex h-14 w-14 translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-br from-[#E84A27] to-[#ff8a66] text-white shadow-lg ring-4 ring-card">
                      <Award className="h-7 w-7" />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 px-5 pb-5 pt-5">
                    <p className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
                      <ShieldCheck className="h-4 w-4" /> Issued {day(cert.issued_at)}
                    </p>
                    <p className="truncate font-mono text-[11px] text-muted-foreground" title="Verification ID">
                      ID {cert.verification_id}
                    </p>
                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        href={`/dashboard/certificates/${cert.id}`}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E84A27] px-3 text-sm font-semibold text-white hover:bg-[#d63f1e]"
                      >
                        <Award className="h-4 w-4" /> View certificate
                      </Link>
                      <button
                        type="button"
                        onClick={() => share(cert.verification_id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold hover:border-[#E84A27]/50 hover:text-[#E84A27]"
                        title="Copy the link to check this certificate"
                      >
                        <Link2 className="h-4 w-4" /> Share
                      </button>
                      {slug ? (
                        <Link
                          href={`/courses/${encodeURIComponent(slug)}`}
                          className="inline-flex h-9 items-center rounded-xl border px-3 text-sm font-semibold hover:border-[#0B1F3A]/40"
                          title="Open the course"
                        >
                          Course
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <PaginationBar page={page} pageSize={PAGE} total={list.length} onPage={setPage} noun="certificates" />
        </div>
      )}

      {almost.length ? (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-bold">On the way</h2>
            <p className="text-sm text-muted-foreground">Courses you started — what is left before their certificate.</p>
          </div>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            {almost.map((c) => {
              const parts = [
                { t: `Lessons ${c.lessons.done}/${c.lessons.total}`, ok: c.lessons.total > 0 && c.lessons.done >= c.lessons.total },
                ...(c.quizzes.total ? [{ t: `Quizzes ${c.quizzes.passed}/${c.quizzes.total}`, ok: c.quizzes.passed >= c.quizzes.total }] : []),
                ...(c.assignments.total ? [{ t: `Assignments ${c.assignments.passed}/${c.assignments.total}`, ok: c.assignments.passed >= c.assignments.total }] : []),
              ];
              return (
                <li key={c.course.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <Clock className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-foreground">{c.course.title}</p>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {parts.map((x) => (
                        <span key={x.t} className={cn("inline-flex items-center gap-1", x.ok ? "text-success" : "text-muted-foreground")}>
                          {x.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ClipboardCheck className="h-3.5 w-3.5" />} {x.t}
                        </span>
                      ))}
                    </p>
                  </div>
                  <Link
                    href={`/learn/${encodeURIComponent(c.course.slug)}?tab=grades`}
                    className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-sm font-semibold hover:border-brand/50 hover:bg-muted"
                  >
                    Continue
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
