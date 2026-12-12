"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import { authApi } from "@/services/api/auth";
import { Button } from "@/components/ui/button";
import { AuthCard, AuthPageShell, authField, authInput, authPrimary, authSecondary } from "@/components/auth/auth-page-shell";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { passkeysApi } from "@/services/api/student-features";
import { ContinueWithGoogleButton } from "@/components/auth/continue-with-google-button";
import { postLoginPath } from "@/lib/post-login-path";
import { CodeLoginDialog } from "@/components/auth/code-login-dialog";
import { KeyRound } from "lucide-react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { defaultDashboardPathForUser, isStaffUser } from "@/lib/auth-routing";
import { safeNextPath } from "@/lib/safe-redirect";

const fieldShell = authField;

const fieldInput = authInput;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { login, setUser, logout } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  // A46: sign in with an e-mailed code (no password)
  const [codeOpen, setCodeOpen] = useState(false);
  const [passkeySupported, setPasskeySupported] = useState(false);
  useEffect(() => setPasskeySupported(browserSupportsWebAuthn()), []);
  // A17: back from Google with an error
  useEffect(() => {
    const g = searchParams.get("google");
    if (!g) return;
    const msg =
      g === "disabled"
        ? "This account is disabled."
        : g === "cancelled"
          ? "Google sign-in was cancelled."
          : g === "unavailable"
            ? "Google sign-in is not available right now."
            : "Google sign-in failed. Please try again.";
    toast.error(msg);
  }, [searchParams]);

  /** After the server returned tokens (password or passkey): load the profile and go on. */
  const finishLogin = async (data: { access_token?: string; token?: string; refresh_token: string }) => {
    login((data.access_token || data.token)!, data.refresh_token);
    let profile;
    try {
      const me = await authApi.me();
      profile = me.data;
      setUser(profile);
    } catch {
      logout();
      toast.error("Signed in but could not load your profile. Try again.");
      return;
    }
    if (isStaffUser(profile)) {
      logout();
      const r = String(profile.role ?? profile.role_slug ?? "").toLowerCase();
      const to = r === "admin" ? "/admin" : r === "editor" || r === "staff" ? "/staff" : "/instructor";
      toast.error(r === "admin" ? "Administrators sign in at laambad.online/admin." : to === "/staff" ? "Editors and staff sign in at laambad.online/staff." : "Instructors sign in at laambad.online/instructor.");
      router.push(to);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
    toast.success("Welcome back!");
    const nextPath = safeNextPath(searchParams.get("next"));
    // A50: WhatsApp number, then e-mail, then the page they wanted
    router.push(postLoginPath(profile, nextPath ?? defaultDashboardPathForUser(profile)));
  };

  // A2: passkey sign-in (fingerprint / face / screen lock) — no e-mail or password typed
  const handlePasskey = async () => {
    setPasskeyLoading(true);
    try {
      const { data: opts } = await passkeysApi.loginOptions();
      const response = await startAuthentication({ optionsJSON: opts.options as never });
      const { data } = await passkeysApi.login(opts.challenge_id, response);
      await finishLogin(data);
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name;
      if (name !== "NotAllowedError" && name !== "AbortError") {
        toast.error(getApiErrorMessage(err, "Passkey sign-in failed"));
      }
    } finally {
      setPasskeyLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Please fill in all fields");
      return;
    }
    setLoading(true);
    try {
      const { data } = await authApi.login({
        email: email.trim().toLowerCase(),
        password,
      });
      login(data.access_token || data.token, data.refresh_token);
      let profile;
      try {
        const me = await authApi.me();
        profile = me.data;
        setUser(profile);
      } catch {
        logout();
        toast.error("Signed in but could not load your profile. Try again.");
        return;
      }
      if (isStaffUser(profile)) {
        logout();
        const r = String(profile.role ?? profile.role_slug ?? "").toLowerCase();
        const to = r === "admin" ? "/admin" : r === "editor" || r === "staff" ? "/staff" : "/instructor";
        toast.error(r === "admin" ? "Administrators sign in at laambad.online/admin." : to === "/staff" ? "Editors and staff sign in at laambad.online/staff." : "Instructors sign in at laambad.online/instructor.");
        router.push(to);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
      toast.success("Welcome back!");
      const next = safeNextPath(searchParams.get("next"));
      // first use of an unverified account: confirm WhatsApp (A50) / the e-mail, then continue where they wanted to go
      router.push(postLoginPath(profile, next ?? defaultDashboardPathForUser(profile)));
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Invalid credentials"));
    } finally {
      setLoading(false);
    }
  };

  const next = searchParams.get("next");
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  return (
    <AuthPageShell>
      <AuthCard title="Welcome back" subtitle="Sign in to continue learning on Laambad.">
            <div className="flex flex-col items-center">
              <form onSubmit={handleSubmit} className="w-full space-y-3.5">
                <div className={fieldShell}>
                  <span className="flex h-full w-11 shrink-0 items-center justify-center text-lb-soft">
                    <Mail className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden />
                  </span>
                  <span className="h-5 w-px shrink-0 bg-lb-line" aria-hidden />
                  <Input
                    id="email"
                    type="text"
                    inputMode="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    placeholder="Email or username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    aria-label="Email or username"
                    className={fieldInput}
                  />
                </div>

                <div className={fieldShell}>
                  <span className="flex h-full w-11 shrink-0 items-center justify-center text-lb-soft">
                    <Lock className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden />
                  </span>
                  <span className="h-5 w-px shrink-0 bg-lb-line" aria-hidden />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    aria-label="Password"
                    className={cn(fieldInput, "pr-1")}
                  />
                  <button
                    type="button"
                    className="flex h-full w-11 shrink-0 items-center justify-center text-lb-soft transition hover:text-lb-ink"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                <div className="-mt-1 flex justify-end pr-2">
                  <Link href="/forgot-password" className="text-[13px] font-semibold text-lb-accent underline-offset-4 hover:underline">
                    Forgot password?
                  </Link>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className={cn(authPrimary, "mt-1")}
                >
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Sign In
                  {!loading ? (
                    <ArrowRight
                      className="ml-2 h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  ) : null}
                </Button>
              </form>

              {/* A17: Google sign-in (an account with that e-mail, or a new student account) */}
              <ContinueWithGoogleButton next={searchParams.get("next")} className="mt-3 h-12 rounded-xl" />

              {/* A46: no password — a 6-digit code by e-mail */}
              <Button
                type="button"
                variant="outline"
                onClick={() => setCodeOpen(true)}
                disabled={loading}
                className={cn(authSecondary, "mt-3")}
              >
                <KeyRound className="mr-2 h-4 w-4" /> Sign in with a code (no password)
              </Button>
              <CodeLoginDialog open={codeOpen} onOpenChange={setCodeOpen} initialEmail={email} onTokens={(t) => finishLogin(t)} />

              {passkeySupported ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePasskey}
                  disabled={passkeyLoading || loading}
                  className={cn(authSecondary, "mt-3")}
                >
                  {passkeyLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Fingerprint className="mr-2 h-4 w-4" />}
                  Sign in with a passkey
                </Button>
              ) : null}

              <div className="relative z-20 mt-8 flex w-full items-center gap-2.5">
                <span className="h-px flex-1 bg-lb-line" aria-hidden />
                <p className="shrink-0 text-center text-[13px] text-lb-soft">
                  Don&apos;t have an account?{" "}
                  <Link
                    href={registerHref}
                    className="font-bold text-lb-accent underline-offset-4 hover:underline"
                  >
                    Sign Up
                  </Link>
                </p>
                <span className="h-px flex-1 bg-lb-line" aria-hidden />
              </div>
            </div>
      </AuthCard>
    </AuthPageShell>
  );
}
