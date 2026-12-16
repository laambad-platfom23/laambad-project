"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  CalendarDays,
  LayoutDashboard,
  Users,
  BookOpen,
  Tags,
  GraduationCap,
  ClipboardList,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  LogOut,
  BrainCircuit,
  Award,
  CreditCard,
  MessageSquare,
  Image as ImageIcon,
  ShoppingBag,
  Hourglass,
  Route,
  MessagesSquare,
  BookMarked,
  MessageCircle,
  ClipboardCheck,
  Video,
  Medal,
  Layers,
  Sparkles,
  FolderOpen,
  NotebookPen,
  Megaphone,
  TicketPercent,
  BarChart3,
  Trophy,
  BadgePercent,
  TrendingUp,
  Banknote,
  Wallet,
  FileQuestion,
  ChartNoAxesCombined,
  ShieldCheck,
  Inbox,
  HelpCircle,
  DatabaseBackup,
  Undo2,
  BellRing,
  Cloud,
  Handshake,
  MessageCircleQuestion,
  Building2,
  PieChart,
  Flame,
  LifeBuoy,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { paymentsApi } from "@/services/api/payments";
import { reviewApi } from "@/services/api/course-features";
import { booksApi, learningApi } from "@/services/api/student-features";
import { financeApi } from "@/services/api/finance";
import apiClient from "@/services/api/client";
import { Logo } from "@/components/ui/logo";
import { useAuthStore } from "@/store/auth-store";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";
import { isAdminUser, isInstructorUser, isStaffUser, isTeamUser, userCan, type AuthLikeUser } from "@/lib/auth-routing";
import { ROLE_LABELS, type Cap } from "@/lib/roles";

type IconT = React.ComponentType<{ className?: string; strokeWidth?: number }>;

type NavTab = { label: string; href: string; icon: IconT };

type NavItem = {
  label: string;
  href: string;
  icon: IconT;
  /** When set, item is shown only if the predicate returns true. */
  visible?: (user: AuthLikeUser) => boolean;
  children?: { label: string; href: string; icon: IconT }[];
  /**
   * A68: one menu row for several pages — the pages open with horizontal tabs on top (instead of a long list).
   * The first tab is the item's own page.
   */
  tabs?: NavTab[];
  /** Live counter shown next to the label. */
  badge?: "pendingOrders" | "pendingReviews" | "pendingBooks" | "pendingWithdrawals" | "pendingApplications" | "pendingExamPreps" | "openQuestions" | "pendingAffiliates";
  /** student tabs shown only when the student has one (a diploma / book bought, a learning path started) */
  needs?: "diplomas" | "books" | "paths" | "mentorship";
};

/**
 * A60 (Figma "Dash · Sidebar Group"): the menu in titled groups that open and close.
 * A68: a group is a parent row (icon + name); its pages sit indented under it in a smaller font.
 * `flat` = the rows stand on their own (Dashboard / Overview at the top).
 */
type NavGroup = { id: string; label: string; icon: IconT; items: NavItem[]; flat?: boolean };

const admin = (u: AuthLikeUser) => isAdminUser(u);
/** A82: instructor-only rows (their own students, e-books, earnings) — not admin, not editor / staff */
const notAdmin = (u: AuthLikeUser) => isInstructorUser(u);
/** A82: admin, or a team role (editor / staff) with this capability */
const cap = (c: Cap) => (u: AuthLikeUser) => userCan(u, c);
/** instructors, or a team role with this capability (admin included) */
const teachOr = (c: Cap) => (u: AuthLikeUser) => isInstructorUser(u) || userCan(u, c);
/** admin / instructor / editor (not staff, who only opens and closes courses) */
const teaching = (u: AuthLikeUser) => isAdminUser(u) || isInstructorUser(u) || userCan(u, "courses.edit");

/** A68: streak history and the leaderboard are one menu row with two tabs (students and staff). */
const STREAK_TABS: NavTab[] = [
  { label: "Streak report", href: "/dashboard/streak", icon: BarChart3 },
  { label: "Leaderboard", href: "/dashboard/leaderboard", icon: Trophy },
];

/**
 * Learners (A68, the team's list): My Learning · Engagement · Assessments · Accounts.
 * Removed from the menu: Notifications (bell in the header), My learning paths, Browse catalog (website),
 * Wishlist. Settings stays in the account menu (avatar, top right).
 */
const studentNavGroups: NavGroup[] = [
  {
    id: "home",
    label: "Home",
    icon: LayoutDashboard,
    flat: true,
    items: [{ label: "Dashboard", href: "/dashboard/my-learning", icon: LayoutDashboard }],
  },
  {
    id: "learning",
    label: "My Learning",
    icon: GraduationCap,
    items: [
      // A79: related pages are one menu row with horizontal tabs on top of the page (like admin Reports)
      // A81: resources and quizzes sit with the courses; e-books and exam prep are rows of their own
      {
        label: "My courses",
        href: "/dashboard/my-courses",
        icon: BookOpen,
        tabs: [
          { label: "My courses", href: "/dashboard/my-courses", icon: BookOpen },
          { label: "Live sessions", href: "/dashboard/live-sessions", icon: Video },
          { label: "My resources", href: "/dashboard/resources", icon: FolderOpen },
          { label: "My quizzes", href: "/dashboard/quizzes", icon: BrainCircuit },
        ],
      },
      // A83: My Learning → Mentorship (only for learners who registered for a program)
      { label: "Mentorship", href: "/dashboard/my-mentorship", icon: Sparkles, needs: "mentorship" },
      { label: "My e-books", href: "/dashboard/books", icon: BookMarked },
      // A20: practice exams (bought like a course / a book)
      { label: "My exam prep", href: "/dashboard/exam-prep", icon: FileQuestion },
      { label: "My certificates", href: "/dashboard/certificates", icon: Award },
      // bought diplomas (only when the student has one)
      { label: "My diplomas", href: "/dashboard/bundles", icon: Layers, needs: "diplomas" },
    ],
  },
  {
    id: "engagement",
    label: "Engagement",
    icon: Flame,
    items: [
      // A44: the lessons planned for today / this week / month / year over all my courses
      { label: "My schedule", href: "/dashboard/schedule", icon: CalendarDays },
      // A17: streak history + leaderboard (A68: one row, two tabs)
      { label: "Streak & leaderboard", href: "/dashboard/streak", icon: Trophy, tabs: STREAK_TABS },
      {
        label: "News & discussions",
        href: "/dashboard/announcements",
        icon: Megaphone,
        tabs: [
          { label: "Announcements", href: "/dashboard/announcements", icon: Megaphone },
          { label: "Group discussions", href: "/dashboard/discussions", icon: MessagesSquare },
        ],
      },
      { label: "My notebook", href: "/dashboard/notes", icon: NotebookPen },
    ],
  },
  {
    id: "assessments",
    label: "Assessments",
    icon: ClipboardCheck,
    items: [{ label: "Assignments", href: "/dashboard/assignments", icon: ClipboardList }],
  },
  {
    id: "account",
    label: "Accounts",
    icon: Wallet,
    items: [
      // A20: refund to balance + the balance itself
      {
        label: "Payments & balance",
        href: "/dashboard/payments",
        icon: CreditCard,
        tabs: [
          { label: "Payments", href: "/dashboard/payments", icon: CreditCard },
          { label: "Balance & refunds", href: "/dashboard/wallet", icon: Wallet },
        ],
      },
      { label: "Affiliate program", href: "/dashboard/affiliate", icon: Handshake },
    ],
  },
];

/**
 * Staff nav — filtered by role/permissions.
 * Admin-only: Users, institute Enrollments (cancel/approve). Instructors share courses/content tools.
 * A68: same look as the students' menu; related pages share one row with tabs.
 */
const staffNavGroups: NavGroup[] = [
  {
    id: "home",
    label: "Home",
    icon: LayoutDashboard,
    flat: true,
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      // A21: reports & business analytics (filters + CSV)
      { label: "Reports", href: "/dashboard/reports", icon: ChartNoAxesCombined, visible: admin },
    ],
  },
  {
    id: "content",
    label: "Teaching",
    icon: BookOpen,
    items: [
      { label: "Courses", href: "/dashboard/courses", icon: BookOpen },
      { label: "Course reviews", href: "/dashboard/course-reviews", icon: ClipboardCheck, visible: cap("courses.status"), badge: "pendingReviews" },
      { label: "Live sessions", href: "/dashboard/live-sessions", icon: Video, visible: teachOr("live") },
      { label: "Course categories", href: "/dashboard/course-categories", icon: Tags, visible: cap("catalog") },
      { label: "Learning paths", href: "/dashboard/learning-paths", icon: Route, visible: cap("catalog") },
      { label: "E-Books", href: "/dashboard/books/manage", icon: BookMarked, visible: cap("catalog"), badge: "pendingBooks" },
      // Phase 2: instructors add books like courses (an admin reviews them)
      { label: "My e-books", href: "/dashboard/books/manage", icon: BookMarked, visible: notAdmin },
      // A20: practice exams (instructors build them, an admin reviews and publishes)
      { label: "Exam prep", href: "/dashboard/exam-preps", icon: FileQuestion, visible: teachOr("catalog"), badge: "pendingExamPreps" },
      { label: "Diplomas", href: "/dashboard/bundles", icon: Layers, visible: cap("catalog") },
      // A80: programs shared by link only, each with a hidden class
      // the admin manages classes, staff run their learners, an instructor sees the classes they mentor
      { label: "Mentorship classes", href: "/dashboard/mentorship", icon: Sparkles, visible: (u) => admin(u) || isStaffUser(u) || isInstructorUser(u) },
      { label: "Certificate templates", href: "/dashboard/certificate-templates", icon: Medal, visible: cap("catalog") },
    ],
  },
  {
    id: "students",
    label: "Students",
    icon: Users,
    items: [
      { label: "Enrollments", href: "/dashboard/enrollments", icon: GraduationCap, visible: admin },
      // Phase 2: an instructor sees only their own students (A68: with a progress detail per student)
      { label: "My students", href: "/dashboard/students", icon: Users, visible: notAdmin },
      { label: "Streak & leaderboard", href: "/dashboard/streak", icon: Trophy, tabs: STREAK_TABS },
      // A38: streak badge levels and their gifts
      { label: "Badges & gifts", href: "/dashboard/badges", icon: Award, visible: admin },
      { label: "Users", href: "/dashboard/users", icon: Users, visible: admin },
      { label: "Instructor applications", href: "/dashboard/instructor-applications", icon: GraduationCap, visible: admin, badge: "pendingApplications" },
      { label: "Training providers", href: "/dashboard/providers", icon: Building2, visible: cap("catalog") },
    ],
  },
  {
    id: "assessments",
    label: "Assessments",
    icon: ClipboardCheck,
    items: [
      {
        label: "Assignments & quizzes",
        href: "/dashboard/assignments",
        icon: ClipboardList,
        visible: teaching,
        tabs: [
          { label: "Assignments", href: "/dashboard/assignments", icon: ClipboardList },
          { label: "Quiz attempts", href: "/dashboard/quiz-attempts", icon: BrainCircuit },
        ],
      },
    ],
  },
  {
    id: "engagement",
    label: "Engagement",
    icon: MessagesSquare,
    items: [
      {
        label: "Q&A & reviews",
        href: "/dashboard/questions",
        icon: MessageCircleQuestion,
        visible: (u) => isAdminUser(u) || isInstructorUser(u),
        badge: "openQuestions",
        tabs: [
          { label: "Q&A", href: "/dashboard/questions", icon: MessageCircleQuestion },
          { label: "Reviews", href: "/dashboard/reviews", icon: MessageSquare },
          { label: "Group discussions", href: "/dashboard/discussions", icon: MessagesSquare },
        ],
      },
      { label: "Announcements", href: "/dashboard/announcements", icon: Megaphone, visible: (u) => !isAdminUser(u) && (isInstructorUser(u) || userCan(u, "engage")) },
      // A82: editor / staff send messages from the notification center (its rules stay with the admin)
      { label: "Notification center", href: "/dashboard/notification-center", icon: Inbox, visible: (u) => !isAdminUser(u) && userCan(u, "engage") },
      { label: "WhatsApp", href: "/dashboard/whatsapp", icon: MessageCircle, visible: admin },
      // A21: system management (A68: one row, two tabs)
      {
        label: "Notifications",
        href: "/dashboard/notification-center",
        icon: Inbox,
        visible: admin,
        tabs: [
          { label: "Notification center", href: "/dashboard/notification-center", icon: Inbox },
          { label: "Notification settings", href: "/dashboard/notification-settings", icon: BellRing },
        ],
      },
    ],
  },
  {
    id: "earnings",
    label: "Earnings",
    icon: TrendingUp,
    items: [
      { label: "Orders & payments", href: "/dashboard/orders", icon: ShoppingBag, visible: admin, badge: "pendingOrders" },
      // F5: WaafiPay payments with no clear answer after 10 minutes
      { label: "Unconfirmed WaafiPay", href: "/dashboard/unconfirmed-payments", icon: Hourglass, visible: admin },
      { label: "Refunds & balances", href: "/dashboard/refunds", icon: Undo2, visible: admin },
      { label: "Coupons", href: "/dashboard/coupons", icon: TicketPercent, visible: cap("discounts") },
      // A18: discounts, commission and payouts (A82: editor / staff make discounts too)
      { label: "Campaigns", href: "/dashboard/campaigns", icon: BadgePercent, visible: cap("discounts") },
      { label: "Earnings & commission", href: "/dashboard/earnings", icon: TrendingUp, visible: admin },
      { label: "Withdrawals", href: "/dashboard/withdrawals", icon: Banknote, visible: admin, badge: "pendingWithdrawals" },
      // A25: an instructor's own course analytics (the Courses + Learning reports on their courses) — A79: one row, two tabs
      {
        label: "Earnings & analytics",
        href: "/dashboard/earnings",
        icon: Wallet,
        visible: notAdmin,
        tabs: [
          { label: "My earnings", href: "/dashboard/earnings", icon: Wallet },
          { label: "Course analytics", href: "/dashboard/reports", icon: PieChart },
        ],
      },
      { label: "Affiliates", href: "/dashboard/affiliates", icon: Handshake, visible: admin, badge: "pendingAffiliates" },
    ],
  },
  {
    id: "system",
    label: "System",
    icon: Settings,
    items: [
      { label: "Site CMS", href: "/dashboard/site", icon: ImageIcon, visible: cap("site") },
      { label: "FAQ", href: "/dashboard/faqs", icon: HelpCircle, visible: cap("site") },
      {
        label: "Security & backups",
        href: "/dashboard/security",
        icon: ShieldCheck,
        visible: admin,
        tabs: [
          { label: "Security & audit", href: "/dashboard/security", icon: ShieldCheck },
          { label: "Backups", href: "/dashboard/backups", icon: DatabaseBackup },
          { label: "Storage (AWS)", href: "/dashboard/storage", icon: Cloud },
        ],
      },
      { label: "Settings", href: "/dashboard/settings", icon: Settings },
    ],
  },
];

function groupsFor(user: AuthLikeUser | null | undefined): NavGroup[] {
  const groups = isStaffUser(user) ? staffNavGroups : studentNavGroups;
  return groups
    .map((g) => ({ ...g, items: g.items.filter((item) => !item.visible || (user ? item.visible(user) : false)) }))
    .filter((g) => g.items.length > 0);
}

/** Phase 2: every page of this user's menu (groups flattened) — the header search finds pages here. */
export function dashboardNavFor(user: AuthLikeUser | null | undefined) {
  const out: { label: string; href: string; icon: React.ComponentType<{ className?: string }> }[] = [];
  for (const g of groupsFor(user)) {
    for (const it of g.items) {
      if (it.tabs) {
        for (const t of it.tabs) out.push({ label: t.label, href: t.href, icon: t.icon });
        continue;
      }
      out.push({ label: it.label, href: it.href, icon: it.icon });
      for (const ch of it.children ?? []) out.push({ label: `${it.label} · ${ch.label}`, href: ch.href, icon: ch.icon });
    }
  }
  return out;
}

/** A60: the page name for the header title — the menu item the current path belongs to (longest match). */
export function dashboardPageFor(user: AuthLikeUser | null | undefined, pathname: string) {
  let best: { label: string; group: string; len: number } | null = null;
  for (const g of groupsFor(user)) {
    for (const it of g.items) {
      for (const t of it.tabs ?? [{ label: it.label, href: it.href }]) {
        const hit = t.href === "/dashboard" ? pathname === "/dashboard" : pathname === t.href || pathname.startsWith(`${t.href}/`);
        if (hit && (!best || t.href.length > best.len)) best = { label: t.label, group: g.flat ? "" : g.label, len: t.href.length };
      }
    }
  }
  return best;
}

/** A68: the tabs to show on top of this page (when its menu row groups several pages), else null. */
export function dashboardTabsFor(user: AuthLikeUser | null | undefined, pathname: string): NavTab[] | null {
  for (const g of groupsFor(user)) {
    for (const it of g.items) {
      if (it.tabs?.some((t) => pathname === t.href || pathname.startsWith(`${t.href}/`))) return it.tabs;
    }
  }
  return null;
}

/** Exact index vs nested paths (e.g. /dashboard/research vs /dashboard/research/categories). */
function pathMatchesChild(pathname: string, childHref: string): boolean {
  if (pathname === childHref) return true;
  if (childHref === "/dashboard/research") return false;
  return pathname.startsWith(`${childHref}/`);
}

function itemActive(item: NavItem, pathname: string) {
  if (item.tabs) return item.tabs.some((t) => pathname === t.href || pathname.startsWith(`${t.href}/`));
  if (item.children) return item.children.some((ch) => pathMatchesChild(pathname, ch.href)) || pathname.startsWith(`${item.href}/`);
  return item.href === "/dashboard" ? pathname === "/dashboard" : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

interface SidebarProps {
  onLogout: () => void;
  /** Desktop: narrow icon rail (state lives in DashboardLayout so the content margin follows). */
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** Mobile (< lg): off-canvas drawer. */
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const GROUPS_KEY = "lb-dash-groups";

/** Figma "Streak card": this week's learning days (Mon … Sun) on a navy card. */
function SidebarStreak() {
  const { data } = useQuery({
    queryKey: ["my-streak"],
    queryFn: () => learningApi.streak().then((r) => r.data),
    staleTime: 60_000,
  });
  if (!data) return null;
  const week = data.last_28_days.slice(-7);
  const n = data.current_streak;
  return (
    <Link
      href="/dashboard/streak"
      className="relative block overflow-hidden rounded-[18px] bg-lb-navy p-[18px] text-white shadow-[0_14px_30px_-16px_rgba(11,31,58,0.7)] ring-1 ring-white/[0.06] transition hover:-translate-y-0.5"
    >
      <span className="relative flex items-center gap-2 text-[15px] font-semibold">
        <Flame className="h-4 w-4 text-lb-orange" aria-hidden />
        {n} day{n === 1 ? "" : "s"} streak
      </span>
      <span className="relative mt-1.5 block text-xs leading-[18px] text-white/70">
        {data.active_today ? "You learned today — keep it going!" : n > 0 ? "Watch a lesson today to keep it alive." : "Watch a lesson today to start a streak."}
      </span>
      <span className="relative mt-3 flex justify-between">
        {week.map((d) => {
          const wd = new Date(`${d.day}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" });
          return (
            <span
              key={d.day}
              title={d.day}
              className={cn(
                "flex h-[22px] w-[22px] items-center justify-center rounded-full text-[11px] font-semibold",
                d.active ? "bg-lb-orange text-lb-navy" : "bg-white/10 text-white/60",
                d.day === data.today && !d.active && "ring-1 ring-lb-orange/70",
              )}
            >
              {wd}
            </span>
          );
        })}
      </span>
    </Link>
  );
}

/** Figma teacher "Help card". */
function SidebarHelp() {
  return (
    <div className="relative overflow-hidden rounded-[18px] bg-lb-navy p-[18px] text-white ring-1 ring-white/[0.06]">
      <span className="relative flex items-center gap-2 text-[15px] font-semibold">
        <LifeBuoy className="h-4 w-4 text-lb-orange" aria-hidden /> Need help?
      </span>
      <span className="relative mt-1.5 block text-xs leading-[18px] text-white/70">Our support team answers on WhatsApp.</span>
      <a
        href={LAAMBAD_CONTACT.whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="relative mt-3 inline-flex rounded-[10px] bg-lb-orange px-3.5 py-2 text-xs font-semibold text-lb-navy transition hover:brightness-105"
      >
        Contact us
      </a>
    </div>
  );
}

export function Sidebar({ onLogout, collapsed: collapsedDesktop, onToggleCollapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  const user = useAuthStore((s) => s.user);
  const staff = !!user && isStaffUser(user);
  // the logo always opens the website's home page (students, instructors and admins)
  const logoHref = "/";

  // Admin: number of orders waiting for approval (one cheap count, refreshed every minute).
  const showOrders = isAdminUser(user);
  const { data: pending } = useQuery({
    queryKey: ["admin-pending-count"],
    queryFn: () => paymentsApi.pendingCountAdmin().then((r) => r.data.total),
    enabled: showOrders,
    refetchInterval: 60_000,
  });
  const { data: pendingReviews } = useQuery({
    queryKey: ["course-reviews-count"],
    queryFn: () => reviewApi.count().then((r) => r.data.total),
    enabled: userCan(user, "courses.status"),
    refetchInterval: 120_000,
  });
  // A14: books instructors sent for review
  const { data: pendingBooks } = useQuery({
    queryKey: ["admin-pending-books"],
    queryFn: () => booksApi.pendingCount().then((r) => r.data.total),
    enabled: userCan(user, "catalog"),
    refetchInterval: 120_000,
  });
  // A19: "Become an instructor" applications waiting for an admin
  const { data: pendingApplications } = useQuery({
    queryKey: ["instructor-applications-count"],
    queryFn: () => apiClient.get<{ total: number }>("/api/v1/admin/instructor-applications/count").then((r) => r.data.total),
    enabled: showOrders,
    refetchInterval: 300_000,
  });
  // A68: affiliate requests waiting for an admin
  const { data: pendingAffiliates } = useQuery({
    queryKey: ["admin-affiliate-requests"],
    queryFn: () => apiClient.get<{ total: number }>("/api/v1/admin/affiliates/pending-count").then((r) => r.data.total),
    enabled: showOrders,
    refetchInterval: 300_000,
  });
  // students: hide "My diplomas" / "Books" / "My learning paths" until they have one
  const { data: myNav } = useQuery({
    queryKey: ["student-nav", user?.id ?? ""],
    queryFn: () => apiClient.get<{ diplomas: number; books: number; paths: number; mentorship?: number }>("/api/v1/me/nav").then((r) => r.data),
    enabled: !!user && !isStaffUser(user),
    staleTime: 60_000,
  });
  // A18: payout requests waiting for an admin
  const { data: pendingWithdrawals } = useQuery({
    queryKey: ["admin-pending-withdrawals"],
    queryFn: () => financeApi.adminWithdrawals({ status: "pending" }).then((r) => r.data.total),
    enabled: showOrders,
    refetchInterval: 300_000,
  });
  // A20: exam preps instructors sent for review
  const { data: pendingExamPreps } = useQuery({
    queryKey: ["admin-pending-exam-preps"],
    queryFn: () => apiClient.get<{ total: number }>("/api/v1/staff/exam-preps/pending-count").then((r) => r.data.total),
    enabled: userCan(user, "catalog"),
    refetchInterval: 300_000,
  });
  // A25: lesson questions waiting for an answer (instructor: own courses; admin: all)
  const { data: openQuestions } = useQuery({
    queryKey: ["staff-open-questions"],
    queryFn: () => apiClient.get<{ count: number }>("/api/v1/staff/questions/count").then((r) => r.data.count),
    enabled: !!user && isStaffUser(user),
    refetchInterval: 300_000,
  });
  const badgeValue = (b?: NavItem["badge"]): number => {
    const v =
      b === "openQuestions"
        ? openQuestions
        : b === "pendingExamPreps"
          ? pendingExamPreps
          : b === "pendingOrders"
            ? pending
            : b === "pendingReviews"
              ? pendingReviews
              : b === "pendingBooks"
                ? pendingBooks
                : b === "pendingWithdrawals"
                  ? pendingWithdrawals
                  : b === "pendingApplications"
                    ? pendingApplications
                    : b === "pendingAffiliates"
                      ? pendingAffiliates
                      : 0;
    return v || 0;
  };

  // The drawer on mobile is always full width; the icon rail only exists on desktop.
  const [isDesktop, setIsDesktop] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const collapsed = isDesktop && collapsedDesktop;
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});
  const pathname = usePathname();

  const groups = useMemo(
    () =>
      groupsFor(user)
        .map((g) => ({ ...g, items: g.items.filter((item) => !item.needs || (myNav?.[item.needs] ?? 0) > 0) }))
        .filter((g) => g.items.length > 0),
    [user, myNav],
  );

  // which groups are open: remembered in this browser; by default the first two + the one with the current page
  const [openGroups, setOpenGroups] = useState<Record<string, boolean> | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(GROUPS_KEY);
      setOpenGroups(raw ? (JSON.parse(raw) as Record<string, boolean>) : {});
    } catch {
      setOpenGroups({});
    }
  }, []);
  const isGroupOpen = (g: NavGroup, i: number) => {
    const saved = openGroups?.[g.id];
    if (saved !== undefined) return saved;
    if (g.items.some((it) => itemActive(it, pathname))) return true;
    return i < 2;
  };
  // opening a page (menu, search, a link) opens its group
  useEffect(() => {
    const g = groups.find((x) => x.items.some((it) => itemActive(it, pathname)));
    if (!g) return;
    setOpenGroups((prev) => (prev && prev[g.id] === false ? { ...prev, [g.id]: true } : prev));
  }, [pathname, groups]);
  const toggleGroup = (g: NavGroup, i: number) => {
    const next = { ...(openGroups ?? {}), [g.id]: !isGroupOpen(g, i) };
    setOpenGroups(next);
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  };

  const toggleMenu = (label: string) => {
    setOpenMenus((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const itemBase =
    "group/item relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60";
  const itemIdle = "text-lb-soft hover:bg-lb-muted hover:text-lb-ink";
  const itemOn = "bg-lb-tint font-semibold text-lb-ink before:absolute before:left-0 before:top-2 before:h-[calc(100%-16px)] before:w-[3px] before:rounded-full before:bg-lb-orange";

  // A68: a page under a group: smaller font, indented on the group's line
  const subBase =
    "group/item relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60";
  const subOn = "bg-lb-tint font-semibold text-lb-ink before:absolute before:-left-[11px] before:top-1.5 before:h-[calc(100%-12px)] before:w-[3px] before:rounded-full before:bg-lb-orange";

  const renderItem = (item: NavItem, sub = false) => {
    const active = itemActive(item, pathname);
    const count = badgeValue(item.badge);

    if (item.children) {
      const isOpen = !!openMenus[item.label];
      return (
        <div key={item.label}>
          <button
            type="button"
            onClick={() => {
              if (!collapsed) toggleMenu(item.label);
            }}
            title={collapsed ? item.label : undefined}
            className={cn(itemBase, "w-full", collapsed && "justify-center px-0", active ? itemOn : itemIdle)}
          >
            <item.icon className={cn("h-[18px] w-[18px] shrink-0", active && "text-lb-orange")} strokeWidth={1.9} />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">{item.label}</span>
                <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-200", isOpen && "rotate-180")} />
              </>
            )}
          </button>
          {!collapsed && isOpen && (
            <div className="ml-5 mt-1 space-y-0.5 border-l border-lb-line pl-3">
              {item.children.map((child) => {
                const on = pathMatchesChild(pathname, child.href);
                return (
                  <Link
                    key={child.href}
                    href={child.href}
                    className={cn("flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors", on ? "bg-lb-tint text-lb-ink" : itemIdle)}
                  >
                    <child.icon className="h-4 w-4 shrink-0" />
                    <span>{child.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    return (
      <Link
        key={`${item.href}-${item.label}`}
        href={item.href}
        title={collapsed ? item.label : undefined}
        aria-current={active ? "page" : undefined}
        className={cn(
          sub && !collapsed ? subBase : itemBase,
          collapsed && "mx-auto h-11 w-11 justify-center px-0 before:hidden",
          active ? (sub && !collapsed ? subOn : itemOn) : itemIdle,
        )}
      >
        <span className="relative shrink-0">
          <item.icon
            className={cn(sub && !collapsed ? "h-4 w-4" : "h-[18px] w-[18px]", active ? "text-lb-orange" : "text-lb-soft group-hover/item:text-lb-ink")}
            strokeWidth={1.9}
          />
          {collapsed && count ? <span className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 rounded-full bg-lb-orange ring-2 ring-lb-card" /> : null}
        </span>
        {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
        {!collapsed && count ? (
          <span className="min-w-[1.5rem] rounded-full bg-lb-orange px-1.5 py-0.5 text-center text-[11px] font-bold leading-none text-lb-navy">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </Link>
    );
  };

  return (
    <>
      {/* mobile backdrop */}
      <div
        className={cn(
          "fixed inset-0 z-30 bg-lb-navy/50 backdrop-blur-[2px] transition-opacity lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onCloseMobile}
        aria-hidden
      />
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 flex h-[100dvh] flex-col border-r border-lb-line bg-lb-card transition-[width,transform] duration-300 ease-in-out",
          mobileOpen ? "translate-x-0 shadow-lb-media" : "-translate-x-full lg:translate-x-0",
          collapsed ? "w-[72px]" : "w-[264px]",
        )}
        aria-label="Dashboard menu"
      >
        {/* logo + collapse */}
        <div className={cn("flex h-[76px] shrink-0 items-center px-4", collapsed ? "justify-center" : "justify-between pl-5")}>
          {!collapsed ? <Logo size="md" href={logoHref} /> : null}
          {/* mobile: close the drawer */}
          <button
            type="button"
            onClick={onCloseMobile}
            className="flex h-9 w-9 items-center justify-center rounded-full text-lb-soft transition hover:bg-lb-muted hover:text-lb-ink lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
          {/* desktop: collapse / expand */}
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-9 w-9 items-center justify-center rounded-[10px] text-lb-soft transition-colors hover:bg-lb-muted hover:text-lb-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60 lg:flex"
          >
            {/* A81: the panel icon (same in every dashboard) */}
            {collapsed ? <PanelLeftOpen className="h-5 w-5" strokeWidth={1.8} /> : <PanelLeftClose className="h-5 w-5" strokeWidth={1.8} />}
          </button>
        </div>

        {!collapsed && staff ? (
          <div className="px-5 pb-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lb-tint px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-lb-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-lb-orange" aria-hidden />
              {isAdminUser(user) ? "Admin console" : isTeamUser(user) ? `${ROLE_LABELS[(user?.role ?? "").toLowerCase()] ?? "Team"} console` : "Instructor studio"}
            </span>
          </div>
        ) : null}

        <nav className="lb-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-2">
          {groups.map((g, gi) => {
            if (g.flat) {
              return (
                <div key={g.id} className={cn("space-y-0.5", gi > 0 && "mt-1.5")}>
                  {g.items.map((it) => renderItem(it))}
                </div>
              );
            }
            const open = collapsed || isGroupOpen(g, gi);
            const groupCount = g.items.reduce((s, it) => s + badgeValue(it.badge), 0);
            const here = g.items.some((it) => itemActive(it, pathname));
            return (
              <div key={g.id} className={cn(gi > 0 && (collapsed ? "mt-2 border-t border-lb-line pt-2" : "mt-1"))}>
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(g, gi)}
                    aria-expanded={open}
                    className={cn(
                      "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors hover:bg-lb-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60",
                      here ? "text-lb-ink" : "text-lb-ink/80 hover:text-lb-ink",
                    )}
                  >
                    <g.icon className={cn("h-[18px] w-[18px] shrink-0", here ? "text-lb-orange" : "text-lb-soft")} strokeWidth={1.9} aria-hidden />
                    <span className="flex-1 text-left">{g.label}</span>
                    {!open && groupCount ? <span className="h-2 w-2 rounded-full bg-lb-orange" aria-label={`${groupCount} waiting`} /> : null}
                    <ChevronDown className={cn("h-4 w-4 text-lb-soft transition-transform duration-200", open ? "rotate-0" : "-rotate-90")} aria-hidden />
                  </button>
                ) : null}
                <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <div className="overflow-hidden">
                    <div className={cn("space-y-0.5", !collapsed && "mb-1 ml-[21px] mt-0.5 border-l border-lb-line pl-2.5")}>
                      {g.items.map((it) => renderItem(it, true))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        <div className={cn("shrink-0 space-y-3 border-t border-lb-line p-4", collapsed && "px-2")}>
          {!collapsed ? <div className="[@media(max-height:760px)]:hidden">{staff ? <SidebarHelp /> : <SidebarStreak />}</div> : null}
          <button
            type="button"
            onClick={onLogout}
            title={collapsed ? "Logout" : undefined}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-lb-soft transition-colors hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400",
              collapsed && "justify-center px-0",
            )}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
