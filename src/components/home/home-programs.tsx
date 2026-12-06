"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award, BookOpen, Code2, Layers, Megaphone, PenTool, Play, Route, Star } from "lucide-react";
import { bundleApi } from "@/services/api/course-features";
import { learningPathsApi, type LearningPath } from "@/services/api/student-features";
import { useAuthStore } from "@/store/auth-store";
import { cn } from "@/lib/utils";

function usePublished() {
  const user = useAuthStore((s) => s.user);
  const diplomas = useQuery({
    queryKey: ["public-diplomas", user?.id ?? "guest"],
    queryFn: () => bundleApi.list().then((r) => r.data.filter((b) => b.status === "published")),
    staleTime: 5 * 60_000,
  });
  const paths = useQuery({
    queryKey: ["public-paths", user?.id ?? "guest"],
    queryFn: () => learningPathsApi.list().then((r) => r.data.filter((p) => p.status === "published")),
    staleTime: 5 * 60_000,
  });
  return { diplomas, paths };
}

/** Navy banner: "Several courses, one price" with the diploma names (hidden when there are no diplomas). */
export function HomeDiplomas() {
  const { diplomas } = usePublished();
  const list = (diplomas.data ?? []).slice(0, 4);
  if (!list.length) return null;
  return (
    <section id="diplomas" className="mx-auto max-w-[1240px] scroll-mt-24 px-4 py-12 sm:px-6">
      <div className="relative flex flex-col gap-3.5 overflow-hidden rounded-[26px] bg-[#05203E] p-7 text-white sm:p-9">
        <div className="pointer-events-none absolute -bottom-20 -right-20 h-[260px] w-[260px] rounded-full border-[30px] border-brand-orange/[0.18]" aria-hidden />
        <span className="text-[13px] font-bold tracking-[0.05em] text-[#FF9A7A]">DIPLOMAS</span>
        <h2 className="m-0 text-[clamp(1.75rem,1.4rem+1.2vw,2.125rem)] font-bold leading-[1.15]">Several courses, one price</h2>
        <p className="m-0 max-w-[420px] leading-relaxed text-[#C9D3E0]">
          One payment unlocks a full set of courses — and every course you finish gives you its own certificate.
        </p>
        <div className="relative my-1.5 flex flex-wrap gap-2">
          {list.map((b) => (
            <Link
              key={b.id}
              href={`/diplomas/${encodeURIComponent(b.slug)}`}
              className="rounded-full bg-[#12345A] px-3.5 py-2 text-[13px] font-semibold text-white transition hover:bg-[#1B4673] hover:text-white"
            >
              {b.title}
            </Link>
          ))}
        </div>
        <Link
          href="/diplomas"
          className="relative self-start rounded-full bg-brand-orange px-6 py-3.5 font-bold text-white transition hover:bg-brand-orange-hover hover:text-white"
        >
          View diplomas →
        </Link>
      </div>
    </section>
  );
}

/* ── Learning paths: a branch diagram that grows while it scrolls into view ── */

const VB_W = 1200;
const VB_H = 540;
const X = { start: 100, branch: 390, a: 660, b: 905, end: 1110 };
const MID = VB_H / 2;
const ROWS: Record<number, number[]> = { 1: [MID], 2: [160, 380], 3: [105, 270, 435] };

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
};
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`;

function Node({
  x,
  y,
  v,
  dim,
  big,
  icon,
  title,
  sub,
  className,
}: {
  x: number;
  y: number;
  v: number;
  dim?: boolean;
  big?: boolean;
  icon: ReactNode;
  title: string;
  sub: string;
  className?: string;
}) {
  const style: CSSProperties = {
    left: pct(x, VB_W),
    top: pct(y, VB_H),
    transform: `translate(-50%, -50%) scale(${(0.6 + 0.4 * v).toFixed(3)})`,
    opacity: v * (dim ? 0.3 : 1),
  };
  return (
    <div className={cn("absolute transition-[opacity,transform] duration-[400ms]", className)} style={style}>
      <div
        className={cn(
          "flex max-w-[230px] items-center gap-3 whitespace-nowrap rounded-full border",
          big ? "border-[#1E3F66] bg-brand-orange py-3.5 pl-3.5 pr-[18px]" : "border-[#1E3F66] bg-[#0F3156] py-2.5 pl-2.5 pr-4",
        )}
      >
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full",
            big ? "h-11 w-11 bg-white text-brand-orange" : "h-9 w-9 bg-brand-orange/[0.18] text-[#FF9A7A]",
          )}
        >
          {icon}
        </span>
        <span className="flex min-w-0 flex-col text-left">
          <span className={cn("truncate font-bold text-white", big ? "text-base" : "text-sm")}>{title}</span>
          <span className={cn("truncate text-xs", big ? "text-[#FFE7DF]" : "text-[#A9B8CC]")}>{sub}</span>
        </span>
      </div>
    </div>
  );
}

type Row = {
  id: string;
  title: string;
  sub: string;
  icon: ReactNode;
  href: string | null;
  a: { title: string; sub: string };
  b: { title: string; sub: string };
};

const branchIcon = "h-[17px] w-[17px]";

/** The three branches of the design (shown until at least 3 learning paths are published). */
const SHOWCASE: Row[] = [
  {
    id: "design",
    title: "Design",
    sub: "Graphic & brand",
    icon: <PenTool className={branchIcon} />,
    href: null,
    a: { title: "Illustrator & Photoshop", sub: "4 courses" },
    b: { title: "Branding project", sub: "Portfolio piece" },
  },
  {
    id: "development",
    title: "Development",
    sub: "Web & code",
    icon: <Code2 className={branchIcon} />,
    href: null,
    a: { title: "HTML, CSS & Python", sub: "5 courses" },
    b: { title: "Build a website", sub: "Real project" },
  },
  {
    id: "marketing",
    title: "Marketing",
    sub: "Digital ads",
    icon: <Megaphone className={branchIcon} />,
    href: null,
    a: { title: "Meta & Google Ads", sub: "3 courses" },
    b: { title: "Run a campaign", sub: "Real project" },
  },
];

function pathRow(p: LearningPath): Row {
  const cs = [...(p.courses ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const first = cs[0];
  const last = cs.length > 1 ? cs[cs.length - 1] : null;
  const count = p.course_count || cs.length;
  return {
    id: p.id,
    title: p.title,
    sub: `${count} ${count === 1 ? "course" : "courses"}`,
    icon: <Route className={branchIcon} />,
    href: `/learning-paths/${encodeURIComponent(p.slug)}`,
    a: first ? { title: first.title, sub: "Course 1" } : { title: "First course", sub: "Start learning" },
    b: last ? { title: last.title, sub: `Course ${cs.length}` } : { title: "Complete the path", sub: "All courses done" },
  };
}

export function HomeLearningPaths() {
  const { paths } = usePublished();
  const real = (paths.data ?? []).slice(0, 3).map(pathRow);
  const rows = real.length >= 3 ? real : SHOWCASE;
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
      const next = clamp01(1 - (q.top - vh * 0.1) / (vh * 0.7));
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

  if (!rows.length) return null;

  const ys = ROWS[rows.length];
  const seg = (a: number, b: number) => clamp01((L - a) / (b - a));
  const sg = [seg(0, 0.25), seg(0.25, 0.5), seg(0.5, 0.72), seg(0.72, 0.92)];
  const dim = (i: number) => track !== -1 && track !== i;
  const legs = (y: number) => [
    curve(X.start, MID, X.branch, y),
    curve(X.branch, y, X.a, y),
    curve(X.a, y, X.b, y),
    curve(X.b, y, X.end, MID),
  ];
  const picked = track >= 0 ? rows[track] : null;

  return (
    <section id="learning-paths" className="mx-auto max-w-[1240px] scroll-mt-24 px-4 py-12 sm:px-6">
      <div ref={boxRef} className="relative overflow-hidden rounded-[30px] border border-[#1E3F66] bg-[#05203E] px-5 pb-8 pt-10 text-white sm:px-10 sm:pb-10 sm:pt-12">
        <div className="relative mb-7 flex flex-wrap items-end justify-between gap-5">
          <div className="flex max-w-[560px] flex-col gap-3">
            <span className="text-[13px] font-bold tracking-[0.05em] text-[#FF9A7A]">LEARNING PATHS</span>
            <h2 className="m-0 text-[clamp(2rem,1.4rem+2vw,2.75rem)] font-bold leading-[1.1]">
              Learn step by step — <span className="text-brand-orange">grow your skill</span>
            </h2>
            <p className="m-0 text-[17px] leading-relaxed text-[#C9D3E0]">
              Courses in the right order, from your first lesson to a real, job-ready skill. Pick a branch to see its path.
            </p>
          </div>
          {rows.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a path">
              {[{ title: "All paths" }, ...rows].map((r, j) => {
                const i = j - 1;
                const on = track === i;
                return (
                  <button
                    key={r.title + j}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setTrack(i)}
                    className={cn(
                      "max-w-[220px] truncate rounded-full border px-4 py-2.5 text-sm font-semibold text-white transition-colors",
                      on ? "border-brand-orange bg-brand-orange" : "border-[#2B4566] bg-transparent hover:bg-white/10",
                    )}
                  >
                    {r.title}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <div className="relative overflow-x-auto">
          <div className="relative min-w-[980px]" style={{ aspectRatio: `${VB_W} / ${VB_H}` }}>
            <svg aria-hidden viewBox={`0 0 ${VB_W} ${VB_H}`} fill="none" className="absolute inset-0 h-full w-full">
              {ys.map((y) => legs(y).map((d, k) => <path key={`bg-${y}-${k}`} d={d} stroke="rgba(255,255,255,0.10)" strokeWidth={2} />))}
              {ys.map((y, i) =>
                legs(y).map((d, k) => (
                  <path
                    key={`on-${y}-${k}`}
                    d={d}
                    pathLength={100}
                    stroke="#EC4823"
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
                            stroke="#FFD2C2"
                            strokeWidth={3}
                            strokeLinecap="round"
                            strokeDasharray="4 96"
                            opacity={0.9}
                            className="lb-dash"
                            style={{ animationDelay: `${i * 0.5}s` }}
                          />
                        )),
                  )
                : null}
            </svg>

            <Node
              x={X.start}
              y={MID}
              v={Math.min(1, L / 0.06)}
              big
              icon={<Play className="ml-0.5 h-5 w-5 fill-current" />}
              title="Start here"
              sub="Digital basics"
            />
            {rows.map((r, i) => (
              <div key={r.id}>
                <button
                  type="button"
                  onClick={() => setTrack(track === i ? -1 : i)}
                  aria-pressed={track === i}
                  aria-label={`Show the ${r.title} path`}
                  className="absolute z-[2] block"
                  style={{
                    left: pct(X.branch, VB_W),
                    top: pct(ys[i], VB_H),
                    transform: `translate(-50%, -50%) scale(${(0.6 + 0.4 * seg(0.2, 0.3)).toFixed(3)})`,
                    opacity: seg(0.2, 0.3) * (dim(i) ? 0.3 : 1),
                    transition: "opacity .4s, transform .4s",
                  }}
                >
                  <div className="flex max-w-[230px] items-center gap-3 whitespace-nowrap rounded-full border border-brand-orange/80 bg-[#0F3156] py-2.5 pl-2.5 pr-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-orange/[0.18] text-[#FF9A7A]">
                      {r.icon}
                    </span>
                    <span className="flex min-w-0 flex-col text-left">
                      <span className="truncate text-sm font-bold text-white">{r.title}</span>
                      <span className="truncate text-xs text-[#A9B8CC]">{r.sub}</span>
                    </span>
                  </div>
                </button>
                <Node x={X.a} y={ys[i]} v={seg(0.45, 0.55)} dim={dim(i)} icon={<Layers className="h-[17px] w-[17px]" />} title={r.a.title} sub={r.a.sub} />
                <Node x={X.b} y={ys[i]} v={seg(0.67, 0.77)} dim={dim(i)} icon={<Star className="h-[17px] w-[17px]" />} title={r.b.title} sub={r.b.sub} />
              </div>
            ))}
            <Node x={X.end} y={MID} v={seg(0.88, 1)} big icon={<Award className="h-5 w-5" />} title="Certificate" sub="Job-ready skill" />
          </div>
        </div>

        <div className="relative mt-[18px] flex justify-center">
          <Link
            href={picked?.href ?? "/learning-paths"}
            className="inline-flex max-w-full items-center gap-2 truncate rounded-full bg-brand-orange px-[26px] py-3.5 font-bold text-white transition hover:bg-brand-orange-hover hover:text-white"
          >
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden />
            {picked?.href ? `Open ${picked.title}` : "Explore all learning paths"} →
          </Link>
        </div>
      </div>
    </section>
  );
}
