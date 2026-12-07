"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Award, Flag, Layers, Play } from "lucide-react";
import type { Course } from "@/types";
import { coursesApi } from "@/services/api/courses";
import { learningPathsApi, type LearningPath } from "@/services/api/student-features";
import { useAuthStore } from "@/store/auth-store";
import { cn } from "@/lib/utils";
import { NON_SUBJECT_SLUGS, categoryIcon, shortCategoryLabel } from "@/lib/category-display";
import { Container, Eyebrow, LbButton, Reveal } from "./lb-ui";

/*
 * A64/A66 — "Learn step by step" (the learning-path branch diagram, in the Laambad brand): always 3 routes × 3 real
 * courses = 9 courses, between "Start here" and "Certificate". A route is a published learning path with 3+ courses
 * (its first 3 courses, in order) or, to fill the 3 rows, a course category with its 3 most popular courses (beginner
 * first). Every course opens its page; the chips filter one route and the button opens it (path page / category).
 * The lines grow while the section scrolls into view. Phones/tablets get the same routes as a vertical list.
 */

const ROWS = 3;
const STEPS = 3;
const VB_W = 1200;
const VB_H = 500;
const MID = VB_H / 2;
const X = { start: 92, s1: 322, s2: 600, s3: 878, end: 1108 };
const YS = [83, 250, 417];

/** Brand colours on the navy card (no gradients) */
const NODE_BG = "#132B4D";
const LINE_IDLE = "rgba(255,255,255,0.10)";
const LINE_ON = "#FF8F00";
const LINE_PULSE = "#FFD08A";

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
};
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`;
const ic = "h-[17px] w-[17px]";

type Step = { id: string; title: string; sub: string; href: string };
type Row = { id: string; label: string; kind: "path" | "category"; icon: ReactNode; href: string; steps: Step[] };

const LEVEL_RANK: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const levelRank = (l?: string | null) => LEVEL_RANK[(l ?? "").toLowerCase()] ?? 1;
/** "beginner" → "Beginner"; "all_levels" and unknown values → nothing */
const levelLabel = (l?: string | null) => {
  const k = (l ?? "").toLowerCase();
  return k in LEVEL_RANK ? k[0].toUpperCase() + k.slice(1) : "";
};
const courseHref = (slug: string) => `/courses/${encodeURIComponent(slug)}`;

function RowIcon({ name }: { name: string }) {
  const Icon = categoryIcon(name);
  return <Icon className={ic} />;
}

function pathRow(p: LearningPath): Row | null {
  const cs = [...(p.courses ?? [])].sort((a, b) => a.sort_order - b.sort_order).slice(0, STEPS);
  if (cs.length < STEPS) return null;
  return {
    id: `path-${p.id}`,
    label: p.title,
    kind: "path",
    icon: <RowIcon name={p.title} />,
    href: `/learning-paths/${encodeURIComponent(p.slug)}`,
    steps: cs.map((c, k) => ({
      id: c.id,
      title: c.title,
      sub: k === 0 ? shortCategoryLabel(p.title, 22) : `Step ${k + 1}${levelLabel(c.level) ? ` · ${levelLabel(c.level)}` : ""}`,
      href: courseHref(c.slug),
    })),
  };
}

/** Categories with 3+ popular courses → one route each (beginner → advanced, then by popularity). */
function categoryRows(courses: Course[], skip: Set<string>): Row[] {
  const groups = new Map<string, { name: string; slug: string; list: Course[] }>();
  for (const c of courses) {
    const cat = c.category;
    if (!cat?.id || skip.has(c.id) || NON_SUBJECT_SLUGS.has(cat.slug)) continue;
    const g = groups.get(cat.id) ?? { name: cat.name, slug: cat.slug, list: [] };
    g.list.push(c);
    groups.set(cat.id, g);
  }
  return [...groups.entries()]
    .filter(([, g]) => g.list.length >= STEPS)
    .sort((a, b) => b[1].list.length - a[1].list.length)
    .map(([id, g]) => {
      const picked = g.list.slice(0, STEPS).sort((a, b) => levelRank(a.level) - levelRank(b.level));
      return {
        id: `cat-${id}`,
        label: g.name,
        kind: "category" as const,
        icon: <RowIcon name={g.name} />,
        href: `/courses?category=${encodeURIComponent(g.slug)}`,
        steps: picked.map((c, k) => ({
          id: c.id,
          title: c.title,
          sub: k === 0 ? shortCategoryLabel(g.name, 22) : `Step ${k + 1}${c.instructor_name ? ` · ${c.instructor_name}` : ""}`,
          href: courseHref(c.slug),
        })),
      };
    });
}

/** A pill on the diagram (start / course / certificate). */
function Pill({ big, icon, title, sub, first, wide }: { big?: boolean; icon: ReactNode; title: string; sub: string; first?: boolean; wide?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 whitespace-nowrap rounded-full border transition-colors",
        big ? "max-w-[230px]" : wide ? "w-[min(260px,72vw)]" : "max-w-[184px] xl:max-w-[200px]",
        big
          ? "border-lb-orange bg-lb-orange py-3 pl-3 pr-[18px] shadow-[0_14px_30px_-12px_rgba(255,143,0,0.6)]"
          : first
            ? "border-lb-orange/80 py-2.5 pl-2.5 pr-4"
            : "border-white/10 py-2.5 pl-2.5 pr-4",
      )}
      style={big ? undefined : { backgroundColor: NODE_BG }}
      title={`${title} — ${sub}`}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full",
          big ? "h-11 w-11 bg-lb-navy text-lb-orange" : "h-9 w-9 bg-lb-orange/[0.16] text-lb-orange",
        )}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-col text-left">
        <span className={cn("truncate font-bold", big ? "text-base text-lb-navy" : "text-sm text-white")}>{title}</span>
        <span className={cn("truncate text-xs", big ? "font-medium text-lb-navy/75" : "text-white/60")}>{sub}</span>
      </span>
    </div>
  );
}

function Node({ x, y, v, dim, href, children }: { x: number; y: number; v: number; dim?: boolean; href?: string; children: ReactNode }) {
  const style: CSSProperties = {
    left: pct(x, VB_W),
    top: pct(y, VB_H),
    transform: `translate(-50%, -50%) scale(${(0.6 + 0.4 * v).toFixed(3)})`,
    opacity: v * (dim ? 0.3 : 1),
  };
  return (
    <div className="absolute z-[2] transition-[opacity,transform] duration-[400ms]" style={style}>
      {href ? (
        <Link
          href={href}
          className="block rounded-full transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange hover:[&>div]:border-lb-orange/70"
        >
          {children}
        </Link>
      ) : (
        children
      )}
    </div>
  );
}

const stepIcon = (k: number, cls: string) => (k === 0 ? null : k === STEPS - 1 ? <Flag className={cls} /> : <Layers className={cls} />);

/*
 * Phones / tablets (A67): the same flow as the desktop diagram, top to bottom — Start here → the 3 courses of the chosen
 * route (zig-zag, joined by curved orange lines with the running light) → Certificate.
 */
const M_ROW = 92;
const M_XS = [50, 40, 60, 40, 50];

function MobileFlow({ row, sg, L }: { row: Row; sg: number[]; L: number }) {
  const H = M_ROW * 5;
  const ys = M_XS.map((_, i) => M_ROW / 2 + i * M_ROW);
  const legs = M_XS.slice(0, -1).map((x, i) => {
    const y1 = ys[i];
    const y2 = ys[i + 1];
    const my = (y1 + y2) / 2;
    return `M${x} ${y1} C${x} ${my}, ${M_XS[i + 1]} ${my}, ${M_XS[i + 1]} ${y2}`;
  });
  const nodes: { key: string; x: number; y: number; href?: string; pill: ReactNode }[] = [
    { key: "start", x: M_XS[0], y: ys[0], pill: <Pill big icon={<Play className="ml-0.5 h-5 w-5 fill-current" />} title="Start here" sub="Pick your route" /> },
    ...row.steps.map((st, k) => ({
      key: st.id,
      x: M_XS[k + 1],
      y: ys[k + 1],
      href: st.href,
      pill: <Pill wide first={k === 0} icon={k === 0 ? row.icon : stepIcon(k, ic)} title={st.title} sub={st.sub} />,
    })),
    { key: "end", x: M_XS[4], y: ys[4], pill: <Pill big icon={<Award className="h-5 w-5" />} title="Certificate" sub="Job-ready skill" /> },
  ];
  return (
    <div className="relative mx-auto w-full max-w-[420px]" style={{ height: H }}>
      <svg aria-hidden viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" fill="none" className="absolute inset-0 h-full w-full">
        {legs.map((d, k) => (
          <path key={`bg-${k}`} d={d} stroke={LINE_IDLE} strokeWidth={2} vectorEffect="non-scaling-stroke" />
        ))}
        {legs.map((d, k) => (
          <path
            key={`on-${k}`}
            d={d}
            pathLength={100}
            stroke={LINE_ON}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={100}
            strokeDashoffset={(100 - 100 * sg[k]).toFixed(1)}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {L > 0.95
          ? legs.map((d, k) => (
              <path
                key={`pulse-${k}`}
                d={d}
                pathLength={100}
                stroke={LINE_PULSE}
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray="6 94"
                vectorEffect="non-scaling-stroke"
                className="lb-path-pulse"
                style={{ animationDelay: `${k * 0.35}s` }}
              />
            ))
          : null}
      </svg>
      {nodes.map((n) => {
        const style: CSSProperties = { left: `${n.x}%`, top: n.y, transform: "translate(-50%, -50%)" };
        return n.href ? (
          <Link
            key={n.key}
            href={n.href}
            className="absolute z-[2] block rounded-full transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange"
            style={style}
          >
            {n.pill}
          </Link>
        ) : (
          <div key={n.key} className="absolute z-[2]" style={style}>
            {n.pill}
          </div>
        );
      })}
    </div>
  );
}

export function LbLearningPaths() {
  const user = useAuthStore((s) => s.user);
  const paths = useQuery({
    queryKey: ["public-paths", user?.id ?? "guest"],
    queryFn: () => learningPathsApi.list().then((r) => r.data.filter((p) => p.status === "published")),
    staleTime: 5 * 60_000,
  });
  const courses = useQuery({
    queryKey: ["public-courses", "home-routes"],
    queryFn: () => coursesApi.publicList(1, 100, "popular").then((r) => r.data.data),
    staleTime: 5 * 60_000,
  });

  const rows = useMemo(() => {
    const fromPaths = (paths.data ?? []).map(pathRow).filter((r): r is Row => !!r).slice(0, ROWS);
    const used = new Set(fromPaths.flatMap((r) => r.steps.map((s) => s.id)));
    const fill = categoryRows(courses.data ?? [], used);
    return [...fromPaths, ...fill].slice(0, ROWS);
  }, [paths.data, courses.data]);

  const boxRef = useRef<HTMLDivElement>(null);
  const [L, setL] = useState(0);
  const [track, setTrack] = useState<number>(-1);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setL(1);
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight || 800;
      const q = el.getBoundingClientRect();
      const next = clamp01(1 - (q.top - vh * 0.35) / (vh * 0.6));
      setL((prev) => (Math.abs(prev - next) > 0.004 ? next : prev));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [rows.length]);

  useEffect(() => {
    if (track >= rows.length) setTrack(-1);
  }, [rows.length, track]);

  // only real courses — nothing to show yet: no section
  if (!rows.length) return null;

  // rows are centred on the middle line when there are fewer than 3
  const ys = rows.length === ROWS ? YS : rows.length === 2 ? [167, 333] : [MID];
  const seg = (a: number, b: number) => clamp01((L - a) / (b - a));
  const sg = [seg(0, 0.25), seg(0.25, 0.5), seg(0.5, 0.72), seg(0.72, 0.92)];
  const dim = (i: number) => track !== -1 && track !== i;
  const legs = (y: number) => [curve(X.start, MID, X.s1, y), curve(X.s1, y, X.s2, y), curve(X.s2, y, X.s3, y), curve(X.s3, y, X.end, MID)];
  const picked = track >= 0 ? rows[track] : null;
  /** phones show one route at a time (the first until one is picked) */
  const mIdx = track >= 0 && track < rows.length ? track : 0;
  const stepX = [X.s1, X.s2, X.s3];
  const stepAt = [
    [0.2, 0.3],
    [0.45, 0.55],
    [0.67, 0.77],
  ];

  return (
    <section id="learning-paths" className="scroll-mt-24 py-14 sm:py-16 lg:py-20">
      <Container>
        <div ref={boxRef} className="relative overflow-hidden rounded-[28px] bg-lb-navy px-5 pb-8 pt-9 text-white ring-1 ring-white/[0.06] sm:px-9 sm:pb-10 sm:pt-11">
          <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-5">
            <div className="flex max-w-[580px] flex-col items-start gap-3">
              <Eyebrow>Learning paths</Eyebrow>
              <h2 className="m-0 text-[clamp(1.875rem,1.35rem+2vw,2.75rem)] font-bold leading-[1.12] tracking-[-0.02em] text-white">
                Learn step by step — <span className="text-lb-orange">grow your skill</span>
              </h2>
              <p className="m-0 text-base leading-[26px] text-white/70 sm:text-[17px]">
                Courses in the right order, from your first lesson to a real, job-ready skill. Pick a route — every step opens its course.
              </p>
            </div>
            {rows.length > 1 ? (
              <div className="hidden flex-wrap gap-2 lg:flex" role="group" aria-label="Choose a route">
                {[{ id: "all", label: "All routes" }, ...rows].map((r, j) => {
                  const i = j - 1;
                  const on = track === i;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setTrack(i)}
                      className={cn(
                        "max-w-[220px] truncate rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange",
                        on ? "border-lb-orange bg-lb-orange text-lb-navy" : "border-white/20 bg-transparent text-white hover:border-white/40 hover:bg-white/10",
                      )}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </Reveal>

          {/* desktop: the branch diagram, 3 routes × 3 courses */}
          <div className="relative hidden lg:block">
            <div className="relative" style={{ aspectRatio: `${VB_W} / ${VB_H}` }}>
              <svg aria-hidden viewBox={`0 0 ${VB_W} ${VB_H}`} fill="none" className="absolute inset-0 h-full w-full">
                {ys.map((y) => legs(y).map((d, k) => <path key={`bg-${y}-${k}`} d={d} stroke={LINE_IDLE} strokeWidth={2} />))}
                {ys.map((y, i) =>
                  legs(y).map((d, k) => (
                    <path
                      key={`on-${y}-${k}`}
                      d={d}
                      pathLength={100}
                      stroke={LINE_ON}
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeDasharray={100}
                      strokeDashoffset={(100 - 100 * sg[k]).toFixed(1)}
                      opacity={dim(i) ? 0.18 : 1}
                    />
                  )),
                )}
                {L > 0.95
                  ? ys.map((y, i) =>
                      dim(i)
                        ? null
                        : legs(y).map((d, k) => (
                            <path
                              key={`pulse-${y}-${k}`}
                              d={d}
                              pathLength={100}
                              stroke={LINE_PULSE}
                              strokeWidth={3}
                              strokeLinecap="round"
                              strokeDasharray="4 96"
                              className="lb-path-pulse"
                              style={{ animationDelay: `${i * 0.5}s` }}
                            />
                          )),
                    )
                  : null}
              </svg>

              <Node x={X.start} y={MID} v={Math.min(1, L / 0.06)}>
                <Pill big icon={<Play className="ml-0.5 h-5 w-5 fill-current" />} title="Start here" sub="Pick your route" />
              </Node>
              {rows.map((r, i) =>
                r.steps.map((st, k) => (
                  <Node key={`${r.id}-${st.id}`} x={stepX[k]} y={ys[i]} v={seg(stepAt[k][0], stepAt[k][1])} dim={dim(i)} href={st.href}>
                    <Pill first={k === 0} icon={k === 0 ? r.icon : stepIcon(k, ic)} title={st.title} sub={st.sub} />
                  </Node>
                )),
              )}
              <Node x={X.end} y={MID} v={seg(0.88, 1)}>
                <Pill big icon={<Award className="h-5 w-5" />} title="Certificate" sub="Job-ready skill" />
              </Node>
            </div>
          </div>

          {/* phones / tablets: a vertical route */}
          <div className="lg:hidden">
            {rows.length > 1 ? (
              <div className="lb-no-scrollbar -mx-5 mb-5 flex gap-2 overflow-x-auto px-5 sm:-mx-9 sm:px-9" role="group" aria-label="Choose a route">
                {rows.map((r, i) => {
                  const on = mIdx === i;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setTrack(i)}
                      className={cn(
                        "inline-flex max-w-[230px] shrink-0 items-center gap-2 truncate rounded-full border py-2 pl-2 pr-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange",
                        on ? "border-lb-orange bg-lb-orange text-lb-navy" : "border-white/20 text-white hover:bg-white/10",
                      )}
                    >
                      <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold", on ? "bg-lb-navy text-lb-orange" : "bg-white/10 text-white")}>{i + 1}</span>
                      <span className="truncate">{r.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
            <MobileFlow row={rows[mIdx]} sg={sg} L={L} />
          </div>

          <div className="mt-6 hidden justify-center border-t border-white/10 pt-7 lg:flex">
            <LbButton href={picked?.href ?? "/learning-paths"} className="max-w-full truncate px-6">
              <span className="min-w-0 truncate">{picked ? `Open ${picked.label}` : "Explore all learning paths"}</span>
            </LbButton>
          </div>
          <div className="mt-4 flex flex-col items-stretch gap-2.5 border-t border-white/10 pt-6 sm:items-center lg:hidden">
            <LbButton href={rows[mIdx].href} className="max-w-full truncate px-6">
              <span className="min-w-0 truncate">{`Open ${rows[mIdx].label}`}</span>
            </LbButton>
            <Link href="/learning-paths" className="text-center text-sm font-semibold text-white/70 hover:text-lb-orange">
              All learning paths
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
