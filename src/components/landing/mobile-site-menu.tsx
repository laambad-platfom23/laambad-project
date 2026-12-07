"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Award,
  Bell,
  BookMarked,
  BookOpen,
  ChevronRight,
  FileQuestion,
  GraduationCap,
  HelpCircle,
  Home,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Route,
  ShoppingCart,
  Sun,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Logo } from "@/components/ui/logo";
import { ContinueWithGoogleButton } from "@/components/auth/continue-with-google-button";
import { authApi } from "@/services/api/auth";
import { useAuthStore } from "@/store/auth-store";
import { useCartStore } from "@/store/cart-store";
import { defaultDashboardPathForUser, isStaffUser } from "@/lib/auth-routing";
import { cn, getInitials } from "@/lib/utils";

type Item = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; count?: number };

/** The website's main pages */
const EXPLORE: Item[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/diplomas", label: "Diplomas", icon: Layers },
  { href: "/learning-paths", label: "Learning paths", icon: Route },
  { href: "/books", label: "E-Books", icon: BookMarked },
  { href: "/exam-prep", label: "Exam prep", icon: FileQuestion },
];

const MORE: Item[] = [
  { href: "/instructors", label: "Instructors", icon: Users },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/faq", label: "Help center", icon: HelpCircle },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <nav aria-label={title}>
      <p className="m-0 mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-lb-soft">{title}</p>
      <ul className="m-0 list-none space-y-0.5 p-0">{children}</ul>
    </nav>
  );
}

function Row({ item, active, onClick }: { item: Item; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <li>
      <Link
        href={item.href}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors",
          active ? "bg-lb-orange/[0.12] text-lb-ink" : "text-lb-ink hover:bg-lb-muted",
        )}
      >
        <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-lb-orange" : "text-lb-soft group-hover:text-lb-ink")} />
        <span className="flex-1 truncate">{item.label}</span>
        {item.count ? (
          <span className="min-w-[20px] rounded-full bg-lb-orange px-1.5 text-center text-[11px] font-bold leading-5 text-lb-navy">{item.count}</span>
        ) : active ? (
          <span className="h-1.5 w-1.5 rounded-full bg-lb-orange" aria-hidden />
        ) : (
          <ChevronRight className="h-4 w-4 text-lb-soft/60" aria-hidden />
        )}
      </Link>
    </li>
  );
}

/** Light / dark as a small two-button switch */
function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  const opt = (on: boolean) =>
    cn("flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition-colors", on ? "bg-lb-card text-lb-ink shadow-sm" : "text-lb-soft hover:text-lb-ink");
  return (
    <div className="flex items-center justify-between gap-3 px-3">
      <span className="text-sm font-medium text-lb-ink">Appearance</span>
      <div className="flex w-[168px] rounded-xl bg-lb-muted p-1" role="radiogroup" aria-label="Theme">
        <button type="button" role="radio" aria-checked={!dark} onClick={() => setTheme("light")} className={opt(!dark)}>
          <Sun className="h-3.5 w-3.5" /> Light
        </button>
        <button type="button" role="radio" aria-checked={dark} onClick={() => setTheme("dark")} className={opt(dark)}>
          <Moon className="h-3.5 w-3.5" /> Dark
        </button>
      </div>
    </div>
  );
}

/**
 * The phone menu of the website (A67 redesign): logo on top, the pages as clean rows in sections (Explore, My
 * account, More), appearance switch, and the account actions pinned at the bottom (sign in / sign up / Google, or the
 * signed-in user with "Continue learning" and log out).
 */
export function MobileSiteMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logoutStore = useAuthStore((s) => s.logout);
  const cartCount = useCartStore((s) => s.items.length);
  const close = () => setOpen(false);
  const staff = !!user && isStaffUser(user);
  const home = user ? defaultDashboardPathForUser(user) : "/dashboard";
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  const signOut = async () => {
    try {
      await authApi.logout();
    } catch {
      /* the session ends here anyway */
    }
    logoutStore();
    close();
    toast.success("Signed out");
    router.push("/");
  };

  const account: Item[] = user
    ? [
        { href: home, label: staff ? "Dashboard" : "My dashboard", icon: LayoutDashboard },
        ...(staff
          ? [{ href: "/dashboard/courses", label: "My courses", icon: BookOpen }]
          : [
              { href: "/dashboard/my-courses", label: "My courses", icon: BookOpen },
              { href: "/dashboard/certificates", label: "Certificates", icon: Award },
            ]),
        { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
        { href: "/cart", label: "Cart", icon: ShoppingCart, count: cartCount },
      ]
    : [{ href: "/cart", label: "Cart", icon: ShoppingCart, count: cartCount }];

  const more: Item[] = [...MORE, ...(!staff ? [{ href: "/instructor/apply", label: "Become an instructor", icon: GraduationCap }] : [])];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20",
            className,
          )}
          aria-label="Open the menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-[86vw] max-w-[360px] flex-col gap-0 border-l border-lb-line bg-lb-card p-0 text-lb-ink">
        <div className="flex h-[68px] shrink-0 items-center border-b border-lb-line px-5 pr-12">
          <Logo size="sm" href="/" />
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Pages of the Laambad website and your account</SheetDescription>
        </div>

        <div className="lb-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <Section title="Explore">
            {EXPLORE.map((it) => (
              <Row key={it.href} item={it} active={isActive(it.href)} onClick={close} />
            ))}
          </Section>

          <Section title={user ? "My account" : "Shopping"}>
            {account.map((it) => (
              <Row key={it.href + it.label} item={it} active={isActive(it.href)} onClick={close} />
            ))}
          </Section>

          <Section title="More">
            {more.map((it) => (
              <Row key={it.href} item={it} active={isActive(it.href)} onClick={close} />
            ))}
          </Section>

          <div className="border-t border-lb-line pt-4">
            <ThemeSwitch />
          </div>
        </div>

        {/* ── account actions: always visible at the bottom ── */}
        <div className="shrink-0 border-t border-lb-line bg-lb-card px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5">
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10 ring-2 ring-lb-line">
                  {user.avatar_url ? <AvatarImage src={user.avatar_url} alt="" className="object-cover" /> : null}
                  <AvatarFallback className="bg-lb-orange text-sm font-bold text-lb-navy">{getInitials(user.name || "?")}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="m-0 truncate text-sm font-semibold text-lb-ink">{user.name}</p>
                  <p className="m-0 truncate text-xs text-lb-soft">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-lb-line text-lb-soft transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-600"
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
              <Link
                href={home}
                onClick={close}
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-lb-orange text-sm font-semibold text-lb-navy shadow-lb-orange transition hover:brightness-105"
              >
                <GraduationCap className="h-4 w-4" /> {staff ? "Open the dashboard" : "Continue learning"}
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={close}
                  className="flex h-11 items-center justify-center rounded-xl border border-lb-line text-sm font-semibold text-lb-ink transition hover:border-lb-orange/60 hover:bg-lb-muted"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  onClick={close}
                  className="flex h-11 items-center justify-center rounded-xl bg-lb-orange text-sm font-semibold text-lb-navy shadow-lb-orange transition hover:brightness-105"
                >
                  Sign up free
                </Link>
              </div>
              <ContinueWithGoogleButton className="h-11 rounded-xl" />
              <Link href="/forgot-password" onClick={close} className="block pt-0.5 text-center text-xs font-medium text-lb-soft hover:text-lb-accent">
                Forgot your password?
              </Link>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
