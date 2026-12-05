"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  GraduationCap,
  MessageCircle,
  Play,
  Smartphone,
  TrendingUp,
  Users,
  Video,
} from "lucide-react";
import { LogoIcon } from "@/components/ui/logo";
import { usePublicCategories } from "@/hooks/use-public-categories";
import { subjectCategories } from "@/lib/category-display";
import { LAAMBAD_HERO_DESCRIPTION } from "@/lib/laambad-categories";
import { useAuthStore } from "@/store/auth-store";
import { courseTitles, shortCount, useHomeCourses, useHomeStats } from "./home-data";

/** (1 - p) — how far the preview still is from flat; p goes 0 → 1 while the preview scrolls into view */
const E = "(1 - var(--lb-p, 0))";
const move = (y: number, x = 0): CSSProperties => ({
  transform: `translateY(calc(${E} * ${y}px)) translateX(calc(${E} * ${x}px))`,
});

const AVATARS = [
  { l: "A", bg: "#2B4566" },
  { l: "H", bg: "#C23A18" },
  { l: "F", bg: "#0E2E52" },
];

export function HomeHero() {
  const rootRef = useRef<HTMLElement>(null);
  const mockRef = useRef<HTMLDivElement>(null);
  const { data: stats } = useHomeStats();
  const { data: cats } = usePublicCategories();
  const { data: courses } = useHomeCourses();
  const user = useAuthStore((s) => s.user);
  const categoryCount = subjectCategories(cats).length;
  const [main, c1, c2, c3] = courseTitles(courses?.data, 4, [
    "English Language Basics",
    "Intro to Python",
    "High School Math",
    "Small Business",
  ]);
  const firstName = user?.name?.trim().split(/\s+/)[0];

  // 3D preview: it lies tilted back and stands up flat as it scrolls into view (CSS variable, no re-render)
  useEffect(() => {
    const root = rootRef.current;
    const mock = mockRef.current;
    if (!root || !mock) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.style.setProperty("--lb-p", "1");
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = mock.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const p = Math.max(0, Math.min(1, 1 - (r.top - vh * 0.15) / (vh * 0.55)));
      root.style.setProperty("--lb-p", p.toFixed(3));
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
  }, []);

  const statCards = [
    { icon: Users, value: stats ? stats.students.toLocaleString() : "—", label: "Enrollments" },
    { icon: BookOpen, value: categoryCount ? String(categoryCount) : "—", label: "Categories" },
    { icon: Award, value: "Certificates", label: "On every course" },
    { icon: Smartphone, value: "Any device", label: "Phone, tablet, laptop" },
  ];

  return (
    <section ref={rootRef} className="lb-grid-bg relative overflow-hidden">
      <div className="relative mx-auto max-w-[1240px] px-4 pb-16 pt-14 sm:px-6 sm:pb-[110px] sm:pt-20">
        <div className="mx-auto flex max-w-[940px] flex-col items-center gap-6 text-center sm:gap-[26px]">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <span className="rounded-full bg-brand-orange/[0.14] px-3.5 py-2 text-[13px] font-bold tracking-[0.04em] text-[var(--lb-accent-text)]">
              ONLINE LEARNING
            </span>
            <span className="rounded-full bg-[var(--lb-surface2)] px-3.5 py-2 text-[13px] font-semibold">Taught in Somali</span>
            <span className="h-2 w-2 rounded-full bg-brand-orange" aria-hidden />
          </div>

          <h1 className="m-0 text-[clamp(2.5rem,1.2rem+5.2vw,4.875rem)] font-extrabold leading-[1.03] tracking-[-0.035em]">
            Learn New <span className="text-brand-orange">Skills</span>{" "}
            <span
              className="inline-flex h-[0.72em] w-[0.92em] items-center justify-center rounded-full bg-brand-orange align-middle"
              aria-hidden
            >
              <span className="flex h-[0.44em] w-[0.44em] items-center justify-center rounded-full bg-white">
                <Play className="ml-[0.03em] h-[0.2em] w-[0.2em] fill-brand-orange text-brand-orange" />
              </span>
            </span>{" "}
            Anywhere, Anytime
          </h1>

          <p className="m-0 max-w-[620px] text-[17px] leading-relaxed text-[var(--lb-muted)] sm:text-[19px]">
            {LAAMBAD_HERO_DESCRIPTION}
          </p>

          <div className="flex flex-wrap justify-center gap-3.5">
            <Link
              href="/register"
              className="group inline-flex items-center gap-2.5 rounded-full bg-brand-orange px-7 py-4 text-[17px] font-bold text-white transition hover:-translate-y-0.5 hover:bg-brand-orange-hover hover:text-white"
            >
              Start Learning Free <ArrowRight className="h-[18px] w-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <Link
              href="/instructor/apply"
              className="inline-flex items-center gap-2.5 rounded-full border-2 border-[var(--lb-text)] px-7 py-[14px] text-[17px] font-bold text-[var(--lb-text)] transition hover:-translate-y-0.5 hover:bg-[var(--lb-text)] hover:text-[var(--lb-bg)]"
            >
              <GraduationCap className="h-[18px] w-[18px]" aria-hidden /> Be Instructor
            </Link>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex" aria-hidden>
              {AVATARS.map((a, i) => (
                <span
                  key={a.l}
                  className="flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-[var(--lb-bg)] font-bold text-white"
                  style={{ background: a.bg, marginLeft: i ? -12 : 0 }}
                >
                  {a.l}
                </span>
              ))}
              <span className="-ml-3 flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-[var(--lb-bg)] bg-brand-orange text-xs font-bold text-white">
                {stats ? shortCount(stats.students) : "…"}
              </span>
            </div>
            <span className="text-left text-[15px] text-[var(--lb-muted)]">
              <strong className="text-[var(--lb-text)]">{stats ? stats.students.toLocaleString() : "—"}</strong> enrollments and growing
            </span>
          </div>
        </div>

        {/* the 3D product preview */}
        <div className="mt-14 sm:mt-[72px]">
          <div className="relative mx-auto max-w-[1100px] [perspective:1600px]">
            <div className="absolute -left-[2%] top-[12%] z-[3] hidden md:block" style={move(160, -40)} aria-hidden>
              <div className="lb-float flex h-[84px] w-[84px] items-center justify-center rounded-[22px] border border-brand-orange/70 bg-[#0F3156]">
                <GraduationCap className="h-[34px] w-[34px] text-white" strokeWidth={1.8} />
              </div>
            </div>
            <div className="absolute -right-[2%] top-[4%] z-[3] hidden md:block" style={move(220, 40)} aria-hidden>
              <div className="lb-float flex h-[76px] w-[76px] items-center justify-center rounded-[20px] border border-[#2B4566] bg-[#0F3156] [animation-delay:1s]">
                <Award className="h-[30px] w-[30px] text-white" strokeWidth={1.8} />
              </div>
            </div>
            <div className="absolute -bottom-[6%] right-[4%] z-[3] hidden md:block" style={move(-120)} aria-hidden>
              <div className="lb-float flex h-[72px] w-[72px] items-center justify-center rounded-[20px] border border-[#2B4566] bg-[#0F3156] [animation-delay:2s]">
                <MessageCircle className="h-7 w-7 text-white" strokeWidth={1.8} />
              </div>
            </div>
            <div className="absolute -left-[4%] bottom-[18%] z-[4] hidden lg:block" style={move(120, -60)} aria-hidden>
              <div className="lb-float flex w-[230px] flex-col gap-3 rounded-[20px] bg-white p-4 text-left text-[#05203E] shadow-xl [animation-delay:0.5s]">
                <div className="flex items-center gap-3">
                  <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-[#FFE7DF]">
                    <Video className="h-5 w-5 fill-brand-orange text-brand-orange" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold">Live Class</div>
                    <div className="mt-0.5 truncate text-[13px] text-[#4A5D75]">{main}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 rounded bg-[#EEF1F5]">
                    <div className="h-1.5 w-[40%] rounded bg-[#05203E]" />
                  </div>
                  <span className="text-xs text-[#4A5D75]">Ongoing</span>
                </div>
              </div>
            </div>
            <div className="absolute -right-[4%] top-[34%] z-[4] hidden lg:block" style={move(-90, 60)} aria-hidden>
              <div className="lb-float flex w-[250px] items-start gap-3.5 rounded-[20px] bg-white p-4 text-left text-[#05203E] shadow-xl [animation-delay:1.8s]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-orange">
                  <TrendingUp className="h-[22px] w-[22px] text-white" strokeWidth={2.4} />
                </span>
                <div className="flex-1">
                  <div className="text-[15px] font-bold">Beginner to Advanced</div>
                  <div className="mb-2.5 mt-1 text-[13px] text-[#4A5D75]">Progress tracking</div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 rounded bg-[#EEF1F5]">
                      <div className="h-1.5 w-[75%] rounded bg-[#05203E]" />
                    </div>
                    <span className="text-xs font-bold text-[#C23A18]">75%</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              ref={mockRef}
              aria-hidden
              className="origin-top rounded-[22px] border border-brand-orange/55 bg-[#0A2747] p-2.5"
              style={{
                transform: `rotateX(calc(${E} * 32deg)) scale(calc(0.84 + 0.16 * var(--lb-p, 0))) translateY(calc(${E} * 30px))`,
              }}
            >
              <div className="flex min-h-[420px] overflow-hidden rounded-[14px] bg-[#F6F8FB] text-left text-[#05203E] sm:min-h-[520px]">
                <div className="hidden w-[210px] shrink-0 flex-col gap-1.5 bg-[#05203E] px-3.5 py-5 sm:flex">
                  <LogoIcon size="md" onDark className="mb-[18px]" />
                  <span className="rounded-[10px] bg-brand-orange px-3 py-2.5 text-[13px] font-semibold text-white">Home</span>
                  {["My courses", "Exams", "Certificates", "Profile"].map((t) => (
                    <span key={t} className="px-3 py-2.5 text-[13px] text-[#C9D3E0]">
                      {t}
                    </span>
                  ))}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-[18px] p-4 sm:p-6">
                  <div className="font-[family-name:var(--font-jakarta)] text-[22px] font-extrabold">
                    Welcome back{firstName ? `, ${firstName}` : ""}
                  </div>
                  <div className="flex flex-wrap items-center gap-5 rounded-2xl bg-[#05203E] p-5 text-white">
                    <div className="flex aspect-[16/10] w-[180px] items-center justify-center rounded-xl bg-[#123A66]">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-orange">
                        <Play className="ml-0.5 h-[18px] w-[18px] fill-white text-white" />
                      </span>
                    </div>
                    <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-2">
                      <span className="text-xs font-bold tracking-[0.05em] text-[#FF9A7A]">CONTINUE LEARNING</span>
                      <span className="truncate text-lg font-bold">{main}</span>
                      <span className="text-[13px] text-[#C9D3E0]">Lesson 8 of 24</span>
                      <div className="h-1.5 rounded bg-[#1F4069]">
                        <div className="h-1.5 w-[33%] rounded bg-brand-orange" />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    {[
                      { t: c1, s: "5 / 18 lessons", w: "28%" },
                      { t: c2, s: "21 / 30 lessons", w: "70%" },
                      { t: c3, s: "3 / 12 lessons", w: "25%" },
                    ].map((c, i) => (
                      <div key={i} className="flex min-w-0 flex-col gap-2.5 rounded-[14px] border border-[#E1E7EF] bg-white p-4">
                        <span className="truncate text-sm font-bold">{c.t}</span>
                        <span className="text-xs text-[#4A5D75]">{c.s}</span>
                        <div className="h-[5px] rounded bg-[#EEF1F5]">
                          <div className="h-[5px] rounded bg-brand-orange" style={{ width: c.w }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden flex-wrap gap-3.5 sm:flex">
                    <div className="flex flex-[2_1_260px] flex-col gap-2.5 rounded-[14px] border border-[#E1E7EF] bg-white p-4">
                      <span className="text-sm font-bold">Upcoming</span>
                      <span className="text-[13px] text-[#4A5D75]">Chapter 2 exam — {main}</span>
                      <span className="text-[13px] text-[#4A5D75]">Exercise — {c1}</span>
                    </div>
                    <div className="flex flex-[1_1_160px] flex-col gap-1.5 rounded-[14px] bg-[#FFE7DF] p-4">
                      <span className="text-sm font-bold">Certificates</span>
                      <span className="text-[13px] text-[#4A5D75]">Finish a course to earn one</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* numbers */}
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-4 px-4 pb-[72px] sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        {statCards.map(({ icon: Icon, value, label }) => (
          <div
            key={label}
            className="flex items-center gap-3.5 rounded-[18px] border border-[var(--lb-line)] bg-[var(--lb-surface)] px-5 py-[18px]"
          >
            <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[14px] bg-brand-orange/[0.14] text-brand-orange">
              <Icon className="h-[22px] w-[22px]" aria-hidden />
            </span>
            <div>
              <div className="font-[family-name:var(--font-jakarta)] text-[26px] font-extrabold leading-tight tabular-nums">{value}</div>
              <div className="text-sm text-[var(--lb-muted)]">{label}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
