"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { safeNextPath } from "@/lib/safe-redirect";

type Props = {
  className?: string;
  /** where to go after signing in (same-site path) */
  next?: string | null;
  label?: string;
};

/**
 * A17: "Continue with Google" — signs in to the account with the same (Google-verified) e-mail, or creates a
 * new student account. The server does the OAuth round trip (/api/auth/google/start → Google → callback).
 */
export function ContinueWithGoogleButton({ className, next, label = "Continue with Google" }: Props) {
  const [busy, setBusy] = useState(false);
  const safe = safeNextPath(next ?? null);
  return (
    <Button
      type="button"
      variant="outline"
      disabled={busy}
      className={cn(
        "h-11 w-full gap-2 border border-brand-navy/25 bg-white font-semibold text-brand-navy shadow-sm",
        "hover:bg-[#F5F8FD] dark:border-white/40 dark:bg-white dark:text-brand-navy dark:hover:bg-white/95",
        className
      )}
      onClick={() => {
        setBusy(true);
        window.location.href = `/api/auth/google/start${safe ? `?next=${encodeURIComponent(safe)}` : ""}`;
      }}
    >
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleGlyph className="h-5 w-5 shrink-0" aria-hidden />}
      {label}
    </Button>
  );
}

function GoogleGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}
