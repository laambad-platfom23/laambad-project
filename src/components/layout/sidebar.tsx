"use client";

import { useEffect, useState } from "react";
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
  Bell,
  Settings,
  ChevronLeft,
  ChevronDown,
  LogOut,
  BrainCircuit,
  Award,
  CreditCard,
  MessageSquare,
  Library,
  Image as ImageIcon,
  ShoppingBag,
  Route,
  MessagesSquare,
  BookMarked,
  MessageCircle,
  ClipboardCheck,
  Video,
  Medal,
  Layers,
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
  Heart,
  Handshake,
  MessageCircleQuestion,
  Building2,
  PieChart,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { paymentsApi } from "@/services/api/payments";
import { reviewApi } from "@/services/api/course-features";
import { booksApi } from "@/services/api/student-features";
import { financeApi } from "@/services/api/finance";
import apiClient from "@/services/api/client";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Logo } from "@/components/ui/logo";
import { useAuthStore } from "@/store/auth-store";
import {
  isAdminUser,
  isStaffUser,
  type AuthLikeUser,
} from "@/lib/auth-routing";

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  /** When set, item is shown only if the predicate returns true. */
  visible?: (user: AuthLikeUser) => boolean;
  children?: { label: string; href: string; icon: React.ComponentType<{ className?: string }> }[];
  /** Live counter shown next to the label. */
  badge?: "pendingOrders" | "pendingReviews" | "pendingBooks" | "pendingWithdrawals" | "pendingApplications" | "pendingExamPreps" | "openQuestions";
  /** student tabs shown only when the student has one (a diploma / book bought, a learning path started) */
  needs?: "diplomas" | "books" | "paths";
};

/** Learners: My Learning first — no institute-wide admin stats or staff tools. */
const studentNavItems: NavItem[] = [
  // flat list (the former "My Learning" group's tabs are top-level items)
  { label: "My Learning", href: "/dashboard/my-learning", icon: GraduationCap },
  { label: "My courses", href: "/dashboard/my-courses", icon: BookOpen },
  // A44: the lessons planned for today / this week / month / year over all my courses
  { label: "My schedule", href: "/dashboard/schedule", icon: CalendarDays },
  // A17: streak history + leaderboard
  { label: "Streak report", href: "/dashboard/streak", icon: BarChart3 },
  { label: "Leaderboard", href: "/dashboard/leaderboard", icon: Trophy },
  // Phase 2: only the student's own paths / diplomas (all of them are on the website)
  { label: "My learning paths", href: "/dashboard/learning-paths", icon: Route, needs: "paths" },
  { label: "My diplomas", href: "/dashboard/bundles", icon: Layers, needs: "diplomas" },
  { label: "Live sessions", href: "/dashboard/live-sessions", icon: Video },
  { label: "Group discussion", href: "/dashboard/discussions", icon: MessagesSquare },
  { label: "E-Books", href: "/dashboard/books", icon: BookMarked, needs: "books" },
  { label: "Browse catalog", href: "/courses", icon: Library },
  { label: "Wishlist", href: "/dashboard/wishlist", icon: Heart },
  { label: "Quizzes", href: "/dashboard/quizzes", icon: BrainCircuit },
  // A20: practice exams (bought like a course / a book)
  { label: "Exam prep", href: "/dashboard/exam-prep", icon: FileQuestion },
  { label: "Assignments", href: "/dashboard/assignments", icon: ClipboardList },
  { label: "Resources", href: "/dashboard/resources", icon: FolderOpen },
  { label: "My notebook", href: "/dashboard/notes", icon: NotebookPen },
  { label: "Announcements", href: "/dashboard/announcements", icon: Megaphone },
  { label: "Certificates", href: "/dashboard/certificates", icon: Award },
  { label: "Payments", href: "/dashboard/payments", icon: CreditCard },
  // A20: refund to balance + the balance itself
  { label: "Balance & refunds", href: "/dashboard/wallet", icon: Wallet },
  { label: "Affiliate program", href: "/dashboard/affiliate", icon: Handshake },
  { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

/**
 * Staff nav — filtered by role/permissions.
 * Admin-only: Users, institute Enrollments (cancel/approve). Instructors share courses/content tools.
 */
const staffNavItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  // A21: reports & business analytics (filters + CSV)
  { label: "Reports", href: "/dashboard/reports", icon: ChartNoAxesCombined, visible: (u) => isAdminUser(u) },
  // A25: an instructor's own course analytics (the Courses + Learning reports on their courses)
  { label: "Course analytics", href: "/dashboard/reports", icon: PieChart, visible: (u) => !isAdminUser(u) },
  {
    label: "Orders & payments",
    href: "/dashboard/orders",
    icon: ShoppingBag,
    visible: (u) => isAdminUser(u),
    badge: "pendingOrders",
  },
  { label: "Refunds & balances", href: "/dashboard/refunds", icon: Undo2, visible: (u) => isAdminUser(u) },
  { label: "Coupons", href: "/dashboard/coupons", icon: TicketPercent, visible: (u) => isAdminUser(u) },
  // A18: discounts, commission and payouts
  { label: "Campaigns", href: "/dashboard/campaigns", icon: BadgePercent, visible: (u) => isAdminUser(u) },
  { label: "Earnings & commission", href: "/dashboard/earnings", icon: TrendingUp, visible: (u) => isAdminUser(u) },
  { label: "Withdrawals", href: "/dashboard/withdrawals", icon: Banknote, visible: (u) => isAdminUser(u), badge: "pendingWithdrawals" },
  { label: "My earnings", href: "/dashboard/earnings", icon: Wallet, visible: (u) => !isAdminUser(u) },
  { label: "Courses", href: "/dashboard/courses", icon: BookOpen },
  {
    label: "Course reviews",
    href: "/dashboard/course-reviews",
    icon: ClipboardCheck,
    visible: (u) => isAdminUser(u),
    badge: "pendingReviews",
  },
  { label: "Live sessions", href: "/dashboard/live-sessions", icon: Video },
  {
    label: "Course categories",
    href: "/dashboard/course-categories",
    icon: Tags,
    visible: (u) => isAdminUser(u),
  },
  {
    label: "Site CMS",
    href: "/dashboard/site",
    icon: ImageIcon,
    visible: (u) => isAdminUser(u),
  },
  {
    label: "Enrollments",
    href: "/dashboard/enrollments",
    icon: GraduationCap,
    visible: (u) => isAdminUser(u),
  },
  // Phase 2: an instructor sees only their own students
  { label: "My students", href: "/dashboard/students", icon: Users, visible: (u) => !isAdminUser(u) },
  { label: "Assignments", href: "/dashboard/assignments", icon: ClipboardList },
  { label: "Q&A", href: "/dashboard/questions", icon: MessageCircleQuestion, badge: "openQuestions" },
  { label: "Quiz attempts", href: "/dashboard/quiz-attempts", icon: BrainCircuit },
  { label: "Streak report", href: "/dashboard/streak", icon: BarChart3 },
  { label: "Leaderboard", href: "/dashboard/leaderboard", icon: Trophy },
  // A38: streak badge levels and their gifts
  { label: "Badges & gifts", href: "/dashboard/badges", icon: Award, visible: (u) => isAdminUser(u) },
  { label: "Learning paths", href: "/dashboard/learning-paths", icon: Route, visible: (u) => isAdminUser(u) },
  { label: "E-Books", href: "/dashboard/books/manage", icon: BookMarked, visible: (u) => isAdminUser(u), badge: "pendingBooks" },
  // Phase 2: instructors add books like courses (an admin reviews them)
  { label: "My books", href: "/dashboard/books/manage", icon: BookMarked, visible: (u) => !isAdminUser(u) },
  // A20: practice exams (instructors build them, an admin reviews and publishes)
  { label: "Exam prep", href: "/dashboard/exam-preps", icon: FileQuestion, badge: "pendingExamPreps" },
  { label: "Diplomas", href: "/dashboard/bundles", icon: Layers, visible: (u) => isAdminUser(u) },
  { label: "Certificate templates", href: "/dashboard/certificate-templates", icon: Medal, visible: (u) => isAdminUser(u) },
  { label: "Group discussion", href: "/dashboard/discussions", icon: MessagesSquare },
  { label: "WhatsApp", href: "/dashboard/whatsapp", icon: MessageCircle, visible: (u) => isAdminUser(u) },
  { label: "Reviews", href: "/dashboard/reviews", icon: MessageSquare },
  { label: "Announcements", href: "/dashboard/announcements", icon: Megaphone, visible: (u) => !isAdminUser(u) },
  { label: "Instructor applications", href: "/dashboard/instructor-applications", icon: GraduationCap, visible: (u) => isAdminUser(u), badge: "pendingApplications" },
  { label: "Training providers", href: "/dashboard/providers", icon: Building2, visible: (u) => isAdminUser(u) },
  { label: "Affiliates", href: "/dashboard/affiliates", icon: Handshake, visible: (u) => isAdminUser(u) },
  {
    label: "Users",
    href: "/dashboard/users",
    icon: Users,
    visible: (u) => isAdminUser(u),
  },
  { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
  // A21: system management
  { label: "Notification center", href: "/dashboard/notification-center", icon: Inbox, visible: (u) => isAdminUser(u) },
  { label: "Notification settings", href: "/dashboard/notification-settings", icon: BellRing, visible: (u) => isAdminUser(u) },
  { label: "FAQ", href: "/dashboard/faqs", icon: HelpCircle, visible: (u) => isAdminUser(u) },
  { label: "Security & audit", href: "/dashboard/security", icon: ShieldCheck, visible: (u) => isAdminUser(u) },
  { label: "Backups", href: "/dashboard/backups", icon: DatabaseBackup, visible: (u) => isAdminUser(u) },
  { label: "Storage (AWS)", href: "/dashboard/storage", icon: Cloud, visible: (u) => isAdminUser(u) },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

/** Phase 2: every page of this user's menu (groups flattened) — the header search finds pages here. */
export function dashboardNavFor(user: AuthLikeUser | null | undefined) {
  const items = (isStaffUser(user) ? staffNavItems : studentNavItems).filter((item) => !item.visible || (user ? item.visible(user) : false));
  const out: { label: string; href: string; icon: React.ComponentType<{ className?: string }> }[] = [];
  for (const it of items) {
    out.push({ label: it.label, href: it.href, icon: it.icon });
    for (const ch of it.children ?? []) out.push({ label: `${it.label} · ${ch.label}`, href: ch.href, icon: ch.icon });
  }
  return out;
}

/** Exact index vs nested paths (e.g. /dashboard/research vs /dashboard/research/categories). */
function pathMatchesChild(pathname: string, childHref: string): boolean {
  if (pathname === childHref) return true;
  if (childHref === "/dashboard/research") return false;
  return pathname.startsWith(`${childHref}/`);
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

const navInactive =
  "text-white/85 hover:bg-white/15 hover:text-white";
const navActive =
  "bg-white font-semibold text-brand-navy shadow-md";
const subNavInactive = "text-white/75 hover:bg-white/12 hover:text-white";
const subNavActive =
  "bg-white font-semibold text-brand-navy shadow-sm";
const parentOpenStyle =
  "border border-white/25 bg-white/15 text-white shadow-inner";

export function Sidebar({ onLogout, collapsed: collapsedDesktop, onToggleCollapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  const user = useAuthStore((s) => s.user);
  const navItems = (isStaffUser(user) ? staffNavItems : studentNavItems).filter(
    (item) => !item.visible || item.visible(user),
  );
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
    enabled: showOrders,
    refetchInterval: 120_000,
  });
  // A14: books instructors sent for review
  const { data: pendingBooks } = useQuery({
    queryKey: ["admin-pending-books"],
    queryFn: () => booksApi.pendingCount().then((r) => r.data.total),
    enabled: showOrders,
    refetchInterval: 120_000,
  });
  // A19: "Become an instructor" applications waiting for an admin
  const { data: pendingApplications } = useQuery({
    queryKey: ["instructor-applications-count"],
    queryFn: () => apiClient.get<{ total: number }>("/api/v1/admin/instructor-applications/count").then((r) => r.data.total),
    enabled: showOrders,
    refetchInterval: 300_000,
  });
  // students: hide "My diplomas" / "Books" / "My learning paths" until they have one
  const { data: myNav } = useQuery({
    queryKey: ["student-nav", user?.id ?? ""],
    queryFn: () => apiClient.get<{ diplomas: number; books: number; paths: number }>("/api/v1/me/nav").then((r) => r.data),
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
    enabled: showOrders,
    refetchInterval: 300_000,
  });
  // A25: lesson questions waiting for an answer (instructor: own courses; admin: all)
  const { data: openQuestions } = useQuery({
    queryKey: ["staff-open-questions"],
    queryFn: () => apiClient.get<{ count: number }>("/api/v1/staff/questions/count").then((r) => r.data.count),
    enabled: !!user && isStaffUser(user),
    refetchInterval: 300_000,
  });
  const badgeValue = (b?: NavItem["badge"]) =>
    b === "openQuestions" && openQuestions
      ? openQuestions
      : b === "pendingExamPreps" && pendingExamPreps
      ? pendingExamPreps
      : b === "pendingOrders" && pending
      ? pending
      : b === "pendingReviews" && pendingReviews
        ? pendingReviews
        : b === "pendingBooks" && pendingBooks
          ? pendingBooks
          : b === "pendingWithdrawals" && pendingWithdrawals
            ? pendingWithdrawals
            : b === "pendingApplications" && pendingApplications
              ? pendingApplications
              : 0;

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

  const toggleMenu = (label: string) => {
    setOpenMenus((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  return (
    <>
    {/* mobile backdrop */}
    <div
      className={cn(
        "fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] transition-opacity lg:hidden",
        mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      onClick={onCloseMobile}
      aria-hidden
    />
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 flex h-[100dvh] flex-col border-r transition-all duration-300 ease-in-out",
        mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        "border-brand-navy-deep bg-brand-navy",
        "shadow-[6px_0_32px_-12px_rgba(11,31,58,0.55)]",
        "dark:border-white/10 dark:bg-brand-navy-deep",
        collapsed ? "w-[70px]" : "w-[268px]",
      )}
    >
      <div
        className={cn(
          "flex h-16 items-center justify-between px-4",
          "border-b border-white/10 dark:border-white/10",
        )}
      >
        {/* collapsed: the header only holds the centred expand arrow (the logo would collide with it) */}
        {!collapsed ? <Logo size="sm" href={logoHref} variant="dark" /> : null}
        {/* mobile: close the drawer */}
        <button
          type="button"
          onClick={onCloseMobile}
          className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close menu"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      </div>

      {/* desktop: collapse / expand handle on the sidebar edge, level with the header line */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className={cn(
          "absolute top-[18px] z-50 hidden h-7 w-7 items-center justify-center rounded-md lg:flex",
          collapsed ? "left-1/2 -translate-x-1/2" : "right-2",
          "text-white/60 transition-colors duration-200 hover:text-brand-orange-bright",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50",
        )}
      >
        <ChevronLeft className={cn("h-5 w-5 transition-transform duration-300", collapsed && "rotate-180")} />
      </button>

      <Separator className="bg-white/10 dark:bg-white/10" />

      <nav className="scroll-visible-dark flex-1 space-y-1.5 overflow-y-auto overscroll-contain py-4 pl-3 pr-2">
        {navItems.filter((item) => !item.needs || (myNav?.[item.needs] ?? 0) > 0).map((item) => {
          const isParentActive = item.children
            ? item.children.some((ch) => pathMatchesChild(pathname, ch.href)) ||
              pathname.startsWith(`${item.href}/`)
            : item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          const isOpen = !!openMenus[item.label];

          if (item.children) {
            return (
              <div key={item.label}>
                <button
                  type="button"
                  onClick={() => {
                    if (!collapsed) toggleMenu(item.label);
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                    collapsed && "justify-center px-2",
                    isOpen && !collapsed ? parentOpenStyle : navInactive,
                    isParentActive && !isOpen && "text-white ring-1 ring-white/40",
                  )}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="flex-1 text-left">{item.label}</span>
                      <ChevronDown
                        className={cn("h-4 w-4 shrink-0 transition-transform duration-200", isOpen && "rotate-180")}
                      />
                    </>
                  )}
                </button>
                {!collapsed && isOpen && (
                  <div className="ml-3 mt-1.5 space-y-0.5 border-l-2 border-brand-navy/55 pl-3 pt-0.5">
                    {item.children.map((child) => {
                      const isChildActive = pathMatchesChild(pathname, child.href);
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-200",
                            isChildActive ? subNavActive : subNavInactive,
                          )}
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
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                isParentActive ? navActive : navInactive,
                collapsed && "justify-center px-2",
              )}
            >
              <span className="relative shrink-0">
                <item.icon className="h-5 w-5" />
                {collapsed && badgeValue(item.badge) ? (
                  <span className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 rounded-full bg-brand-orange ring-2 ring-brand-navy" />
                ) : null}
              </span>
              {!collapsed && <span className="flex-1">{item.label}</span>}
              {!collapsed && badgeValue(item.badge) ? (
                <span className="min-w-[1.5rem] rounded-full bg-brand-orange px-1.5 py-0.5 text-center text-[11px] font-bold leading-none text-white">
                  {badgeValue(item.badge) > 99 ? "99+" : badgeValue(item.badge)}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <Separator className="bg-white/10 dark:bg-white/10" />

      <div className="space-y-2 p-3">
        <Button
          variant="ghost"
          className={cn(
            "w-full justify-start gap-3 rounded-xl text-white/80 hover:bg-white/10 hover:text-white dark:text-white/75",
            collapsed && "justify-center px-2",
          )}
          onClick={onLogout}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </Button>

      </div>
    </aside>
    </>
  );
}
