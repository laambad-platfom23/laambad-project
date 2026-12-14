"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { ContinueWithGoogleButton } from "@/components/auth/continue-with-google-button";
import { TurnstileWidget, TURNSTILE_MISSING, useTurnstile } from "@/components/auth/turnstile-widget";
import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import { authApi } from "@/services/api/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { toast } from "sonner";
import { AtSign, Eye, EyeOff, Loader2, Lock, Mail, Phone, User } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { defaultDashboardPathForUser } from "@/lib/auth-routing";
import { safeNextPath } from "@/lib/safe-redirect";
import { postLoginPath } from "@/lib/post-login-path";
import { AuthIconField, AuthPageShell, authInput, authLabel } from "@/components/auth/auth-page-shell";

const MIN_PASSWORD_LEN = 8;

/** Matches typical handles; backend stores up to 100 chars, unique. */
const USERNAME_RE = /^[a-zA-Z0-9._-]{3,32}$/;

function Field({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className={authLabel}>
        {label}
      </Label>
      {children}
    </div>
  );
}

/** A65: a small 3-step strength bar under the password (length + mix of letters, numbers, symbols). */
function PasswordStrength({ value }: { value: string }) {
  if (!value) return null;
  const mix = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/].filter((r) => r.test(value)).length;
  const level = value.length < MIN_PASSWORD_LEN ? 1 : value.length >= 12 && mix >= 3 ? 3 : 2;
  const label = level === 1 ? `At least ${MIN_PASSWORD_LEN} characters` : level === 2 ? "Good password" : "Strong password";
  const tone = level === 1 ? "bg-red-500" : level === 2 ? "bg-lb-orange" : "bg-emerald-500";
  return (
    <div className="flex items-center gap-3 pt-0.5" aria-live="polite">
      <div className="flex flex-1 gap-1.5">
        {[1, 2, 3].map((i) => (
          <span key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors", i <= level ? tone : "bg-lb-line")} />
        ))}
      </div>
      <span className="shrink-0 text-xs font-medium text-lb-soft">{label}</span>
    </div>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { login, setUser, logout } = useAuthStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  // A68: "Retype password" replaces the gender field
  const [password2, setPassword2] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  // A19: the Terms of service and the Privacy policy must be accepted
  const [accepted, setAccepted] = useState(false);
  const bot = useTurnstile(); // C3

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameTrim = name.trim();
    const emailTrim = email.trim().toLowerCase();
    const phoneTrim = phone.trim();
    const userTrim = username.trim();

    if (!nameTrim || !emailTrim || !phoneTrim || !userTrim || !password || !password2) {
      toast.error("Please fill in all fields");
      return;
    }
    if (!USERNAME_RE.test(userTrim)) {
      toast.error("Username: 3–32 characters, letters, numbers, . _ - only");
      return;
    }
    if (phoneTrim.length < 7) {
      toast.error("Enter a valid phone number");
      return;
    }
    if (password.length < MIN_PASSWORD_LEN) {
      toast.error(`Password must be at least ${MIN_PASSWORD_LEN} characters`);
      return;
    }
    if (password !== password2) {
      toast.error("The two passwords do not match");
      return;
    }
    if (!accepted) {
      toast.error("Please accept the Terms of Use and the Community Guidelines");
      return;
    }
    if (bot.missing) {
      toast.error(TURNSTILE_MISSING);
      return;
    }

    setLoading(true);
    try {
      const { data } = await authApi.register({
        name: nameTrim,
        email: emailTrim,
        phone: phoneTrim,
        username: userTrim,
        password,
        accept_terms: true,
        turnstile_token: bot.token,
      }).finally(bot.reset);
      login(data.access_token || data.token, data.refresh_token);
      track("CompleteRegistration", { content_name: "email" });
      let profile;
      try {
        const me = await authApi.me();
        profile = me.data;
        setUser(profile);
      } catch {
        logout();
        toast.error("Account created but profile could not load. Please sign in.");
        router.replace("/login");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
      const waSent = !!(data as { whatsapp_code_sent?: boolean }).whatsapp_code_sent;
      toast.success(profile.whatsapp_required ? "Account created! Confirm your WhatsApp number." : "Account created! Check your e-mail for the verification code.");
      const next = safeNextPath(searchParams.get("next"));
      // A50: WhatsApp code first (already sent when waSent), then the e-mail code the sign-up already sent
      router.push(postLoginPath(profile, next ?? defaultDashboardPathForUser(profile), { emailSent: true, whatsappSent: waSent }));
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Registration failed"));
    } finally {
      setLoading(false);
    }
  };

  const nextParam = searchParams.get("next");
  const loginHref = nextParam ? `/login?next=${encodeURIComponent(nextParam)}` : "/login";

  return (
    <AuthPageShell>
      <div className="animate-fade-in-up mx-auto w-full max-w-xl">
        <Card className="overflow-hidden rounded-[24px] border border-lb-line bg-lb-card shadow-lb-media">
          <CardHeader className="relative flex flex-col items-center justify-center px-6 pb-2 pt-9 text-center sm:pt-10">
            <Logo size="lg" href="/" align="center" />
            <h1 className="m-0 mt-6 text-[26px] font-bold leading-8 tracking-[-0.02em] text-lb-ink">Create your account</h1>
            <p className="m-0 mt-1.5 text-sm text-lb-soft">Join Laambad and start learning practical skills today.</p>
          </CardHeader>
          <CardContent className="px-5 pb-7 pt-4 sm:px-9 sm:pb-9">
            {/* A17: one click, no password (the account is created with the Google e-mail, already verified) */}
            <ContinueWithGoogleButton next={nextParam} label="Sign up with Google" className="h-12 rounded-xl" />
            <p className="mb-5 mt-2.5 text-center text-xs leading-5 text-lb-soft">
              By continuing with Google you agree to the{" "}
              <Link href="/terms" className="font-medium text-lb-ink underline underline-offset-2 hover:text-lb-accent">Terms of Use</Link> and the{" "}
              <Link href="/community-guidelines" className="font-medium text-lb-ink underline underline-offset-2 hover:text-lb-accent">Community Guidelines</Link>.
            </p>
            <div className="mb-6 flex items-center gap-3 text-xs font-medium uppercase tracking-[0.08em] text-lb-soft">
              <span className="h-px flex-1 bg-lb-line" /> or with your e-mail <span className="h-px flex-1 bg-lb-line" />
            </div>
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-5 sm:gap-y-5"
            >
              <Field label="Full name" htmlFor="name">
                <AuthIconField icon={User}>
                  <Input
                    id="name"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={loading}
                    className={authInput}
                  />
                </AuthIconField>
              </Field>
              <Field label="Email" htmlFor="email">
                <AuthIconField icon={Mail}>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    className={authInput}
                  />
                </AuthIconField>
              </Field>
              <Field label="WhatsApp number" htmlFor="phone">
                <AuthIconField icon={Phone}>
                  <Input
                    id="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="61 234 5678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={loading}
                    className={authInput}
                  />
                </AuthIconField>
              </Field>
              <Field label="Username" htmlFor="username">
                <AuthIconField icon={AtSign}>
                  <Input
                    id="username"
                    autoComplete="username"
                    placeholder="Choose a username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={loading}
                    className={authInput}
                  />
                </AuthIconField>
                <p className="m-0 text-xs leading-snug text-lb-soft">
                  3–32 characters: letters, numbers, and <span className="font-mono">.</span>{" "}
                  <span className="font-mono">_</span> <span className="font-mono">-</span>
                </p>
              </Field>

              <Field label="Password" htmlFor="password">
                <AuthIconField
                  icon={Lock}
                  end={
                    <button
                      type="button"
                      className="flex h-full w-11 shrink-0 items-center justify-center text-lb-soft transition hover:text-lb-ink"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                    </button>
                  }
                >
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder={`At least ${MIN_PASSWORD_LEN} characters`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    className={cn(authInput, "pr-1")}
                  />
                </AuthIconField>
                <PasswordStrength value={password} />
              </Field>

              <Field label="Retype password" htmlFor="password2">
                <AuthIconField icon={Lock}>
                  <Input
                    id="password2"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Type the password again"
                    value={password2}
                    onChange={(e) => setPassword2(e.target.value)}
                    disabled={loading}
                    aria-invalid={password2.length > 0 && password2 !== password}
                    className={authInput}
                  />
                </AuthIconField>
                {password2.length > 0 ? (
                  password2 === password ? (
                    <p className="m-0 text-xs font-medium text-emerald-600 dark:text-emerald-400">Passwords match</p>
                  ) : (
                    <p className="m-0 text-xs font-medium text-red-600 dark:text-red-400">Passwords do not match</p>
                  )
                ) : null}
              </Field>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-lb-line bg-lb-muted/50 p-3.5 text-[13.5px] leading-[21px] text-lb-soft transition hover:border-lb-orange/50 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer rounded accent-[#FF8F00]"
                  required
                />
                <span>
                  I agree to the{" "}
                  <Link href="/terms" target="_blank" className="font-semibold text-lb-accent hover:underline">
                    Terms of Use
                  </Link>{" "}
                  and the{" "}
                  <Link href="/community-guidelines" target="_blank" className="font-semibold text-lb-accent hover:underline">
                    Community Guidelines
                  </Link>
                  , and I have read the{" "}
                  <Link href="/privacy" target="_blank" className="font-semibold text-lb-accent hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>

              <TurnstileWidget bot={bot} className="sm:col-span-2" />

              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  size="lg"
                  disabled={loading}
                  className="mt-1 h-12 w-full rounded-xl bg-lb-orange text-[15px] font-semibold !text-lb-navy shadow-lb-orange transition hover:bg-lb-orange hover:brightness-105"
                >
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create account
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-sm text-lb-soft">
          Already have an account?{" "}
          <Link href={loginHref} className="font-semibold text-lb-accent underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
