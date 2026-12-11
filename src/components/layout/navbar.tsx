"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useQuery } from "@tanstack/react-query";
import { Bell, ChevronDown, Headset, LogOut, Menu, Moon, Plus, Settings, Sun } from "lucide-react";
import { DashboardSearch } from "@/components/layout/dashboard-search";
import { dashboardPageFor } from "@/components/layout/sidebar";
import { ThemeToggle } from "@/components/home/lb-header";
import { notificationsApi } from "@/services/api/notifications";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { ShoppingCartSheet } from "@/components/cart/shopping-cart-sheet";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";
import { isAdminUser, isInstructorUser, isStaffUser, isTeamUser, userCan } from "@/lib/auth-routing";
import { ROLE_LABELS } from "@/lib/roles";
import { cn, getInitials } from "@/lib/utils";
import type { User } from "@/types";

interface NavbarProps {
  user: User | null;
  onLogout: () => void;
  /** Opens the sidebar drawer on small screens. */
  onOpenMenu?: () => void;
}

const iconBtn =
  "relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-lb-line bg-lb-card text-lb-ink transition-colors hover:border-lb-orange/60 hover:bg-lb-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60";

function roleLabel(user: User | null) {
  if (!user) return "";
  if (isAdminUser(user)) return "Admin";
  // A82: editor / staff
  if (isTeamUser(user)) return ROLE_LABELS[(user.role ?? "").toLowerCase()] ?? "Team";
  if (isStaffUser(user)) return "Instructor";
  return "Student";
}

/**
 * A60 (Figma "Top header", 76px): page title + subtitle, search with Ctrl K, quick create (staff), cart, notifications
 * with the unread count, theme switch, support and the profile chip (menu with settings + log out).
 */
export function Navbar({ user, onLogout, onOpenMenu }: NavbarProps) {
  const pathname = usePathname();
  const { setTheme, resolvedTheme } = useTheme();
  // the bell: unread notifications (one small count, refreshed every minute)
  const { data: unread = 0 } = useQuery({
    queryKey: ["notifications-unread", user?.id ?? ""],
    queryFn: () => notificationsApi.unreadCount().then((r) => r.data.unread),
    enabled: !!user,
    refetchInterval: 60_000,
  });

  const staff = !!user && isStaffUser(user);
  const page = dashboardPageFor(user, pathname);
  const home = pathname === "/dashboard" || pathname === "/dashboard/my-learning";
  const first = user?.name?.trim().split(/\s+/)[0] ?? "";
  const title = home ? "Dashboard" : page?.label ?? "Dashboard";
  const subtitle = home ? `Welcome back${first ? `, ${first}` : ""}` : page?.group || "Laambad";

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2.5 border-b border-lb-line bg-lb-card/90 px-4 backdrop-blur-md sm:gap-3 sm:px-6 lg:h-[76px] lg:px-7">
      <button type="button" className={cn(iconBtn, "lg:hidden")} onClick={onOpenMenu} aria-label="Open menu">
        <Menu className="h-[18px] w-[18px]" />
      </button>

      <div className="mr-2 hidden min-w-0 shrink-0 flex-col lg:flex xl:mr-4">
        <h1 className="m-0 truncate text-[22px] font-bold leading-[27px] tracking-[-0.01em] text-lb-ink">{title}</h1>
        <p className="m-0 mt-0.5 truncate text-[13px] leading-4 text-lb-soft">{subtitle}</p>
      </div>

      {/* Search: pages, courses, books (staff: their courses; admins: users) */}
      <DashboardSearch className="lg:max-w-[280px]" />

      <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-2.5">
        {staff && (isInstructorUser(user) || userCan(user, "courses.edit")) ? (
          <Link
            href="/dashboard/courses"
            className="hidden h-[40px] items-center gap-2 rounded-xl bg-lb-orange px-4 text-sm font-semibold text-lb-navy shadow-lb-orange transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60 xl:inline-flex"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} /> Quick create
          </Link>
        ) : null}

        {/* Cart (courses and books) */}
        <ShoppingCartSheet className={cn(iconBtn, "p-0 [&_svg]:h-[18px] [&_svg]:w-[18px]")} />

        {/* Notifications */}
        <Link href="/dashboard/notifications" className={iconBtn} aria-label={unread ? `Notifications (${unread} unread)` : "Notifications"}>
          <Bell className="h-[18px] w-[18px]" />
          {unread ? (
            <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-lb-orange px-1 text-[10px] font-bold leading-none text-lb-navy ring-2 ring-lb-card">
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </Link>

        <ThemeToggle className="hidden md:flex" />

        <a href={LAAMBAD_CONTACT.whatsappUrl} target="_blank" rel="noopener noreferrer" className={cn(iconBtn, "hidden xl:flex")} aria-label="Support on WhatsApp" title="Support">
          <Headset className="h-[18px] w-[18px]" />
        </a>

        {/* Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-[42px] items-center gap-2.5 rounded-full border border-transparent p-0.5 pr-0.5 transition-colors hover:border-lb-line hover:bg-lb-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60 xl:pr-2"
              aria-label="Account menu"
            >
              <Avatar className="h-9 w-9 lg:h-10 lg:w-10">
                {user?.avatar_url ? <AvatarImage src={user.avatar_url} alt={user.name} className="object-cover" /> : null}
                <AvatarFallback className="bg-lb-navy text-sm font-bold text-lb-orange">{user ? getInitials(user.name) : "U"}</AvatarFallback>
              </Avatar>
              <span className="hidden min-w-0 max-w-[110px] flex-col text-left xl:flex">
                <span className="truncate text-sm font-semibold leading-[17px] text-lb-ink">{user?.name || "User"}</span>
                <span className="truncate text-xs leading-[15px] text-lb-soft">{roleLabel(user)}</span>
              </span>
              <ChevronDown className="hidden h-4 w-4 text-lb-soft xl:block" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-60 rounded-xl p-1.5" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-semibold">{user?.name || "User"}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email || ""}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
              <Link href="/dashboard/settings">
                <Settings className="mr-2 h-4 w-4" /> Settings
              </Link>
            </DropdownMenuItem>
            {/* phones / tablets: the theme switch and support live here */}
            <DropdownMenuItem className="cursor-pointer rounded-lg md:hidden" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
              {resolvedTheme === "dark" ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
              {resolvedTheme === "dark" ? "Light mode" : "Dark mode"}
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="cursor-pointer rounded-lg xl:hidden">
              <a href={LAAMBAD_CONTACT.whatsappUrl} target="_blank" rel="noopener noreferrer">
                <Headset className="mr-2 h-4 w-4" /> Support
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onLogout} className="cursor-pointer rounded-lg text-destructive focus:text-destructive">
              <LogOut className="mr-2 h-4 w-4" /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
