"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { BookMarked, BookOpen, Eye, EyeOff, GraduationCap, Info, Layers, LayoutDashboard, Loader2, LogOut, Menu, Route } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/ui/logo";
import { authApi } from "@/services/api/auth";
import { useAuthStore } from "@/store/auth-store";
import { defaultDashboardPathForUser, isStaffUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage, getInitials } from "@/lib/utils";

const LINKS = [
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/books", label: "Books", icon: BookMarked },
  { href: "/diplomas", label: "Diplomas", icon: Layers },
  { href: "/learning-paths", label: "Learning paths", icon: Route },
  { href: "/about", label: "About", icon: Info },
];

/** Signed out: sign in right here (students); same steps as the login page. */
function QuickSignIn({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { login, setUser, logout } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Please fill in all fields");
      return;
    }
    setBusy(true);
    try {
      const { data } = await authApi.login({ email: email.trim().toLowerCase(), password });
      login(data.access_token || data.token, data.refresh_token);
      let profile;
      try {
        profile = (await authApi.me()).data;
        setUser(profile);
      } catch {
        logout();
        toast.error("Signed in but could not load your profile. Try again.");
        return;
      }
      if (isStaffUser(profile)) {
        logout();
        toast.error("Staff and instructors must sign in at the dashboard — not on the student page.");
        onDone();
        router.push("/dashboard");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
      toast.success("Welcome back!");
      onDone();
      const target = defaultDashboardPathForUser(profile);
      router.push(profile.email_verified === false ? `/verify-email?next=${encodeURIComponent(target)}` : target);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Invalid credentials"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4">
      <div>
        <p className="font-bold text-foreground">Sign in</p>
        <p className="text-xs text-muted-foreground">Continue your courses where you left off.</p>
      </div>
      <Input
        type="text"
        autoComplete="username"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email or username"
        aria-label="Email or username"
        className="h-11 rounded-xl bg-background"
      />
      <div className="relative">
        <Input
          type={show ? "text" : "password"}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          aria-label="Password"
          className="h-11 rounded-xl bg-background pr-11"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground hover:bg-muted"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <button
        type="submit"
        disabled={busy}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#E84A27] text-sm font-semibold text-white shadow-sm transition hover:bg-[#D03F1F] disabled:opacity-70"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Sign in
      </button>
      <div className="flex items-center justify-between text-xs">
        <Link href="/forgot-password" onClick={onDone} className="font-medium text-brand hover:underline">
          Forgot password?
        </Link>
        <Link href="/register" onClick={onDone} className="font-semibold text-foreground hover:underline">
          No account? Sign up
        </Link>
      </div>
    </form>
  );
}

/** Phase 2: the phone menu of the website — every header link, sign in (or your account) and Be Instructor. */
export function MobileSiteMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logoutStore = useAuthStore((s) => s.logout);
  const close = () => setOpen(false);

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
      <SheetContent side="right" className="flex w-[88vw] max-w-sm flex-col gap-0 overflow-y-auto p-0">
        <div className="flex items-center justify-between border-b border-border px-5 py-4 pr-12">
          <Logo size="sm" href="/" />
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Pages of the Laambad website and your account</SheetDescription>
        </div>

        <div className="space-y-5 px-5 py-5">
          {user ? (
            <div className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-11 w-11">
                  {user.avatar_url ? <AvatarImage src={user.avatar_url} alt="" className="object-cover" /> : null}
                  <AvatarFallback className="bg-brand-soft text-sm font-bold text-brand">{getInitials(user.name || "?")}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate font-bold">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={defaultDashboardPathForUser(user)}
                  onClick={close}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#0B1F3A] text-sm font-semibold text-white dark:bg-white dark:text-[#0B1F3A]"
                >
                  <LayoutDashboard className="h-4 w-4" /> My dashboard
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-border text-sm font-semibold hover:bg-muted"
                >
                  <LogOut className="h-4 w-4" /> Log out
                </button>
              </div>
            </div>
          ) : (
            <QuickSignIn onDone={close} />
          )}

          <nav aria-label="Website pages">
            <ul className="space-y-1">
              {LINKS.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={close}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-semibold transition",
                        active ? "bg-brand-soft text-brand" : "text-foreground hover:bg-muted"
                      )}
                    >
                      <Icon className={cn("h-5 w-5", active ? "text-brand" : "text-muted-foreground")} />
                      {label}
                    </Link>
                  </li>
                );
              })}
              {user ? (
                <li>
                  <Link href={defaultDashboardPathForUser(user)} onClick={close} className="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-semibold hover:bg-muted">
                    <GraduationCap className="h-5 w-5 text-muted-foreground" /> My learning
                  </Link>
                </li>
              ) : null}
            </ul>
          </nav>

          <Link
            href="/instructor"
            onClick={close}
            className="flex items-center justify-center gap-2 rounded-full border-2 border-[#E84A27] px-4 py-3 text-sm font-semibold text-[#E84A27] transition hover:bg-[#E84A27] hover:text-white"
          >
            <GraduationCap className="h-4 w-4" /> Be Instructor
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
