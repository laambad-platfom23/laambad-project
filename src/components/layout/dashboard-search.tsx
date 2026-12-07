"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BookMarked, BookOpen, CornerDownLeft, GraduationCap, Library, Loader2, PlayCircle, Search, UserRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { dashboardApi } from "@/services/api/dashboard";
import { coursesApi } from "@/services/api/courses";
import { booksApi } from "@/services/api/student-features";
import { usersApi } from "@/services/api/users";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser, isStaffUser } from "@/lib/auth-routing";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { dashboardNavFor } from "@/components/layout/sidebar";
import { cn } from "@/lib/utils";
import type { Course } from "@/types";

type Hit = {
  key: string;
  group: string;
  title: string;
  sub?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
};

/** "Cilmi-baadhis" = "cilmi baadhis"; case and accents do not matter, every word must appear. */
const norm = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const matches = (text: string, words: string[]) => {
  const t = norm(text);
  return words.every((w) => t.includes(w));
};

async function allPublicCourses(): Promise<Course[]> {
  const out: Course[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await coursesApi.publicList(page, 100);
    out.push(...r.data.data);
    if (r.data.data.length < 100 || out.length >= r.data.total) break;
  }
  return out;
}

/**
 * Phase 2: the search box of the dashboard header — dashboard pages, my courses, the catalog and books
 * (staff: the courses they manage; admins: users too). ↑ ↓ to move, Enter to open, Esc to close, Ctrl K to focus.
 */
export function DashboardSearch({ className }: { className?: string } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const staff = !!user && isStaffUser(user);
  const admin = !!user && isAdminUser(user);
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false); // load the lists only once the box was used
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  // phones: the box is narrow, a short hint fits
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 180);
    return () => clearTimeout(t);
  }, [q]);
  // close after navigating
  useEffect(() => {
    setOpen(false);
    setQ("");
  }, [pathname]);
  // click outside closes; Ctrl/⌘ K focuses
  useEffect(() => {
    const down = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
        setUsed(true);
      }
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, []);

  const words = useMemo(() => norm(term).split(" ").filter(Boolean), [term]);
  const searching = words.length > 0 && term.length >= 2;

  const overview = useQuery({
    queryKey: ["dashboard-overview", user?.id ?? ""],
    queryFn: () => dashboardApi.overview().then((r) => r.data),
    enabled: used && !!user && !staff,
    staleTime: 60_000,
  });
  const catalog = useQuery({
    queryKey: ["search-public-courses"],
    queryFn: allPublicCourses,
    enabled: used && searching,
    staleTime: 5 * 60_000,
  });
  const books = useQuery({
    queryKey: ["search-books"],
    queryFn: () => booksApi.list().then((r) => r.data),
    enabled: used && searching,
    staleTime: 5 * 60_000,
  });
  const managed = useQuery({
    queryKey: ["search-managed-courses", term, admin],
    queryFn: () => coursesApi.list(1, 6, !admin, { q: term }).then((r) => r.data.data),
    enabled: used && searching && staff,
    staleTime: 30_000,
  });
  const people = useQuery({
    queryKey: ["search-users", term],
    queryFn: () => usersApi.list(1, 5, { q: term }).then((r) => r.data.data),
    enabled: used && searching && admin,
    staleTime: 30_000,
  });

  const hits = useMemo<Hit[]>(() => {
    if (!searching) return [];
    const out: Hit[] = [];
    const pages = dashboardNavFor(user).filter((n) => matches(n.label, words)).slice(0, 5);
    for (const n of pages) out.push({ key: `p:${n.href}`, group: "Pages", title: n.label, href: n.href, icon: n.icon });

    const mine = new Set<string>();
    for (const c of overview.data?.courses ?? []) {
      mine.add(c.course_id);
      if (!matches(decodeHtmlEntities(c.course_title), words)) continue;
      if (out.filter((h) => h.group === "My courses").length >= 5) continue;
      const paid = c.payment_status === "paid";
      out.push({
        key: `m:${c.course_id}`,
        group: "My courses",
        title: decodeHtmlEntities(c.course_title),
        sub: paid ? `${Math.round(c.completion_percent ?? 0)}% done · continue learning` : "Waiting for payment approval",
        href: paid ? `/learn/${encodeURIComponent(c.course_slug)}` : `/courses/${encodeURIComponent(c.course_slug)}`,
        icon: PlayCircle,
      });
    }
    if (staff) {
      for (const c of managed.data ?? []) {
        out.push({
          key: `s:${c.id}`,
          group: admin ? "Courses" : "Your courses",
          title: decodeHtmlEntities(c.title),
          sub: `${c.status ?? ""} · open the Course Builder`,
          href: `/dashboard/courses/${c.id}/builder`,
          icon: BookOpen,
        });
      }
    }
    let n = 0;
    for (const c of catalog.data ?? []) {
      if (n >= 5) break;
      if (mine.has(c.id) || !matches(`${decodeHtmlEntities(c.title)} ${c.instructor_name ?? ""}`, words)) continue;
      n++;
      out.push({
        key: `c:${c.id}`,
        group: "Catalog",
        title: decodeHtmlEntities(c.title),
        sub: c.instructor_name ? `by ${c.instructor_name}` : "Course",
        href: `/courses/${encodeURIComponent(c.slug)}`,
        icon: GraduationCap,
      });
    }
    n = 0;
    for (const b of books.data ?? []) {
      if (n >= 5) break;
      if (!matches(`${b.title} ${b.author ?? ""}`, words)) continue;
      n++;
      out.push({
        key: `b:${b.id}`,
        group: "E-Books",
        title: b.title,
        sub: b.owned ? "In your library · read" : b.author ? `by ${b.author}` : "Book",
        href: b.owned ? `/books/${encodeURIComponent(b.slug)}/read` : `/books/${encodeURIComponent(b.slug)}`,
        icon: BookMarked,
      });
    }
    for (const u of people.data ?? []) {
      out.push({
        key: `u:${u.id}`,
        group: "Users",
        title: u.name || u.email,
        sub: `${u.email} · ${u.role}`,
        href: `/dashboard/users?q=${encodeURIComponent(u.email)}`,
        icon: UserRound,
      });
    }
    out.push({
      key: "all",
      group: "",
      title: `Search the catalog for “${term}”`,
      href: `/courses?q=${encodeURIComponent(term)}`,
      icon: Library,
    });
    return out;
  }, [searching, words, term, user, staff, admin, overview.data, managed.data, catalog.data, books.data, people.data]);

  useEffect(() => setActive(0), [term]);

  const loading = searching && (catalog.isLoading || books.isLoading || (staff && managed.isLoading) || (admin && people.isLoading) || (!staff && overview.isLoading));
  const go = (h: Hit | undefined) => {
    if (!h) return;
    setOpen(false);
    inputRef.current?.blur();
    router.push(h.href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(hits.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (hits.length) go(hits[Math.min(active, hits.length - 1)]);
      else if (q.trim()) go({ key: "all", group: "", title: "", href: `/courses?q=${encodeURIComponent(q.trim())}`, icon: Library });
    }
  };

  // keep the highlighted row visible while moving with the arrow keys
  const listRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-hit="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  let lastGroup = "";
  return (
    <div ref={boxRef} className={cn("relative min-w-0 max-w-md flex-1", className)}>
      <Search className="pointer-events-none absolute left-[15px] top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-lb-soft" />
      <Input
        ref={inputRef}
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setUsed(true);
        }}
        onFocus={() => {
          setOpen(true);
          setUsed(true);
        }}
        onKeyDown={onKeyDown}
        placeholder={!wide ? "Search…" : admin ? "Search pages, courses, users…" : staff ? "Search pages, your courses, books…" : "Search courses, books, pages…"}
        aria-label="Search"
        aria-expanded={open && searching}
        aria-controls="dashboard-search-results"
        role="combobox"
        autoComplete="off"
        className={cn(
          "h-[42px] rounded-xl border border-lb-line bg-lb-subtle pl-[42px] text-sm text-lb-ink shadow-none sm:pr-14",
          "placeholder:text-lb-soft",
          "focus-visible:border-lb-orange/60 focus-visible:bg-lb-card focus-visible:ring-2 focus-visible:ring-lb-orange/30 focus-visible:ring-offset-0",
          "[&::-webkit-search-cancel-button]:hidden",
        )}
      />
      <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-md border border-lb-line bg-lb-card px-1.5 py-0.5 text-[11px] font-semibold text-lb-soft sm:block">
        Ctrl K
      </kbd>

      {open && (searching || q.trim().length > 0) ? (
        <div
          id="dashboard-search-results"
          ref={listRef}
          role="listbox"
          className={cn(
            "z-50 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl",
            "fixed inset-x-3 top-[4.25rem] max-h-[70vh]",
            "sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-2 sm:w-[min(560px,calc(100vw-2rem))]",
          )}
        >
          {!searching ? (
            <p className="px-3 py-4 text-sm text-muted-foreground">Type at least 2 letters…</p>
          ) : (
            <>
              {hits.map((h, i) => {
                const header = h.group && h.group !== lastGroup ? h.group : null;
                lastGroup = h.group || lastGroup;
                return (
                  <div key={h.key}>
                    {header ? (
                      <p className="px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{header}</p>
                    ) : h.key === "all" ? (
                      <div className="my-1 border-t" />
                    ) : null}
                    <button
                      type="button"
                      role="option"
                      aria-selected={i === active}
                      data-hit={i}
                      onMouseMove={() => active !== i && setActive(i)}
                      onClick={() => go(h)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left",
                        i === active ? "bg-accent text-accent-foreground" : "hover:bg-muted",
                      )}
                    >
                      <h.icon className="h-4 w-4 shrink-0 text-brand" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{h.title}</span>
                        {h.sub ? <span className="block truncate text-xs text-muted-foreground">{h.sub}</span> : null}
                      </span>
                      {i === active ? <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /> : null}
                    </button>
                  </div>
                );
              })}
              {loading ? (
                <p className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…
                </p>
              ) : hits.length <= 1 ? (
                <p className="px-3 pb-1 pt-2 text-xs text-muted-foreground">Nothing found in your dashboard.</p>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
