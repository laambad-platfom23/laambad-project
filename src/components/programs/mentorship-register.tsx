"use client";

/**
 * A83 — "Register for the program" pop-up.
 *  1. Signed out: the WhatsApp number first.
 *     - new number → the full sign-up form (name, e-mail, password, …): the account is made here;
 *     - a number an account proved before → a 6-digit WhatsApp code signs them in;
 *     - a number of an account that never proved it → sign in with e-mail + password (here, no page change).
 *  2. Signed in: their details are shown (name, e-mail, number) with "Send my registration".
 *  3. The number is checked with a WhatsApp code (when it is not proved yet and WhatsApp can send codes).
 *  4. Sent: waiting for approval / in at once; when the first month is paid, paying adds them at once.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BadgeCheck, CheckCircle2, CreditCard, Eye, EyeOff, Hourglass, Loader2, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Face } from "@/components/home/lb-ui";
import { useAuthStore } from "@/store/auth-store";
import { TurnstileWidget, TURNSTILE_MISSING, useTurnstile } from "@/components/auth/turnstile-widget";
import { authApi } from "@/services/api/auth";
import { whatsappApi } from "@/services/api/student-features";
import { mentorshipApi, type MentorshipPublic } from "@/services/api/mentorship";
import type { TokenResponse } from "@/types";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { track } from "@/lib/analytics";

type Step = "phone" | "signup" | "code" | "signin" | "details" | "verify" | "done";

const field = "h-11 rounded-xl text-[16px] sm:text-[15px]";

function CodeInput({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  return (
    <Input
      id={id}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      autoFocus
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
      placeholder="••••••"
      className="h-14 rounded-xl text-center font-mono text-2xl tracking-[0.5em]"
    />
  );
}

export function MentorshipRegisterDialog({ p, open, onOpenChange }: { p: MentorshipPublic; open: boolean; onOpenChange: (v: boolean) => void }) {
  const user = useAuthStore((s) => s.user);
  const { login, setUser } = useAuthStore();
  const qc = useQueryClient();

  const [step, setStep] = useState<Step>("phone");
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [masked, setMasked] = useState("");
  const [motivation, setMotivation] = useState("");
  const [done, setDone] = useState<"pending" | "accepted" | null>(null);
  // sign-up
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gender, setGender] = useState("");
  const [address, setAddress] = useState("");
  const [accepted, setAccepted] = useState(false);
  const bot = useTurnstile(); // C3: the A83 sign-up
  const [showPw, setShowPw] = useState(false);
  // sign-in
  const [inEmail, setInEmail] = useState("");
  const [inPassword, setInPassword] = useState("");
  // the WhatsApp check of a signed-in learner
  const [numberVerified, setNumberVerified] = useState<boolean | null>(null);
  const [provedNumber, setProvedNumber] = useState<string | null>(null);
  const [codesAvailable, setCodesAvailable] = useState(false);
  const [verifyThenSend, setVerifyThenSend] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCode("");
    setDone(null);
    setBusy(false);
    setStep(user ? "details" : "phone");
    if (user) setPhone((v) => v || user.phone || "");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // signed in: is the number already proved?
  useEffect(() => {
    if (!open || !user) return;
    whatsappApi
      .get()
      .then(({ data }) => {
        setNumberVerified(!!data.number_verified);
        setProvedNumber(data.number_verified ? data.whatsapp_phone : null);
        setCodesAvailable(!!data.codes_available);
        if (data.whatsapp_phone && !phone) setPhone(data.whatsapp_phone);
      })
      .catch(() => {
        setNumberVerified(null);
        setCodesAvailable(false);
      });
  }, [open, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const signedIn = async (data: TokenResponse, message: string) => {
    login(data.access_token || data.token, data.refresh_token);
    const me = await authApi.me();
    setUser(me.data);
    toast.success(message);
    await qc.invalidateQueries({ queryKey: ["mentorship", p.slug] });
  };

  const run = async (fn: () => Promise<void>, fallback: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      // our own checks throw a plain Error; the API answers carry their message
      const own = e instanceof Error && !(e as { response?: unknown }).response;
      toast.error(own ? e.message : getApiErrorMessage(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  // 1. the number
  const checkPhone = () =>
    run(async () => {
      const { data } = await authApi.phoneCode(phone.trim());
      if (data.status === "new") {
        if (data.whatsapp_phone) setPhone(data.whatsapp_phone);
        setStep("signup");
      } else if (data.status === "code_sent") {
        setMasked(data.whatsapp_phone ?? phone);
        setCode("");
        setStep("code");
      } else {
        setStep("signin");
      }
    }, "Check the number and try again");

  // 1a. the sign-in code (a proved number)
  const signInWithCode = () =>
    run(async () => {
      const { data } = await authApi.loginWithPhoneCode(phone.trim(), code);
      await signedIn(data, "Signed in");
      setNumberVerified(true);
      setProvedNumber(phone.trim());
      setStep("details");
    }, "The code is wrong or has expired");

  // 1b. new account, here
  const signUp = () =>
    run(async () => {
      if (!name.trim() || !email.trim()) throw new Error("Write your full name and e-mail");
      if (password.length < 8) throw new Error("The password needs at least 8 characters");
      if (!accepted) throw new Error("Please accept the Terms of Use and the Community Guidelines");
      if (bot.missing) throw new Error(TURNSTILE_MISSING);
      const { data } = await authApi.register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        gender: gender || undefined,
        address: address.trim() || undefined,
        accept_terms: true,
        turnstile_token: bot.token,
      } as unknown as Parameters<typeof authApi.register>[0]).finally(bot.reset);
      await signedIn(data, "Account created");
      track("CompleteRegistration", { content_name: "mentorship" });
      const sent = (data as TokenResponse & { whatsapp_code_sent?: boolean }).whatsapp_code_sent;
      if (sent) {
        // the WhatsApp code went to the number of the form: confirm it, then the registration is sent
        setMasked(phone);
        setCode("");
        setVerifyThenSend(false);
        setStep("verify");
      } else {
        setStep("details");
      }
    }, "Could not create the account");

  // 1c. the account exists but the number was never proved: e-mail + password
  const signIn = () =>
    run(async () => {
      const { data } = await authApi.login({ email: inEmail.trim(), password: inPassword });
      await signedIn(data, "Signed in");
      setStep("details");
    }, "The e-mail or the password is wrong");

  const submit = async () => {
    const r = await mentorshipApi.register(p.slug, { phone: phone.trim() || undefined, motivation: motivation.trim() || undefined });
    setDone(r.status === "accepted" ? "accepted" : "pending");
    track("Lead", { content_name: p.title });
    setStep("done");
    await qc.invalidateQueries({ queryKey: ["mentorship", p.slug] });
    await qc.invalidateQueries({ queryKey: ["student-nav"] });
  };

  // 2. "Send my registration": check the number first when WhatsApp can send codes and it is not proved yet
  const send = () =>
    run(async () => {
      if (!phone.trim()) throw new Error("Write your WhatsApp number");
      const tail = (s: string | null | undefined) => String(s ?? "").replace(/\D/g, "").slice(-9);
      const sameAsProved = !!provedNumber && tail(provedNumber) === tail(phone);
      if (codesAvailable && !sameAsProved) {
        try {
          await whatsappApi.set(true, phone.trim());
          const { data } = await whatsappApi.sendVerifyCode();
          setMasked(data.whatsapp_phone);
          setCode("");
          setVerifyThenSend(true);
          setStep("verify");
          return;
        } catch (e) {
          // WhatsApp itself is down (503): the registration still goes — the team sees the number is not checked
          if ((e as { response?: { status?: number } }).response?.status !== 503) throw e;
        }
      }
      await submit();
    }, "Could not send the registration");

  // 3. the WhatsApp check
  const verify = () =>
    run(async () => {
      const { data: wa } = await whatsappApi.verify(code);
      setNumberVerified(true);
      setProvedNumber(wa.whatsapp_phone ?? phone.trim());
      const me = await authApi.me();
      setUser(me.data);
      if (verifyThenSend) await submit();
      else setStep("details");
    }, "The code is wrong or has expired");

  const resend = () =>
    run(async () => {
      const { data } = await whatsappApi.sendVerifyCode();
      setMasked(data.whatsapp_phone);
      toast.success("A new code was sent to your WhatsApp");
    }, "Could not send a new code");

  const back = (to: Step) => (
    <button type="button" onClick={() => setStep(to)} className="inline-flex items-center gap-1 text-[13px] font-semibold text-lb-soft hover:text-lb-ink">
      <ArrowLeft className="h-4 w-4" /> Back
    </button>
  );

  const titles: Record<Step, string> = {
    phone: "Register for the program",
    signup: "Create your Laambad account",
    code: "Enter the WhatsApp code",
    signin: "Sign in to register",
    details: "Register for the program",
    verify: "Check your WhatsApp number",
    done: "Register for the program",
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-[480px] overflow-y-auto p-5 sm:p-6">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="text-xl font-extrabold text-lb-ink">{titles[step]}</DialogTitle>
          <DialogDescription className="text-[14px] leading-6 text-lb-soft">{p.title}</DialogDescription>
        </DialogHeader>

        {step === "phone" ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void checkPhone();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="mr-phone">Your WhatsApp number</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-lb-soft" />
                <Input id="mr-phone" autoFocus inputMode="tel" autoComplete="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="61 xxx xxxx" className={cn(field, "pl-9")} />
              </div>
              <p className="m-0 text-[12.5px] leading-5 text-lb-soft">Somali numbers as 61…, 77…, 90…; other countries with + and the country code.</p>
            </div>
            <Button type="submit" disabled={busy || phone.replace(/\D/g, "").length < 7} className="h-12 w-full rounded-xl bg-lb-orange text-[15px] font-semibold text-lb-navy hover:bg-lb-orange/90">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} Continue
            </Button>
            <p className="m-0 text-center text-[12.5px] text-lb-soft">New to Laambad? We create your account in the next step. Already have one? We find it by the number.</p>
          </form>
        ) : step === "code" ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void signInWithCode();
            }}
          >
            {back("phone")}
            <p className="m-0 rounded-xl bg-lb-muted p-3 text-[14px] leading-6 text-lb-ink">
              <MessageCircle className="mr-1.5 inline h-4 w-4 text-success" />
              You already have an account. We sent a 6-digit code to the WhatsApp of <strong>{masked}</strong>.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="mr-code">Code</Label>
              <CodeInput id="mr-code" value={code} onChange={setCode} />
            </div>
            <Button type="submit" disabled={busy || code.length !== 6} className="h-12 w-full rounded-xl bg-lb-navy text-[15px] font-semibold text-white hover:bg-lb-navy/90">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} Sign in and continue
            </Button>
            <button type="button" onClick={() => void checkPhone()} disabled={busy} className="block w-full text-center text-[13px] font-semibold text-lb-soft hover:text-lb-ink">
              Send a new code
            </button>
          </form>
        ) : step === "signin" ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void signIn();
            }}
          >
            {back("phone")}
            <p className="m-0 rounded-xl bg-lb-muted p-3 text-[14px] leading-6 text-lb-ink">
              An account already uses this number. Sign in with its e-mail (or username) and password — your details then appear here.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="mr-in-email">E-mail or username</Label>
              <Input id="mr-in-email" autoComplete="username" value={inEmail} onChange={(e) => setInEmail(e.target.value)} className={field} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mr-in-pw">Password</Label>
              <Input id="mr-in-pw" type="password" autoComplete="current-password" value={inPassword} onChange={(e) => setInPassword(e.target.value)} className={field} />
            </div>
            <Button type="submit" disabled={busy || !inEmail.trim() || !inPassword} className="h-12 w-full rounded-xl bg-lb-navy text-[15px] font-semibold text-white hover:bg-lb-navy/90">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} Sign in and continue
            </Button>
            <p className="m-0 text-center text-[12.5px] text-lb-soft">
              Forgot it?{" "}
              <Link href={`/forgot-password`} className="font-semibold text-lb-ink underline">
                Reset the password
              </Link>
            </p>
          </form>
        ) : step === "signup" ? (
          <form
            className="space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              void signUp();
            }}
          >
            {back("phone")}
            <div className="flex items-center gap-2 rounded-xl bg-lb-muted px-3 py-2.5 text-[14px] text-lb-ink">
              <Phone className="h-4 w-4 text-lb-orange" /> <span className="font-semibold">{phone}</span>
              <span className="text-lb-soft">— new number</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mr-name">Full name *</Label>
              <Input id="mr-name" autoComplete="name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={field} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mr-email">E-mail *</Label>
              <Input id="mr-email" type="email" autoComplete="email" maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mr-pw">Password * (8 characters or more)</Label>
              <div className="relative">
                <Input id="mr-pw" type={showPw ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={cn(field, "pr-10")} />
                <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-lb-soft" aria-label={showPw ? "Hide password" : "Show password"}>
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mr-gender">Gender</Label>
                <select id="mr-gender" value={gender} onChange={(e) => setGender(e.target.value)} className="h-11 w-full rounded-xl border border-lb-line bg-lb-card px-3 text-[15px]">
                  <option value="">—</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mr-city">City / country</Label>
                <Input id="mr-city" maxLength={200} value={address} onChange={(e) => setAddress(e.target.value)} className={field} placeholder="Mogadishu" />
              </div>
            </div>
            <label className="flex items-start gap-2.5 text-[13px] leading-5 text-lb-soft">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#F28C28]" />
              <span>
                I accept the{" "}
                <Link href="/terms" target="_blank" className="font-semibold text-lb-ink underline">
                  Terms of Use
                </Link>{" "}
                and the Community Guidelines.
              </span>
            </label>
            <TurnstileWidget bot={bot} />
            <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl bg-lb-orange text-[15px] font-semibold text-lb-navy hover:bg-lb-orange/90">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} Create my account
            </Button>
          </form>
        ) : step === "verify" ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void verify();
            }}
          >
            <p className="m-0 rounded-xl bg-lb-muted p-3 text-[14px] leading-6 text-lb-ink">
              <MessageCircle className="mr-1.5 inline h-4 w-4 text-success" />
              We sent a 6-digit code to the WhatsApp of <strong>{masked}</strong>. It proves the number is yours{verifyThenSend ? " — then your registration is sent." : "."}
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="mr-vcode">Code</Label>
              <CodeInput id="mr-vcode" value={code} onChange={setCode} />
            </div>
            <Button type="submit" disabled={busy || code.length !== 6} className="h-12 w-full rounded-xl bg-lb-orange text-[15px] font-semibold text-lb-navy hover:bg-lb-orange/90">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} {verifyThenSend ? "Confirm and send my registration" : "Confirm my number"}
            </Button>
            <div className="flex items-center justify-between text-[13px] font-semibold text-lb-soft">
              <button type="button" onClick={() => void resend()} disabled={busy} className="hover:text-lb-ink">
                Send a new code
              </button>
              <button type="button" onClick={() => setStep("details")} disabled={busy} className="hover:text-lb-ink">
                Change the number
              </button>
            </div>
          </form>
        ) : step === "done" ? (
          <div className="space-y-4 text-center">
            <span className={cn("mx-auto flex h-14 w-14 items-center justify-center rounded-full", done === "accepted" ? "bg-success/15 text-success" : "bg-lb-orange/15 text-lb-orange")}>
              {done === "accepted" ? <CheckCircle2 className="h-7 w-7" /> : <Hourglass className="h-7 w-7" />}
            </span>
            <div>
              <p className="m-0 text-lg font-bold text-lb-ink">{done === "accepted" ? "You're in!" : "Registration received"}</p>
              <p className="m-0 mt-1 text-[14px] leading-6 text-lb-soft">
                {done === "accepted"
                  ? "The class is in your dashboard: My Learning → Mentorship."
                  : p.first_payment
                    ? `Our team reviews it — or pay month 1 (${p.first_payment.title}) and you are added at once.`
                    : "Our team reviews it and lets you know by WhatsApp / e-mail. Once accepted, the class opens in your dashboard."}
              </p>
            </div>
            {done === "accepted" ? (
              <Button asChild className="h-11 w-full rounded-xl bg-success text-white hover:bg-success/90">
                <Link href={`/dashboard/my-mentorship/${encodeURIComponent(p.slug)}`}>Open my class</Link>
              </Button>
            ) : (
              <div className="grid gap-2.5">
                {p.first_payment ? (
                  <Button asChild className="h-11 w-full rounded-xl bg-lb-orange text-lb-navy hover:bg-lb-orange/90">
                    <Link href={`/courses/${encodeURIComponent(p.first_payment.slug)}`}>
                      <CreditCard className="h-4 w-4" /> Pay month 1 — ${p.first_payment.price.toFixed(2)}
                    </Link>
                  </Button>
                ) : null}
                <Button variant="outline" className="h-11 w-full rounded-xl" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
              </div>
            )}
          </div>
        ) : (
          // details (signed in)
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            {user ? (
              <div className="space-y-2.5 rounded-xl bg-lb-muted p-3.5">
                <div className="flex items-center gap-3">
                  <Face name={user.name || "L"} src={user.avatar_url} className="h-11 w-11 text-xs" />
                  <div className="min-w-0">
                    <p className="m-0 truncate text-[15px] font-bold text-lb-ink">{user.name}</p>
                    <p className="m-0 truncate text-[12.5px] text-lb-soft">{user.email}</p>
                  </div>
                </div>
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                  {user.username ? (
                    <>
                      <dt className="text-lb-soft">Username</dt>
                      <dd className="m-0 truncate font-medium text-lb-ink">{user.username}</dd>
                    </>
                  ) : null}
                  {user.phone ? (
                    <>
                      <dt className="text-lb-soft">Phone</dt>
                      <dd className="m-0 truncate font-medium text-lb-ink">{user.phone}</dd>
                    </>
                  ) : null}
                </dl>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="m-phone" className="flex items-center gap-1.5">
                WhatsApp number
                {provedNumber && provedNumber.replace(/\D/g, "").slice(-9) === phone.replace(/\D/g, "").slice(-9) ? (
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success">
                    <BadgeCheck className="h-3.5 w-3.5" /> confirmed
                  </span>
                ) : null}
              </Label>
              <Input id="m-phone" inputMode="tel" autoComplete="tel" placeholder="61 xxx xxxx" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} className={field} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-why">Why do you want to join? (optional)</Label>
              <Textarea id="m-why" rows={3} maxLength={2000} value={motivation} onChange={(e) => setMotivation(e.target.value)} placeholder="Your goals, your experience, what you hope to learn…" />
            </div>
            <p className="m-0 text-[12.5px] leading-5 text-lb-soft">
              {p.approval === "auto"
                ? "The class opens in your dashboard as soon as you register."
                : p.first_payment
                  ? "Our team reviews each registration — paying month 1 adds you at once."
                  : "Our team reviews each registration before the class opens."}
              {codesAvailable && !numberVerified ? " We check your number with a WhatsApp code first." : ""}
            </p>
            <Button type="submit" disabled={busy || !phone.trim()} className="h-12 w-full rounded-xl bg-lb-orange text-[15px] font-semibold text-lb-navy hover:bg-lb-orange/90">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} Send my registration
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
