"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { userCan } from "@/lib/auth-routing";
import type { Cap } from "@/lib/roles";

/**
 * A82 — a page for the admin and the team roles that have `cap` (editor / staff); everyone else is sent to the
 * dashboard. Same shape as useAdminOnlyPage, so pages switch by changing one line.
 */
export function useCapPage(cap: Cap, redirectTo = "/dashboard") {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const allowed = userCan(user, cap);

  useEffect(() => {
    if (user && !allowed) router.replace(redirectTo);
  }, [user, allowed, router, redirectTo]);

  return { user, admin: allowed, ready: Boolean(user) && allowed };
}
