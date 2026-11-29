"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff, Loader2, MessageSquare, Search, Star, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Stars } from "@/components/learning/star-rating";
import { MyReviewBox } from "@/components/learning/reviews-panel";
import { courseReviewsApi } from "@/services/api/course-extras";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser, isStaffUser } from "@/lib/auth-routing";
import { cn, formatDate, getInitials, timeAgo } from "@/lib/utils";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { usePaged } from "@/hooks/use-paged";

export default function ReviewsPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Skeleton className="h-64 rounded-xl" />;
  return isStaffUser(user) ? <StaffReviews admin={isAdminUser(user)} /> : <StudentReviews />;
}

/** Students: ONLY the courses they can open — rate each one once, change or delete it later. */
function StudentReviews() {
  const { data, isLoading } = useQuery({
    queryKey: ["my-reviews"],
    queryFn: () => courseReviewsApi.myCourses().then((r) => r.data.data),
  });
  const list = data ?? [];
  const done = list.filter((c) => c.mine).length;
  const paged = usePaged(list, { size: 9 });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Star className="h-7 w-7 text-amber-500" /> Reviews
        </h1>
        <p className="mt-1 text-muted-foreground">
          Rate the courses you are taking. You can review each of your courses once and change your review any time.
          {list.length ? ` You reviewed ${done} of ${list.length}.` : ""}
        </p>
      </div>
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : !list.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            <MessageSquare className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            When you are enrolled in a course, you can review it here.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
        <ul className="space-y-3">
          {paged.slice.map((c) => (
            <li key={c.course.id} className="overflow-hidden rounded-2xl border bg-card">
              <div className="flex items-center gap-3 border-b bg-muted/30 px-4 py-3">
                {c.course.cover_image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.course.cover_image_url} alt="" className="h-11 w-16 shrink-0 rounded-md object-cover" />
                ) : (
                  <span className="h-11 w-16 shrink-0 rounded-md bg-brand-soft" />
                )}
                <div className="min-w-0 flex-1">
                  <Link href={`/learn/${encodeURIComponent(c.course.slug)}?tab=reviews`} className="block truncate font-semibold hover:underline">
                    {c.course.title}
                  </Link>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Stars value={c.rating.average} size={12} />
                    {c.rating.count ? `${c.rating.average.toFixed(1)} · ${c.rating.count} ${c.rating.count === 1 ? "rating" : "ratings"}` : "No ratings yet"}
                  </span>
                </div>
                {!c.mine ? <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">Not rated yet</span> : null}
              </div>
              <div className="px-4 py-3">
                <MyReviewBox courseId={c.course.id} mine={c.mine} compact />
              </div>
            </li>
          ))}
        </ul>
        <PaginationBar page={paged.page} pageSize={paged.size} total={paged.total} onPage={paged.setPage} noun="courses" />
        </div>
      )}
    </div>
  );
}

/**
 * Staff (A17): every review of the courses they teach (admins: every course) — the old site's reviews too
 * (never approved there: shown as "Hidden"), an overview, a course table, and the full list with filters.
 * Admins show / hide / remove a review.
 */
function StaffReviews({ admin }: { admin: boolean }) {
  const qc = useQueryClient();
  const [course, setCourse] = useState("all");
  const [rating, setRating] = useState("all");
  const [status, setStatus] = useState("all");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [courseFilter, setCourseFilter] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["staff-reviews", course, rating, status, q, page],
    queryFn: () => courseReviewsApi.staff({ course, rating, status, q, page }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const toggle = useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) => courseReviewsApi.setApproved(id, approved),
    onSuccess: (_, v) => {
      toast.success(v.approved ? "The review is shown on the course page" : "The review is hidden");
      qc.invalidateQueries({ queryKey: ["staff-reviews"] });
    },
    onError: () => toast.error("Could not change the review"),
  });
  const remove = useMutation({
    mutationFn: (id: string) => courseReviewsApi.remove(id),
    onSuccess: () => {
      toast.success("Review removed");
      qc.invalidateQueries({ queryKey: ["staff-reviews"] });
    },
    onError: () => toast.error("Could not remove the review"),
  });
  const ov = data?.overview;
  const maxBar = Math.max(1, ...(ov?.distribution.map((d) => d.count) ?? [1]));
  const cf = courseFilter.trim().toLowerCase();
  const courseList = (data?.courses ?? []).filter((c) => !cf || c.title.toLowerCase().includes(cf));
  const pagedCourses = usePaged(courseList, { resetKey: cf, size: 8 });
  const pick = (id: string) => {
    setCourse(id);
    setPage(1);
    document.getElementById("all-reviews")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Star className="h-7 w-7 text-amber-500" /> Course reviews
        </h1>
        <p className="mt-1 text-muted-foreground">
          Every rating students gave {admin ? "the courses" : "your courses"} — the old site&apos;s reviews and the new ones.
        </p>
      </div>

      {isLoading || !data ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
            <Card className="border-none shadow-sm">
              <CardContent className="flex h-full flex-col items-center justify-center gap-1 p-5 text-center">
                <p className="text-5xl font-bold">{ov!.average ? ov!.average.toFixed(1) : "—"}</p>
                <Stars value={ov!.average} size={18} />
                <p className="text-sm text-muted-foreground">
                  {ov!.count.toLocaleString()} {ov!.count === 1 ? "public rating" : "public ratings"}
                </p>
                {ov!.hidden ? (
                  <p className="mt-1 rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">+ {ov!.hidden} hidden (not on the course page)</p>
                ) : null}
              </CardContent>
            </Card>
            <Card className="border-none shadow-sm">
              <CardContent className="space-y-2 p-5">
                {ov!.distribution.map((d) => (
                  <button
                    key={d.stars}
                    type="button"
                    onClick={() => {
                      setRating(String(d.stars));
                      setPage(1);
                    }}
                    className="flex w-full items-center gap-3 rounded-md px-1 py-0.5 text-sm hover:bg-muted/50"
                    title={`Show ${d.stars}-star reviews`}
                  >
                    <span className="w-12 shrink-0 text-left tabular-nums">{d.stars} ★</span>
                    <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-amber-500" style={{ width: `${(d.count / maxBar) * 100}%` }} />
                    </span>
                    <span className="w-10 shrink-0 text-right tabular-nums text-muted-foreground">{d.count}</span>
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2.5">
              <p className="font-semibold">Courses</p>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} placeholder="Find a course" className="h-9 pl-9" />
              </div>
            </div>
            <div className="hidden grid-cols-[minmax(0,1fr)_9rem_6rem_8rem] gap-4 border-b px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
              <span>Course</span>
              <span>Rating</span>
              <span>Reviews</span>
              <span>Newest</span>
            </div>
            <ul className="divide-y">
              {pagedCourses.slice.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => pick(c.id)}
                    className={cn(
                      "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/40 md:grid-cols-[minmax(0,1fr)_9rem_6rem_8rem] md:gap-4",
                      course === c.id && "bg-brand-soft/50"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      {c.cover_image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.cover_image_url} alt="" className="h-10 w-14 shrink-0 rounded-md object-cover" />
                      ) : (
                        <span className="h-10 w-14 shrink-0 rounded-md bg-brand-soft" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{c.title}</span>
                        {c.status !== "published" ? <span className="text-[11px] uppercase text-muted-foreground">{c.status}</span> : null}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 text-sm">
                      {c.count ? (
                        <>
                          <Stars value={c.average} size={12} />
                          <b className="tabular-nums">{c.average.toFixed(1)}</b>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">No ratings</span>
                      )}
                    </span>
                    <span className="hidden text-sm tabular-nums md:block">
                      {c.all_count}
                      {c.hidden ? <span className="text-xs text-muted-foreground"> ({c.hidden} hidden)</span> : null}
                    </span>
                    <span className="hidden text-sm text-muted-foreground md:block">{c.last_review_at ? timeAgo(c.last_review_at) : "—"}</span>
                  </button>
                </li>
              ))}
              {!courseList.length ? <li className="px-4 py-6 text-center text-sm text-muted-foreground">No courses.</li> : null}
            </ul>
            <div className="border-t px-4 py-2">
              <PaginationBar page={pagedCourses.page} pageSize={pagedCourses.size} total={pagedCourses.total} onPage={pagedCourses.setPage} noun="courses" />
            </div>
          </div>

          <div id="all-reviews" className="scroll-mt-20 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="mr-auto text-lg font-semibold">
                All reviews <span className="text-sm font-normal text-muted-foreground">({data.total.toLocaleString()})</span>
              </p>
              <div className="relative w-full sm:w-56">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search text or name" className="h-9 pl-9" />
              </div>
              <select value={course} onChange={(e) => { setCourse(e.target.value); setPage(1); }} className="h-9 w-full rounded-md border bg-background px-2 text-sm sm:w-56" aria-label="Course">
                <option value="all">All courses</option>
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <select value={rating} onChange={(e) => { setRating(e.target.value); setPage(1); }} className="h-9 rounded-md border bg-background px-2 text-sm" aria-label="Stars">
                <option value="all">All stars</option>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} stars
                  </option>
                ))}
              </select>
              <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-9 rounded-md border bg-background px-2 text-sm" aria-label="Shown or hidden">
                <option value="all">Shown + hidden</option>
                <option value="approved">Shown on the course page</option>
                <option value="hidden">Hidden</option>
              </select>
              {isFetching ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
            </div>

            {!data.data.length ? (
              <Card className="border-dashed">
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  <MessageSquare className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
                  No reviews match.
                </CardContent>
              </Card>
            ) : (
              <ul className="space-y-3">
                {data.data.map((r) => (
                  <li key={r.id} className={cn("rounded-xl border bg-card p-4", !r.approved && "border-dashed bg-muted/20")}>
                    <div className="flex flex-wrap items-start gap-3">
                      <Avatar className="h-10 w-10">
                        {r.user.avatar_url ? <AvatarImage src={r.user.avatar_url} alt="" className="object-cover" /> : null}
                        <AvatarFallback className="text-xs">{getInitials(r.user.name || "?")}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-semibold">{r.user.name}</span>
                          {r.user.email ? <span className="text-xs text-muted-foreground">{r.user.email}</span> : null}
                        </p>
                        <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Stars value={r.rating} size={13} />
                          <span>{r.created_at ? formatDate(r.created_at) : ""}</span>
                          {r.from_old_site ? <span className="rounded-full bg-muted px-1.5 font-semibold">Old site</span> : null}
                          {!r.approved ? <span className="rounded-full bg-warning-soft px-1.5 font-semibold text-warning">Hidden</span> : null}
                        </p>
                        <Link href={`/courses/${encodeURIComponent(r.course.slug)}`} className="mt-0.5 block truncate text-xs font-medium text-brand hover:underline">
                          {r.course.title}
                        </Link>
                      </div>
                      {data.can_moderate ? (
                        <div className="flex shrink-0 gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={toggle.isPending}
                            onClick={() => toggle.mutate({ id: r.id, approved: !r.approved })}
                          >
                            {r.approved ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            {r.approved ? "Hide" : "Show"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            disabled={remove.isPending}
                            onClick={() => {
                              if (window.confirm("Remove this review for good?")) remove.mutate(r.id);
                            }}
                            aria-label="Remove review"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                    {r.comment ? <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{r.comment}</p> : <p className="mt-3 text-sm italic text-muted-foreground">No comment, stars only.</p>}
                  </li>
                ))}
              </ul>
            )}
            <PaginationBar page={data.page} pageSize={data.page_size} total={data.total} onPage={setPage} noun="reviews" />
          </div>
        </>
      )}
    </div>
  );
}
