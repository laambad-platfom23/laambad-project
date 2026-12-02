"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Award,
  Bell,
  BookMarked,
  FileQuestion,
  BookOpen,
  ChevronRight,
  GraduationCap,
  Info,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Moon,
  ShoppingCart,
  Sun,
  UserPlus,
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

/** The website's main pages (learning paths are reached from the home page and the footer, not from the menu). */
const LINKS = [
  { href: "/courses", label: "Courses", text: "All courses by category", icon: BookOpen },
  { href: "/diplomas", label: "Diplomas", text: "Several courses, one price", icon: Layers },
  { href: "/books", label: "Books", text: "Read and listen online", icon: BookMarked },
  { href: "/exam-prep", label: "Exam prep", text: "Practice exams with answers", icon: FileQuestion },
  { href: "/about", label: "About Laambad", text: "Who we are", icon: Info },
];

/**
 * The phone menu of the website. The important actions come first and are buttons (sign in / sign up /
 * Google, or my dashboard), then quick links, then the website pages; no form to fill inside the menu.
 */
export function MobileSiteMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const user = useAuthStore((s) => s.user);
  const logoutStore = useAuthStore((s) => s.logout);
  const cartCount = useCartStore((s) => s.items.length);
  const close = () => setOpen(false);
  const staff = !!user && isStaffUser(user);
  const home = user ? defaultDashboardPathForUser(user) : "/dashboard";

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

  const quick = user
    ? [
        ...(staff
          ? [{ href: "/dashboard/courses", label: "My courses", icon: BookOpen }]
          : [
              { href: "/dashboard/my-courses", label: "My courses", icon: BookOpen },
              { href: "/dashboard/certificates", label: "Certificates", icon: Award },
            ]),
        { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
        { href: "/cart", label: "Cart", icon: ShoppingCart, count: cartCount },
      ]
    : [];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20",
            className
          )}
          aria-label="Open the menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-[88vw] max-w-sm flex-col gap-0 p-0">
        <div className="flex items-center justify-between border-b border-border px-5 py-4 pr-12">
          <Logo size="sm" href="/" />
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Pages of the Laambad website and your account</SheetDescription>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* ── account: the most important buttons first ── */}
          {user ? (
            <div className="rounded-2xl bg-brand-navy p-4 text-white">
              <div className="flex items-center gap-3">
                <Avatar className="h-11 w-11 ring-2 ring-white/20">
                  {user.avatar_url ? <AvatarImage src={user.avatar_url} alt="" className="object-cover" /> : null}
                  <AvatarFallback className="bg-brand-orange text-sm font-bold text-white">{getInitials(user.name || "?")}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate font-bold">{user.name}</p>
                  <p className="truncate text-xs text-white/65">{user.email}</p>
                </div>
              </div>
              <Link
                href={home}
                onClick={close}
                className="mt-3 flex h-11 items-center justify-center gap-2 rounded-full bg-brand-orange text-sm font-semibold text-white transition hover:bg-brand-orange-hover"
              >
                <GraduationCap className="h-4 w-4" /> {staff ? "Open the dashboard" : "Continue learning"}
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-2xl bg-brand-navy p-4 text-white">
              <p className="font-bold">Welcome to Laambad</p>
              <p className="-mt-1.5 text-xs text-white/70">Sign in to continue your courses, or create a free account.</p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/login"
                  onClick={close}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-brand-orange text-sm font-semibold text-white transition hover:bg-brand-orange-hover"
                >
                  <LogIn className="h-4 w-4" /> Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={close}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-white text-sm font-semibold text-brand-navy transition hover:bg-white/90"
                >
                  <UserPlus className="h-4 w-4" /> Sign up
                </Link>
              </div>
              <ContinueWithGoogleButton className="h-11 rounded-full border-white/20" />
            </div>
          )}

          {/* ── quick links (signed in) ── */}
          {quick.length ? (
            <div className="grid grid-cols-2 gap-2">
              {quick.map((q) => (
                <Link
                  key={q.href + q.label}
                  href={q.href}
                  onClick={close}
                  className="relative flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-3 text-sm font-semibold transition hover:bg-muted"
                >
                  <q.icon className="h-4 w-4 text-brand" /> {q.label}
                  {"count" in q && q.count ? (
                    <span className="ml-auto rounded-full bg-brand-orange px-1.5 text-[11px] font-bold text-white">{q.count}</span>
                  ) : null}
                </Link>
              ))}
            </div>
          ) : null}

          {/* ── website pages ── */}
          <nav aria-label="Website pages">
            <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Explore</p>
            <ul className="overflow-hidden rounded-2xl border border-border bg-card">
              {LINKS.map(({ href, label, text, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={href} className="border-b border-border last:border-b-0">
                    <Link
                      href={href}
                      onClick={close}
                      className={cn("flex items-center gap-3 px-3 py-3 transition", active ? "bg-brand-soft" : "hover:bg-muted")}
                    >
                      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", active ? "bg-brand text-white" : "bg-muted text-foreground")}>
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block text-[15px] font-semibold", active ? "text-brand" : "text-foreground")}>{label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{text}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {!user ? (
            <Link
              href="/cart"
              onClick={close}
              className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 text-[15px] font-semibold hover:bg-muted"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted">
                <ShoppingCart className="h-[18px] w-[18px]" />
              </span>
              Cart
              {cartCount ? <span className="ml-auto rounded-full bg-brand-orange px-2 text-xs font-bold text-white">{cartCount}</span> : null}
            </Link>
          ) : null}
        </div>

        {/* ── bottom bar: always visible ── */}
        <div className="space-y-2 border-t border-border bg-background px-5 py-4">
          {!staff ? (
            <Link
              href="/instructor/apply"
              onClick={close}
              className="flex h-11 items-center justify-center gap-2 rounded-full border-2 border-brand-orange text-sm font-semibold text-brand-orange transition hover:bg-brand-orange hover:text-white"
            >
              <GraduationCap className="h-4 w-4" /> Be Instructor
            </Link>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="flex h-10 items-center justify-center gap-2 rounded-full border border-border text-sm font-semibold hover:bg-muted"
            >
              <Sun className="h-4 w-4 dark:hidden" />
              <Moon className="hidden h-4 w-4 dark:block" />
              <span className="dark:hidden">Dark mode</span>
              <span className="hidden dark:inline">Light mode</span>
            </button>
            {user ? (
              <button
                type="button"
                onClick={signOut}
                className="flex h-10 items-center justify-center gap-2 rounded-full border border-border text-sm font-semibold hover:bg-muted"
              >
                <LogOut className="h-4 w-4" /> Log out
              </button>
            ) : (
              <Link href="/forgot-password" onClick={close} className="flex h-10 items-center justify-center rounded-full border border-border text-sm font-semibold hover:bg-muted">
                Forgot password?
              </Link>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
