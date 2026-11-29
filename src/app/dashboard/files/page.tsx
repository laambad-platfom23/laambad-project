"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download, ExternalLink, FileText, FolderOpen, Link2, Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import apiClient from "@/services/api/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser, isStaffUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";

type FileRow = {
  id: string;
  name: string;
  kind: "file" | "link";
  mime: string | null;
  size: number | null;
  source: "builder" | "old_site";
  course: { id: string; title: string; slug: string };
  lesson_title: string | null;
  section_title: string | null;
  download: string | null;
  url: string | null;
  created_at: string | null;
};
type FilesView = {
  courses: { id: string; title: string }[];
  totals: { files: number; links: number; old_site: number };
  page: number;
  page_size: number;
  total: number;
  data: FileRow[];
};

function sizeLabel(n: number | null) {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * A17: Files = one library of every file and link in the courses I teach (admins: every course) — the
 * Course Builder's files and the ones from the old site — with the course and lesson each belongs to.
 * New files are added in the Course Builder, so every file has a place students can find.
 */
export default function FilesPage() {
  const user = useAuthStore((s) => s.user);
  const staff = !!user && isStaffUser(user);
  const admin = isAdminUser(user);
  const [course, setCourse] = useState("all");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [opening, setOpening] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["staff-files", course, q, page],
    queryFn: () =>
      apiClient
        .get<FilesView>("/api/v1/staff/files", { params: { ...(course !== "all" ? { course } : {}), ...(q ? { q } : {}), page } })
        .then((r) => r.data),
    enabled: staff,
    placeholderData: keepPreviousData,
  });

  if (user && !staff) return <p className="py-16 text-center text-muted-foreground">Instructors and admins only.</p>;

  const open = async (f: FileRow) => {
    if (f.url) {
      window.open(f.url, "_blank", "noopener,noreferrer");
      return;
    }
    if (!f.download) return;
    setOpening(f.id);
    try {
      const { data: link } = await apiClient.get<{ url: string }>(f.download);
      window.open(link.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not open the file"));
    } finally {
      setOpening(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <FolderOpen className="h-7 w-7 text-primary" /> Course files
          </h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            Every file and link students get in {admin ? "the courses" : "your courses"}: slides, PDFs, data files. To add one, open the course in the
            Course Builder and attach it to a lesson (or to the whole course) — students then find it under that lesson and in their Resources.
          </p>
        </div>
        {course !== "all" ? (
          <Link
            href={`/dashboard/courses/${course}/builder?step=curriculum`}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" /> Add files to this course
          </Link>
        ) : null}
      </div>

      {data ? (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-muted px-2.5 py-1 font-semibold">{data.totals.files.toLocaleString()} files</span>
          <span className="rounded-full bg-muted px-2.5 py-1 font-semibold">{data.totals.links.toLocaleString()} links</span>
          <span className="rounded-full bg-muted px-2.5 py-1">{data.totals.old_site.toLocaleString()} from the old site</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search a file, lesson or course" className="pl-9" />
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
        <Skeleton className="h-64 rounded-xl" />
      ) : !data?.data.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            <FileText className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            {q || course !== "all" ? "No file matches." : "No course files yet. Add them in the Course Builder, under a lesson."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border bg-card">
            <ul className="divide-y">
              {data.data.map((f) => (
                <li key={`${f.source}-${f.id}`} className="flex items-center gap-3 px-4 py-3">
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", f.kind === "link" ? "bg-primary/10 text-primary" : "bg-brand-soft text-brand")}>
                    {f.kind === "link" ? <Link2 className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{f.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {f.course.title}
                      {f.lesson_title ? ` · ${f.section_title ? `${f.section_title} › ` : ""}${f.lesson_title}` : " · whole course"}
                      {f.size ? ` · ${sizeLabel(f.size)}` : ""}
                      {f.source === "old_site" ? " · old site" : ""}
                    </p>
                  </div>
                  <Link
                    href={`/dashboard/courses/${f.course.id}/builder?step=curriculum`}
                    className="hidden shrink-0 text-xs font-semibold text-brand hover:underline sm:inline"
                  >
                    Course Builder
                  </Link>
                  <button
                    type="button"
                    onClick={() => open(f)}
                    disabled={opening === f.id}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                  >
                    {opening === f.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : f.kind === "link" ? <ExternalLink className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                    Open
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <PaginationBar page={data.page} pageSize={data.page_size} total={data.total} onPage={setPage} noun="files" />
        </div>
      )}
    </div>
  );
}
