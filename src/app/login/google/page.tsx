"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import apiClient from "@/services/api/client";
import { authApi } from "@/services/api/auth";
import { useAuthStore } from "@/store/auth-store";
import { defaultDashboardPathForUser } from "@/lib/auth-routing";
import { safeNextPath } from "@/lib/safe-redirect";
import { postLoginPath } from "@/lib/post-login-path";
import { getApiErrorMessage } from "@/lib/utils";

/** A17: back from Google — trade the single-use ticket for a session, then continue. */
function GoogleFinish() {
  const search = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const { login, setUser, logout } = useAuthStore();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const ticket = search.get("ticket") ?? "";
    const next = safeNextPath(search.get("next"));
    (async () => {
      try {
        const { data } = await apiClient.post<{ access_token?: string; token?: string; refresh_token: string }>("/api/auth/google/finish", { ticket });
        login((data.access_token || data.token)!, data.refresh_token);
        const me = await authApi.me();
        setUser(me.data);
        await qc.invalidateQueries({ queryKey: ["dashboard-overview"] });
        toast.success("Signed in with Google");
        // A50: Google students confirm a WhatsApp number first
        router.replace(postLoginPath(me.data, next ?? defaultDashboardPathForUser(me.data)));
      } catch (err) {
        logout();
        toast.error(getApiErrorMessage(err, "Google sign-in failed. Please try again."));
        router.replace("/login");
      }
    })();
  }, [search, router, qc, login, setUser, logout]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center gap-2 bg-[#F3F5F8] text-muted-foreground dark:bg-brand-navy-ink">
      <Loader2 className="h-5 w-5 animate-spin" /> Signing you in…
    </div>
  );
}

export default function GoogleSignInPage() {
  return (
    <Suspense fallback={null}>
      <GoogleFinish />
    </Suspense>
  );
}
