"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { GraduationCap, Search, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { instructorApi, type StudentRow } from "@/services/api/instructor";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser, isStaffUser } from "@/lib/auth-routing";
import { cn, formatDate, getInitials, timeAgo } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/page-header";
import { StudentDetailSheet } from "@/components/dashboard/student-detail-sheet";

/** Phase 2: an instructor sees ONLY the students of their own courses (admins: every course). */
export default function StudentsPage() {
  const user = useAuthStore((s) => s.user);
  const staff = !!user && isStaffUser(user);
  const admin = isAdminUser(user);
  const [course, setCourse] = useState("all");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  // A68: the student opened in the detail panel (lessons, quizzes, assignments, activity)
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["staff-students", course, q, page],
    queryFn: () => instructorApi.students({ course, q, page }).then((r) => r.data),
    enabled: staff,
    placeholderData: keepPreviousData,
  });

  if (user && !staff) return <p className="py-16 text-center text-muted-foreground">Instructors only.</p>;

  return (
    <div className="space-y-6">
      <div>
        <PageTitle icon={Users}>{admin ? "Students" : "My students"}</PageTitle>
        <p className="mt-1 text-muted-foreground">
          {admin ? "Everyone enrolled in a course, with their progress." : "The students enrolled in your courses, with their progress."} Open a student to see their lessons, quizzes, assignments and activity.
          {data ? ` ${data.students.toLocaleString()} ${data.students === 1 ? "student" : "students"} in ${admin ? "all courses" : "your courses"}.` : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search a name or e-mail" className="pl-9" />
        </div>
        <select
          value={course}
          onChange={(e) => {
            setCourse(e.target.value);
            setPage(1);
          }}
          className="h-10 w-full rounded-md border bg-background px-3 text-sm sm:w-80"
          aria-label="Course"
        >
          <option value="all">{admin ? "All courses" : "All my courses"}</option>
          {(data?.courses ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        {isFetching && !isLoading ? <span className="text-xs text-muted-foreground">Loading…</span> : null}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : !data?.data.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            <GraduationCap className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            {q || course !== "all" ? "No student matches." : "No students in your courses yet."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)_7rem_7rem] gap-4 border-b bg-muted/40 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground lg:grid">
              <span>Student</span>
              <span>Course</span>
              <span>Progress</span>
              <span>Enrolled</span>
              <span>Last active</span>
            </div>
            <ul className="divide-y">
              {data.data.map((r) => (
                <StudentLine key={r.enrollment_id} r={r} onOpen={() => setOpen(r.enrollment_id)} />
              ))}
            </ul>
          </div>
          <PaginationBar page={data.page} pageSize={data.page_size} total={data.total} onPage={setPage} noun="enrollments" />
        </div>
      )}
      <StudentDetailSheet enrollmentId={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function StudentLine({ r, onOpen }: { r: StudentRow; onOpen: () => void }) {
  const done = r.status === "completed" || (r.total_lessons > 0 && r.completed_lessons >= r.total_lessons);
  return (
    <li className="grid gap-3 px-4 py-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)_7rem_7rem] lg:items-center lg:gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar className="h-9 w-9">
          {r.student.avatar_url ? <AvatarImage src={r.student.avatar_url} alt="" className="object-cover" /> : null}
          <AvatarFallback className="text-xs">{getInitials(r.student.name || "?")}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <button type="button" onClick={onOpen} className="block max-w-full truncate text-left text-sm font-semibold hover:text-brand-orange hover:underline">
            {r.student.name}
          </button>
          <p className="truncate text-xs text-muted-foreground">{r.student.email}</p>
          <button type="button" onClick={onOpen} className="mt-0.5 text-[11px] font-semibold text-brand hover:underline">
            View details
          </button>
        </div>
      </div>
      <div className="min-w-0 text-sm">
        <Link href={`/courses/${encodeURIComponent(r.course.slug)}`} className="block truncate hover:underline" title={r.course.title}>
          {r.course.title}
        </Link>
        {r.payment_status !== "paid" ? (
          <span className="text-xs font-medium text-warning">Payment {r.payment_status === "failed" ? "failed" : "pending"}</span>
        ) : r.status === "canceled" ? (
          <span className="text-xs font-medium text-destructive">Cancelled</span>
        ) : null}
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {r.completed_lessons}/{r.total_lessons} lessons
          </span>
          <span className={cn("font-semibold", done ? "text-success" : "text-foreground")}>{done ? "Completed" : `${r.percent}%`}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full rounded-full", done ? "bg-success" : "bg-brand")} style={{ width: `${done ? 100 : r.percent}%` }} />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        <span className="lg:hidden">Enrolled </span>
        {formatDate(r.enrolled_at)}
      </p>
      <p className="text-xs text-muted-foreground">
        <span className="lg:hidden">Last active </span>
        {r.last_activity_at ? timeAgo(r.last_activity_at) : "—"}
      </p>
    </li>
  );
}
