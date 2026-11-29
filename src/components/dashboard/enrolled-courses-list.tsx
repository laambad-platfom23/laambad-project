"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Award, BookOpen, BrainCircuit, CheckCircle2, Clock, GraduationCap, Loader2, Play, RotateCcw } from "lucide-react";
import { EnrolledCourseCoverImage } from "@/components/dashboard/enrolled-course-card";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { usePaged } from "@/hooks/use-paged";
import { certificatesApi } from "@/services/api/certificates";
import { cn, getApiErrorMessage } from "@/lib/utils";
import type { EnrolledCourseDTO } from "@/types";

const pct = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
const isDone = (c: EnrolledCourseDTO) => c.status === "completed" || pct(c.completion_percent) >= 100;

/** One enrolled course as a row: picture, categories, title, "12 of 40 lessons • 30% Complete", and its button. */
export function EnrolledCourseRow({ course }: { course: EnrolledCourseDTO }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [claiming, setClaiming] = useState(false);
  const open = course.payment_status === "paid";
  const done = isDone(course);
  const progress = pct(course.completion_percent);
  const started = progress > 0 || course.completed_lessons > 0;
  const href = open ? `/learn/${encodeURIComponent(course.course_slug)}` : `/courses/${encodeURIComponent(course.course_slug)}`;
  const claim = async () => {
    setClaiming(true);
    try {
      const { data } = await certificatesApi.issue(course.course_id);
      toast.success("Congratulations! Your certificate is ready.");
      queryClient.invalidateQueries();
      router.push(`/dashboard/certificates/${data.id}`);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not issue the certificate"));
    } finally {
      setClaiming(false);
    }
  };

  return (
    <li className="group flex flex-col gap-4 rounded-xl border border-border bg-card p-3 transition hover:border-brand/40 hover:shadow-md sm:flex-row sm:items-center">
      <Link href={href} className="relative block aspect-[16/9] w-full shrink-0 overflow-hidden rounded-lg bg-muted sm:w-48" aria-label={course.course_title}>
        <EnrolledCourseCoverImage description={course.description} coverUrl={course.cover_image_url} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs text-muted-foreground">
          {course.category_names?.length ? course.category_names.join(", ") : course.instructor_name || "Course"}
        </p>
        <Link href={href} className="mt-0.5 line-clamp-2 font-semibold leading-snug text-foreground transition-colors group-hover:text-brand">
          {course.course_title}
        </Link>
        <p className="mt-2 text-xs text-muted-foreground">
          {course.completed_lessons} of {course.total_lessons} lessons • <span className={cn("font-semibold", done ? "text-success" : "text-foreground")}>{progress}% Complete</span>
        </p>
        <div className="mt-1.5 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full rounded-full transition-all", done ? "bg-success" : "bg-brand")} style={{ width: `${Math.max(progress, started ? 3 : 0)}%` }} />
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 sm:w-40 sm:flex-col sm:items-stretch">
        {!open ? (
          <span className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-xs font-semibold">
            <Clock className="h-3.5 w-3.5" /> Awaiting approval
          </span>
        ) : (
          <Link
            href={href}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition",
              done ? "border border-border hover:border-brand/50 hover:bg-muted" : "bg-brand text-brand-foreground shadow-sm hover:bg-brand-hover"
            )}
          >
            {done ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {done ? "Review" : started ? "Resume" : "Start"}
          </Link>
        )}
        {course.certificate_id ? (
          <Link
            href={`/dashboard/certificates/${course.certificate_id}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-success px-4 py-2 text-sm font-semibold text-success-foreground shadow-sm hover:brightness-95"
          >
            <Award className="h-4 w-4" /> Certificate
          </Link>
        ) : course.certificate_available ? (
          <button
            type="button"
            disabled={claiming}
            onClick={claim}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-success px-4 py-2 text-sm font-semibold text-success-foreground shadow-sm hover:brightness-95 disabled:opacity-70"
          >
            {claiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Award className="h-4 w-4" />} Get certificate
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** Phase 2: the student's courses as a professional list — Enrolled / In progress / Completed, 12 per page. */
export function EnrolledCoursesList({ courses }: { courses: EnrolledCourseDTO[] }) {
  const [tab, setTab] = useState<"all" | "progress" | "done">("all");
  const inProgress = courses.filter((c) => !isDone(c));
  const completed = courses.filter(isDone);
  const shown = tab === "all" ? courses : tab === "progress" ? inProgress : completed;
  const paged = usePaged(shown, { resetKey: tab });
  const tabs = [
    { key: "all" as const, label: `Enrolled (${courses.length})`, icon: BookOpen },
    { key: "progress" as const, label: `In progress (${inProgress.length})`, icon: Play },
    { key: "done" as const, label: `Completed (${completed.length})`, icon: CheckCircle2 },
  ];
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/30 px-3 py-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition",
              tab === t.key ? "bg-brand-soft text-brand" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
        <Link href="/dashboard/quizzes" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">
          <BrainCircuit className="h-4 w-4" /> Quiz attempts
        </Link>
      </div>
      <div className="space-y-4 p-3 sm:p-4">
        {!shown.length ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            <GraduationCap className="mx-auto mb-2 h-9 w-9 text-muted-foreground/40" />
            {tab === "done" ? "No completed course yet — keep going!" : tab === "progress" ? "Nothing in progress." : "No courses yet."}
          </div>
        ) : (
          <ul className="space-y-3">
            {paged.slice.map((c) => (
              <EnrolledCourseRow key={c.course_id} course={c} />
            ))}
          </ul>
        )}
        <PaginationBar page={paged.page} pageSize={paged.size} total={paged.total} onPage={paged.setPage} noun="courses" />
      </div>
    </div>
  );
}
