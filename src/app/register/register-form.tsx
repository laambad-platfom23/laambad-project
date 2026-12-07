"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { ContinueWithGoogleButton } from "@/components/auth/continue-with-google-button";
import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import { authApi } from "@/services/api/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { defaultDashboardPathForUser } from "@/lib/auth-routing";
import { safeNextPath } from "@/lib/safe-redirect";
import { postLoginPath } from "@/lib/post-login-path";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

const MIN_PASSWORD_LEN = 8;

const authField =
  "h-11 rounded-xl border-input bg-background text-[15px] text-foreground placeholder:text-muted-foreground/70 " +
  "[--autofill-bg:hsl(var(--background))] focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/20 focus-visible:ring-offset-0 " +
  "focus:border-brand focus:ring-2 focus:ring-brand/20 focus:ring-offset-0";

const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
] as const;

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
      <Label htmlFor={htmlFor} className="text-sm font-semibold text-foreground">
        {label}
      </Label>
      {children}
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
  const [gender, setGender] = useState<string>("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  // A19: the Terms of service and the Privacy policy must be accepted
  const [accepted, setAccepted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameTrim = name.trim();
    const emailTrim = email.trim().toLowerCase();
    const phoneTrim = phone.trim();
    const userTrim = username.trim();

    if (!nameTrim || !emailTrim || !phoneTrim || !gender || !userTrim || !password) {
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
    if (!accepted) {
      toast.error("Please accept the Terms of Use and the Community Guidelines");
      return;
    }

    setLoading(true);
    try {
      const { data } = await authApi.register({
        name: nameTrim,
        email: emailTrim,
        phone: phoneTrim,
        gender,
        username: userTrim,
        password,
        accept_terms: true,
      });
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
          <CardContent className="p-5 sm:p-7">
            {/* A17: one click, no password (the account is created with the Google e-mail, already verified) */}
            <ContinueWithGoogleButton next={nextParam} label="Sign up with Google" className="mb-2 h-12 rounded-xl" />
            <p className="mb-4 text-center text-[11px] text-muted-foreground">
              By continuing with Google you agree to the{" "}
              <Link href="/terms" className="underline hover:text-brand">Terms of Use</Link> and the{" "}
              <Link href="/community-guidelines" className="underline hover:text-brand">Community Guidelines</Link>.
            </p>
            <div className="mb-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> or with your e-mail <span className="h-px flex-1 bg-border" />
            </div>
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-5 sm:gap-y-5"
            >
              <Field label="Full name" htmlFor="name">
                <Input
                  id="name"
                  autoComplete="name"
                  placeholder="Magacaaga oo buuxa"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={loading}
                  className={`${authField}`}
                />
              </Field>
              <Field label="Email" htmlFor="email">
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Iimaylkaaga"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  className={`${authField}`}
                />
              </Field>
              <Field label="WhatsApp number" htmlFor="phone">
                <Input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Lambarka WhatsApp-ka (61 234 5678)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={loading}
                  className={`${authField}`}
                />
              </Field>
              <Field label="Gender" htmlFor="gender">
                <Select value={gender || undefined} onValueChange={setGender} disabled={loading}>
                  <SelectTrigger id="gender" className={`w-full ${authField}`}>
                    <SelectValue placeholder="Dooro" />
                  </SelectTrigger>
                  <SelectContent>
                    {GENDER_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Username" htmlFor="username" className="sm:col-span-2">
                <Input
                  id="username"
                  autoComplete="username"
                  placeholder="Magaca isticmaalaha"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={loading}
                  className={`${authField}`}
                />
                <p className="text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  3–32 characters: letters, numbers, and <span className="font-mono">.</span>{" "}
                  <span className="font-mono">_</span> <span className="font-mono">-</span>
                </p>
              </Field>

              <Field label="Password" htmlFor="password" className="sm:col-span-2">
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder={`Ugu yaraan ${MIN_PASSWORD_LEN} xaraf`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    className={`pr-11 ${authField}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1.5 top-1/2 h-8 w-8 shrink-0 -translate-y-1/2 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </Field>

              <label className="flex items-start gap-2.5 text-sm text-muted-foreground sm:col-span-2">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-brand-orange"
                  required
                />
                <span>
                  I agree to the{" "}
                  <Link href="/terms" target="_blank" className="font-semibold text-brand hover:underline">
                    Terms of Use
                  </Link>{" "}
                  and the{" "}
                  <Link href="/community-guidelines" target="_blank" className="font-semibold text-brand hover:underline">
                    Community Guidelines
                  </Link>
                  , and I have read the{" "}
                  <Link href="/privacy" target="_blank" className="font-semibold text-brand hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>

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

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href={loginHref} className="font-semibold text-brand underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
