"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Award, Flag, Layers, Play } from "lucide-react";
import { learningPathsApi, type LearningPath } from "@/services/api/student-features";
import { useAuthStore } from "@/store/auth-store";
import { cn } from "@/lib/utils";
import { categoryIcon } from "@/lib/category-display";
import { Container, Eyebrow, LbButton, Reveal } from "./lb-ui";

/*
 * A64 — "Learn step by step" (the learning-path branch diagram of the old home page, in the Laambad brand):
 * Start here → one branch per learning path → first course → last course → Certificate. The lines grow while the
 * section scrolls into view; the chips filter one path and the button opens it. A65: only the real published paths
 * (up to 4; the section hides when there are none) — every step links to its course. Phones/tablets get a vertical list.
 */

const VB_W = 1200;
const X = { start: 100, branch: 350, a: 612, b: 868, end: 1102 };
/** Diagram height follows the number of paths (1 path = one straight line, no empty space). */
const HEIGHT: Record<number, number> = { 1: 190, 2: 330, 3: 500, 4: 600 };
const rowYs = (n: number, h: number) => Array.from({ length: n }, (_, i) => ((i + 0.5) * h) / n);
const MAX_ROWS = 4;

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

type Row = {
  id: string;
  title: string;
  sub: string;
  icon: ReactNode;
  href: string | null;
  a: Step;
  b: Step;
};
type Step = { title: string; sub: string; href: string | null };

const ic = "h-[17px] w-[17px]";

/** The icon of the subject the path is about (same icons as the course categories). */
function PathIcon({ title }: { title: string }) {
  const Icon = categoryIcon(title);
  return <Icon className={ic} />;
}

function pathRow(p: LearningPath): Row {
  const cs = [...(p.courses ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const first = cs[0];
  const last = cs.length > 1 ? cs[cs.length - 1] : null;
  const count = p.course_count || cs.length;
  return {
    id: p.id,
    title: p.title,
    sub: `${count} ${count === 1 ? "course" : "courses"}`,
    icon: <PathIcon title={p.title} />,
    href: `/learning-paths/${encodeURIComponent(p.slug)}`,
    a: first
      ? { title: first.title, sub: cs.length > 1 ? "Course 1 · start" : "The course", href: `/courses/${encodeURIComponent(first.slug)}` }
      : { title: "First course", sub: "Coming soon", href: null },
    b: last
      ? { title: last.title, sub: `Course ${cs.length} · finish`, href: `/courses/${encodeURIComponent(last.slug)}` }
      : { title: "Finish the path", sub: "Earn the certificate", href: null },
  };
}

/** A pill on the diagram (start / step / certificate). */
function Pill({ big, icon, title, sub, branch }: { big?: boolean; icon: ReactNode; title: string; sub: string; branch?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 whitespace-nowrap rounded-full border transition-colors",
        big ? "max-w-[230px]" : "max-w-[200px]",
        big
          ? "border-lb-orange bg-lb-orange py-3 pl-3 pr-[18px] shadow-[0_14px_30px_-12px_rgba(255,143,0,0.6)]"
          : branch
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

function Node({
  x,
  y,
  h,
  v,
  dim,
  href,
  children,
}: {
  x: number;
  y: number;
  h: number;
  v: number;
  dim?: boolean;
  href?: string | null;
  children: ReactNode;
}) {
  const style: CSSProperties = {
    left: pct(x, VB_W),
    top: pct(y, h),
    transform: `translate(-50%, -50%) scale(${(0.6 + 0.4 * v).toFixed(3)})`,
    opacity: v * (dim ? 0.3 : 1),
  };
  return (
    <div className="absolute transition-[opacity,transform] duration-[400ms]" style={style}>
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

/** Phones / tablets: the same route as a vertical list. */
function RouteList({ rows, track, onPick }: { rows: Row[]; track: number; onPick: (i: number) => void }) {
  const shown = rows.map((r, i) => ({ r, i })).filter(({ i }) => track === -1 || track === i);
  return (
    <div className="flex flex-col gap-3">
      <div className="self-start">
        <Pill big icon={<Play className="ml-0.5 h-5 w-5 fill-current" />} title="Start here" sub="Pick your path" />
      </div>
      <div className="ml-[34px] flex flex-col gap-3 border-l-2 border-dashed border-lb-orange/50 pl-5">
        {shown.map(({ r, i }) => (
          <div key={r.id} className="rounded-2xl border border-white/10 p-4" style={{ backgroundColor: NODE_BG }}>
            <button type="button" onClick={() => onPick(track === i ? -1 : i)} aria-pressed={track === i} className="flex w-full items-center gap-3 text-left">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lb-orange/[0.16] text-lb-orange">{r.icon}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px] font-bold text-white">{r.title}</span>
                <span className="truncate text-xs text-white/60">{r.sub}</span>
              </span>
            </button>
            <ol className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
              {[
                { icon: <Layers className="h-4 w-4" />, ...r.a },
                { icon: <Flag className="h-4 w-4" />, ...r.b },
              ].map((st, k) => {
                const body = (
                  <>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-lb-orange text-[13px] font-bold text-lb-navy">{k + 1}</span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-semibold text-white">{st.title}</span>
                      <span className="truncate text-xs text-white/60">{st.sub}</span>
                    </span>
                    <span className="text-lb-orange">{st.icon}</span>
                  </>
                );
                const cls = "flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5";
                return (
                  <li key={k}>
                    {st.href ? (
                      <Link href={st.href} className={cn(cls, "transition-colors hover:bg-white/[0.08]")}>
                        {body}
                      </Link>
                    ) : (
                      <div className={cls}>{body}</div>
                    )}
                  </li>
                );
              })}
            </ol>
            {r.href ? (
              <Link href={r.href} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-lb-orange hover:underline">
                Open this path <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            ) : null}
          </div>
        ))}
      </div>
      <div className="self-start">
        <Pill big icon={<Award className="h-5 w-5" />} title="Certificate" sub="Job-ready skill" />
      </div>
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
  const rows = (paths.data ?? []).slice(0, MAX_ROWS).map(pathRow);
  const more = Math.max(0, (paths.data?.length ?? 0) - rows.length);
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

  // only real, published learning paths — nothing to show yet: no section
  if (!rows.length) return null;

  const VB_H = HEIGHT[rows.length] ?? 500;
  const MID = VB_H / 2;
  const ys = rowYs(rows.length, VB_H);
  const seg = (a: number, b: number) => clamp01((L - a) / (b - a));
  const sg = [seg(0, 0.25), seg(0.25, 0.5), seg(0.5, 0.72), seg(0.72, 0.92)];
  const dim = (i: number) => track !== -1 && track !== i;
  const legs = (y: number) => [curve(X.start, MID, X.branch, y), curve(X.branch, y, X.a, y), curve(X.a, y, X.b, y), curve(X.b, y, X.end, MID)];
  const picked = track >= 0 ? rows[track] : null;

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
                Courses in the right order, from your first lesson to a real, job-ready skill. Pick a path to see its route — every step opens its course.
              </p>
            </div>
            {rows.length > 1 ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a path">
                {[{ id: "all", title: "All paths" }, ...rows].map((r, j) => {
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
                      {r.title}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </Reveal>

          {/* desktop: the branch diagram */}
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

              <Node x={X.start} y={MID} h={VB_H} v={Math.min(1, L / 0.06)}>
                <Pill big icon={<Play className="ml-0.5 h-5 w-5 fill-current" />} title="Start here" sub="Pick your path" />
              </Node>
              {rows.map((r, i) => (
                <div key={r.id}>
                  <button
                    type="button"
                    onClick={() => setTrack(track === i ? -1 : i)}
                    aria-pressed={track === i}
                    aria-label={`Show the ${r.title} path`}
                    className="absolute z-[2] block rounded-full transition-[opacity,transform] duration-[400ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange"
                    style={{
                      left: pct(X.branch, VB_W),
                      top: pct(ys[i], VB_H),
                      transform: `translate(-50%, -50%) scale(${(0.6 + 0.4 * seg(0.2, 0.3)).toFixed(3)})`,
                      opacity: seg(0.2, 0.3) * (dim(i) ? 0.3 : 1),
                    }}
                  >
                    <Pill branch icon={r.icon} title={r.title} sub={r.sub} />
                  </button>
                  <Node x={X.a} y={ys[i]} h={VB_H} v={seg(0.45, 0.55)} dim={dim(i)} href={r.a.href}>
                    <Pill icon={<Layers className={ic} />} title={r.a.title} sub={r.a.sub} />
                  </Node>
                  <Node x={X.b} y={ys[i]} h={VB_H} v={seg(0.67, 0.77)} dim={dim(i)} href={r.b.href}>
                    <Pill icon={<Flag className={ic} />} title={r.b.title} sub={r.b.sub} />
                  </Node>
                </div>
              ))}
              <Node x={X.end} y={MID} h={VB_H} v={seg(0.88, 1)}>
                <Pill big icon={<Award className="h-5 w-5" />} title="Certificate" sub="Job-ready skill" />
              </Node>
            </div>
          </div>

          {/* phones / tablets: a vertical route */}
          <div className="lg:hidden">
            <RouteList rows={rows} track={track} onPick={setTrack} />
          </div>

          <div className="mt-6 flex justify-center border-t border-white/10 pt-7">
            <LbButton href={picked?.href ?? "/learning-paths"} className="max-w-full truncate px-6">
              {picked?.href ? `Open ${picked.title}` : more ? `Explore all ${rows.length + more} learning paths` : "Explore all learning paths"}
            </LbButton>
          </div>
        </div>
      </Container>
    </section>
  );
}
