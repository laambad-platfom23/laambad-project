"use client";

import { Suspense } from "react";
import { AdminLoginForm } from "@/components/auth/admin-login-form";

/** A82: Editor / Staff sign-in (laambad.online/staff and /editor show the same page). */
export default function TeamLoginRoute() {
  return (
    <Suspense fallback={<div className="flex min-h-svh items-center justify-center">Loading…</div>}>
      <AdminLoginForm audience="team" />
    </Suspense>
  );
}
