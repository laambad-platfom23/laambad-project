"use client";

/**
 * A50 / A56 — every student and instructor without a confirmed WhatsApp number confirms one with a 6-digit code
 * at sign-in, before going on. A68: when the code is late, "Confirm another way" (e-mail code / password)
 * lets them go on for 24 hours. Then the e-mail step, then `next`.
 */
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BadgeCheck, CheckCircle2, KeyRound, Loader2, Mail, MessageCircle } from "lucide-react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { CodeInput } from "@/components/auth/code-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { useAuthStore } from "@/store/auth-store";
import { authApi } from "@/services/api/auth";
import { whatsappApi } from "@/services/api/student-features";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { defaultDashboardPathForUser } from "@/lib/auth-routing";
import { safeNextPath } from "@/lib/safe-redirect";
import { afterWhatsappPath } from "@/lib/post-login-path";

/**
 * A68: the WhatsApp code is late or the day's limit is reached — prove it is you with a code sent to your e-mail or
 * with your password, and go on (the WhatsApp check comes back at a sign-in after 24 hours).
 */
function OtherWay({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [way, setWay] = useState<"email" | "password">("email");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const sendMail = async () => {
    setBusy(true);
    try {
      const { data } = await whatsappApi.skipEmailCode();
      setSentTo(data.email);
      setCode("");
      toast.success(`We sent a code to ${data.email}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not send the e-mail."));
    } finally {
      setBusy(false);
    }
  };
  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await whatsappApi.skip(way === "email" ? { method: "email", code } : { method: "password", password });
      toast.success("Thank you — you can go on.");
      onDone();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not confirm."));
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button type="button" className="mt-5 text-[13px] font-semibold text-brand hover:underline" onClick={() => setOpen(true)}>
        No WhatsApp code? Confirm another way
      </button>
    );
  }
  const tab = (id: "email" | "password", label: string, Icon: typeof Mail) => (
    <button
      type="button"
      role="tab"
      aria-selected={way === id}
      onClick={() => setWay(id)}
      className={cn(
        "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[13px] font-semibold transition-colors",
        way === id ? "bg-white text-foreground shadow-sm dark:bg-white/15" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className="h-3.5 w-3.5" /> {label}
    </button>
  );
  return (
    <div className="mt-5 rounded-2xl border bg-muted/40 p-4 text-left">
      <p className="text-sm font-semibold text-foreground">Confirm another way</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        For when the WhatsApp code is late. You can go on for today; we ask for WhatsApp again at a later sign-in.
      </p>
      <div className="mt-3 flex gap-1 rounded-xl bg-muted p-1" role="tablist" aria-label="Confirm with">
        {tab("email", "E-mail code", Mail)}
        {tab("password", "Password", KeyRound)}
      </div>
      <form onSubmit={confirm} className="mt-3 space-y-3">
        {way === "email" ? (
          sentTo ? (
            <>
              <p className="text-xs text-muted-foreground">Enter the 6-digit code we sent to <strong className="text-foreground">{sentTo}</strong>.</p>
              <CodeInput value={code} onChange={setCode} disabled={busy} autoFocus />
              <div className="flex items-center justify-between gap-2">
                <button type="button" className="text-[13px] text-muted-foreground hover:text-foreground" disabled={busy} onClick={() => void sendMail()}>
                  Send again
                </button>
                <Button type="submit" size="sm" disabled={busy || code.length !== 6} className="rounded-full bg-brand px-5 font-bold text-white hover:bg-brand-hover">
                  {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null} Confirm
                </Button>
              </div>
            </>
          ) : (
            <Button type="button" variant="outline" className="h-10 w-full rounded-full" disabled={busy} onClick={() => void sendMail()}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />} Send a code to my e-mail
            </Button>
          )
        ) : (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="wa-later-pw">Your Laambad password</Label>
              <Input id="wa-later-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} />
            </div>
            <Button type="submit" disabled={busy || !password} className="h-10 w-full rounded-full bg-brand font-bold text-white hover:bg-brand-hover">
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Confirm
            </Button>
          </>
        )}
      </form>
    </div>
  );
}

function VerifyWhatsappInner() {
  const router = useRouter();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isLoading, logout } = useAuth();
  const setUser = useAuthStore((s) => s.setUser);
  const next = safeNextPath(params.get("next"));
  const emailSent = params.get("email_sent") === "1";

  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"number" | "code" | "done">(params.get("sent") === "1" ? "code" : "number");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(params.get("sent") === "1" ? 60 : 0);
  const loaded = useRef(false);

  const target = () => next ?? (user ? defaultDashboardPathForUser(user) : "/");

  const goOn = async () => {
    // fresh profile: the e-mail step may still be needed
    const me = await authApi.me().then((r) => r.data).catch(() => null);
    if (me) setUser(me);
    await queryClient.invalidateQueries();
    router.replace(afterWhatsappPath(me ?? user ?? {}, target(), emailSent));
  };

  useEffect(() => {
    if (!isLoading && !user && typeof window !== "undefined" && !localStorage.getItem("access_token")) {
      router.replace(`/login?next=${encodeURIComponent(`/verify-whatsapp${next ? `?next=${encodeURIComponent(next)}` : ""}`)}`);
    }
  }, [isLoading, user, router, next]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // the number we know (sign-up phone / saved WhatsApp number); nothing to do when it is already confirmed
  useEffect(() => {
    if (!user || loaded.current) return;
    loaded.current = true;
    if (user.whatsapp_required === false) {
      void goOn();
      return;
    }
    whatsappApi
      .get()
      .then(({ data }) => {
        if (data.number_verified) setStep("done");
        setPhone(data.whatsapp_phone ?? data.suggested_phone ?? "");
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!phone.trim()) return toast.error("Enter your WhatsApp number.");
    setBusy(true);
    try {
      // save the number (with consent), then the code
      await whatsappApi.set(true, phone);
      const { data } = await whatsappApi.sendVerifyCode();
      toast.success(`We sent a code to ${data.whatsapp_phone} on WhatsApp.`);
      setStep("code");
      setCode("");
      setCooldown(60);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not send the code."));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return toast.error("Enter the 6-digit code from WhatsApp.");
    setBusy(true);
    try {
      await whatsappApi.verify(code);
      if (user) setUser({ ...user, whatsapp_required: false });
      setStep("done");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not verify the code."));
    } finally {
      setBusy(false);
    }
  };

  if (!user) return <Skeleton className="mx-auto h-[24rem] w-full max-w-[400px] rounded-[1.75rem]" />;

  return (
    <div className="mx-auto w-full max-w-[400px]">
      <div className="rounded-[1.75rem] border border-black/[0.04] bg-white p-7 text-center shadow-[0_22px_55px_-20px_rgba(11,31,58,0.35)] dark:border-white/15 dark:bg-brand-navy-deep sm:p-8">
        {step === "done" ? (
          <>
            <CheckCircle2 className="mx-auto h-14 w-14 text-success" />
            <h1 className="mt-3 text-xl font-bold text-brand-navy dark:text-white">WhatsApp confirmed</h1>
            {phone ? (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-success/10 px-3 py-1 text-sm font-semibold text-success">
                {phone} <BadgeCheck className="h-4 w-4" /> Verified
              </p>
            ) : null}
            <p className="mt-2 text-sm text-muted-foreground">Thank you. We will send your course updates here.</p>
            <Button className="mt-6 h-11 w-full rounded-full bg-brand font-bold text-white hover:bg-brand-hover" onClick={() => void goOn()}>
              Continue
            </Button>
          </>
        ) : (
          <>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366]/10">
              <MessageCircle className="h-6 w-6 text-[#25D366]" />
            </span>
            <h1 className="mt-3 text-xl font-bold text-brand-navy dark:text-white">{step === "number" ? "Add your WhatsApp number" : "Confirm your WhatsApp"}</h1>
            {step === "number" ? (
              <>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  We use WhatsApp to send your login codes, payment receipts and course reminders. Enter your number and we will send you a code to confirm it.
                </p>
                <form onSubmit={send} className="mt-6 space-y-4 text-left">
                  <div className="space-y-1.5">
                    <Label htmlFor="wa-number">WhatsApp number</Label>
                    <Input
                      id="wa-number"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+252 61 234 5678"
                      inputMode="tel"
                      autoComplete="tel"
                      disabled={busy}
                      autoFocus
                    />
                    <p className="text-xs text-muted-foreground">Include the country code, for example +252 61 234 5678</p>
                  </div>
                  <Button type="submit" disabled={busy || !phone.trim()} className="h-11 w-full rounded-full bg-brand font-bold text-white hover:bg-brand-hover">
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Send code
                  </Button>
                </form>
              </>
            ) : (
              <>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Enter the 6-digit code we sent to <strong className="text-foreground">{phone || "your WhatsApp"}</strong> on WhatsApp.
                </p>
                <form onSubmit={verify} className="mt-6 space-y-4 text-left">
                  <CodeInput value={code} onChange={setCode} disabled={busy} autoFocus />
                  <Button type="submit" disabled={busy || code.length !== 6} className="h-11 w-full rounded-full bg-brand font-bold text-white hover:bg-brand-hover">
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Confirm
                  </Button>
                </form>
                <div className="mt-4 flex items-center justify-between text-[13px]">
                  <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => setStep("number")} disabled={busy}>
                    Change number
                  </button>
                  <button
                    type="button"
                    className="font-semibold text-brand hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
                    disabled={busy || cooldown > 0}
                    onClick={() => void send()}
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Send a new code"}
                  </button>
                </div>
              </>
            )}
            <OtherWay
              onDone={() => {
                if (user) setUser({ ...user, whatsapp_required: false });
                void goOn();
              }}
            />
            <div className="mt-6 border-t pt-4 text-[13px]">
              <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => logout()}>
                Use another account
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyWhatsappPage() {
  return (
    <AuthPageShell>
      <Suspense fallback={<Skeleton className="mx-auto h-[24rem] w-full max-w-[400px] rounded-[1.75rem]" />}>
        <VerifyWhatsappInner />
      </Suspense>
    </AuthPageShell>
  );
}
