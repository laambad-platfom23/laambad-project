"use client";

import { InstructorName } from "@/components/courses/instructor-name";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  Play,
  User,
} from "lucide-react";
import { Skeleton as SkeletonPrimitive } from "@/components/ui/skeleton";
import { cn, formatDate, getApiErrorMessage, getInitials } from "@/lib/utils";
import { certificatesApi } from "@/services/api/certificates";
import { extractCoverImageUrl, publicCourseCoverImageUrlFromRaw } from "@/lib/course-cover";
import { useAuthenticatedImageSrc } from "@/hooks/use-authenticated-image-src";
import type { EnrolledCourseDTO } from "@/types";

/** Same resolution as catalog: public file URL when possible, else JWT blob fetch for /api/v1/files/:id */
export function EnrolledCourseCoverImage({ description, coverUrl }: { description?: string; coverUrl?: string | null }) {
  const raw = coverUrl?.trim() || extractCoverImageUrl(description);
  const publicUrl = publicCourseCoverImageUrlFromRaw(raw);
  const { displaySrc, loading, failed } = useAuthenticatedImageSrc(publicUrl ? null : raw);
  const src = publicUrl ?? displaySrc;
  const [broken, setBroken] = useState(false);

  useEffect(() => setBroken(false), [raw, publicUrl]);

  if (!raw) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-muted dark:bg-brand-navy-deep">
        <BookOpen className="h-10 w-10 text-muted-foreground/35 sm:h-12 sm:w-12" strokeWidth={1.25} />
      </div>
    );
  }

  if (!publicUrl && loading) {
    return <SkeletonPrimitive className="h-full min-h-[7rem] w-full rounded-none" />;
  }

  if (!src || failed || broken) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-muted dark:bg-brand-navy-deep">
        <BookOpen className="h-10 w-10 text-muted-foreground/35 sm:h-12 sm:w-12" strokeWidth={1.25} />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
      onError={() => setBroken(true)}
    />
  );
}

/** Instructor photo (uploaded or migrated Tutor profile photo); initials if missing or broken. */
function InstructorAvatar({ name, src }: { name: string; src?: string }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-navy/10 text-[11px] font-bold text-brand-navy ring-2 ring-background dark:bg-white/10 dark:text-white">
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
      ) : name ? (
        getInitials(name)
      ) : (
        <User className="h-3.5 w-3.5" />
      )}
    </span>
  );
}

const pct = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

export function EnrolledCourseCard({
  course,
  className,
}: {
  course: EnrolledCourseDTO;
  className?: string;
}) {
  /** Only paid enrollments may open the learning player; pending/offline approval stays on marketing / details. */
  const hasPaidAccess = course.payment_status === "paid";
  const learnHref = `/learn/${encodeURIComponent(course.course_slug)}`;
  const coursePageHref = `/courses/${encodeURIComponent(course.course_slug)}`;
  const href = hasPaidAccess ? learnHref : coursePageHref;
  const done = course.status === "completed" || pct(course.completion_percent) >= 100;
  const progress = pct(course.completion_percent);

  const router = useRouter();
  const queryClient = useQueryClient();
  const [claiming, setClaiming] = useState(false);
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

  const started = progress > 0 || course.completed_lessons > 0;
  const action = !hasPaidAccess ? "Awaiting approval" : done ? "Review" : started ? "Continue" : "Start course";

  return (
    <div
      className={cn(
        "group relative flex w-full flex-col overflow-hidden rounded-2xl border bg-card text-left shadow-sm transition-all duration-300",
        hasPaidAccess
          ? "border-border/70 hover:-translate-y-1 hover:border-brand/40 hover:shadow-lg hover:shadow-brand-navy/10 dark:hover:shadow-black/30"
          : "border-warning/30 hover:-translate-y-0.5 hover:shadow-md",
        className
      )}
    >
      {/* stretched link: the whole card opens the course; the certificate button sits above it */}
      <Link
        href={href}
        className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-label={`${action}: ${course.course_title}`}
      />
      {/* the cover, bright and uncovered */}
      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-muted">
        <EnrolledCourseCoverImage description={course.description} coverUrl={course.cover_image_url} />
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide shadow-sm",
              done ? "bg-success text-success-foreground" : "bg-white text-brand-navy dark:bg-brand-navy-deep dark:text-white"
            )}
          >
            {done ? <CheckCircle2 className="h-3 w-3" /> : <BookOpen className="h-3 w-3" />}
            {done ? "Completed" : started ? "In progress" : "Not started"}
          </span>
          {course.payment_status === "pending" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-warning px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
              <Clock className="h-3 w-3" /> Pending
            </span>
          ) : null}
        </div>
        {hasPaidAccess ? (
          <span
            className="pointer-events-none absolute bottom-2.5 right-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-brand shadow-md transition-transform duration-300 group-hover:scale-110 dark:bg-brand-navy-deep dark:text-white"
            aria-hidden
          >
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-[15px] font-bold leading-snug tracking-tight text-foreground group-hover:text-brand">
          {course.course_title}
        </h3>

        {course.instructor_name ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <InstructorAvatar name={course.instructor_name} src={course.instructor_avatar_url} />
            <InstructorName id={course.instructor_id} name={course.instructor_name} nested className="min-w-0 truncate font-medium text-foreground/80" />
          </div>
        ) : null}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <GraduationCap className="h-3.5 w-3.5 text-brand" />
              {course.completed_lessons}/{course.total_lessons} lessons
            </span>
            <span className={cn("font-semibold tabular-nums", done ? "text-success" : "text-foreground")}>{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full transition-all duration-500 ease-out", done ? "bg-success" : "bg-brand")}
              style={{ width: `${Math.max(progress, started ? 3 : 0)}%` }}
            />
          </div>
        </div>

        <div className="mt-auto flex gap-2 pt-1">
          <span
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition-colors",
              hasPaidAccess
                ? done
                  ? "border border-border bg-background text-foreground group-hover:border-brand/50"
                  : "bg-brand text-brand-foreground shadow-sm group-hover:bg-brand-hover"
                : "border border-warning/40 bg-warning-soft text-foreground"
            )}
          >
            {hasPaidAccess ? <Play className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
            {action}
          </span>
          {course.certificate_id ? (
            <Link
              href={`/dashboard/certificates/${course.certificate_id}`}
              className="relative z-20 inline-flex items-center justify-center gap-1.5 rounded-xl bg-success px-3 py-2.5 text-sm font-semibold text-success-foreground shadow-sm transition hover:brightness-95"
              title="View certificate"
            >
              <Award className="h-4 w-4" /> <span className="hidden sm:inline">Certificate</span>
            </Link>
          ) : course.certificate_available ? (
            <button
              type="button"
              disabled={claiming}
              onClick={claim}
              className="relative z-20 inline-flex items-center justify-center gap-1.5 rounded-xl bg-success px-3 py-2.5 text-sm font-semibold text-success-foreground shadow-sm transition hover:brightness-95 disabled:opacity-70"
            >
              {claiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Award className="h-4 w-4" />}
              Get certificate
            </button>
          ) : null}
        </div>
        <p className="-mt-1 text-[11px] text-muted-foreground">Enrolled {formatDate(course.enrolled_at)}</p>
      </div>
    </div>
  );
}

export function EnrolledCourseCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm",
        className
      )}
    >
      <SkeletonPrimitive className="aspect-[16/9] w-full rounded-none" />
      <div className="space-y-3 p-4">
        <SkeletonPrimitive className="h-10 w-full rounded-lg" />
        <SkeletonPrimitive className="h-2 w-full rounded-full" />
        <SkeletonPrimitive className="h-10 w-full rounded-xl" />
      </div>
    </div>
  );
}
