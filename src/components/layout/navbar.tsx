"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { useQuery } from "@tanstack/react-query";
import { Bell, Menu, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardSearch } from "@/components/layout/dashboard-search";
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
import { cn, getInitials } from "@/lib/utils";
import type { User } from "@/types";

interface NavbarProps {
  user: User | null;
  onLogout: () => void;
  /** Opens the sidebar drawer on small screens. */
  onOpenMenu?: () => void;
}

export function Navbar({ user, onLogout, onOpenMenu }: NavbarProps) {
  const { setTheme, resolvedTheme } = useTheme();
  // the bell: unread notifications (one small count, refreshed every minute)
  const { data: unread = 0 } = useQuery({
    queryKey: ["notifications-unread", user?.id ?? ""],
    queryFn: () => notificationsApi.unreadCount().then((r) => r.data.unread),
    enabled: !!user,
    refetchInterval: 60_000,
  });

  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-16 items-center gap-4 border-b px-4 backdrop-blur-md sm:px-6",
        "border-brand-navy/12 bg-white/95",
        "shadow-[0_1px_0_0_rgba(11,31,58,0.06)]",
        "dark:border-white/20 dark:bg-brand-navy-ink/98",
      )}
    >
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 rounded-full text-brand-navy hover:bg-brand-navy/10 dark:text-white dark:hover:bg-white/15 lg:hidden"
        onClick={onOpenMenu}
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </Button>
      {/* Search: pages, courses, books (staff: their courses; admins: users) */}
      <DashboardSearch />

      <div className="ml-auto flex items-center gap-2">
        {/* Theme Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          className="rounded-full text-brand-navy hover:bg-brand-navy/10 dark:text-white dark:hover:bg-white/15"
        >
          <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>

        {/* Cart (courses and books) */}
        <ShoppingCartSheet className="flex h-10 w-10 items-center justify-center text-brand-navy hover:bg-brand-navy/10 dark:text-white dark:hover:bg-white/15" />

        {/* Notifications */}
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="relative rounded-full text-brand-navy hover:bg-brand-navy/10 dark:text-white dark:hover:bg-white/15"
        >
          <Link href="/dashboard/notifications" aria-label={unread ? `Notifications (${unread} unread)` : "Notifications"}>
            <Bell className="h-5 w-5" />
            {unread ? (
              <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-brand-navy-ink">
                {unread > 99 ? "99+" : unread}
              </span>
            ) : null}
          </Link>
        </Button>

        {/* Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="relative h-9 w-9 rounded-full ring-2 ring-brand-navy/15 ring-offset-2 hover:ring-brand-orange/40 dark:ring-white/40 dark:ring-offset-brand-navy-ink"
            >
              <Avatar className="h-9 w-9">
                {user?.avatar_url ? (
                  <AvatarImage src={user.avatar_url} alt={user.name} className="object-cover" />
                ) : null}
                <AvatarFallback className="bg-brand-navy text-sm font-semibold text-white dark:bg-white dark:text-brand-navy">
                  {user ? getInitials(user.name) : "U"}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium">{user?.name || "User"}</p>
                <p className="text-xs text-muted-foreground">{user?.email || ""}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onLogout} className="text-destructive cursor-pointer">
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
