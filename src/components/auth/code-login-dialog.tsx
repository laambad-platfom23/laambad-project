"use client";

/**
 * A46 — sign in without a password: type the e-mail, get a 6-digit code by e-mail, type the code.
 * The parent finishes the sign-in with the tokens (same as a password sign-in).
 */
import { useEffect, useState } from "react";
import { KeyRound, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi } from "@/services/api/auth";
import { getApiErrorMessage } from "@/lib/utils";
import type { TokenResponse } from "@/types";

export function CodeLoginDialog({
  open,
  onOpenChange,
  initialEmail,
  onTokens,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialEmail?: string;
  onTokens: (t: TokenResponse) => Promise<void> | void;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setEmail(initialEmail && initialEmail.includes("@") ? initialEmail : "");
      setCode("");
      setStep("email");
    }
  }, [open, initialEmail]);

  const send = async () => {
    const e = email.trim().toLowerCase();
    if (!e.includes("@")) return toast.error("Enter your e-mail address");
    setBusy(true);
    try {
      await authApi.requestLoginCode(e);
      setStep("code");
      toast.success("If this e-mail has an account, a 6-digit code is on its way");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not send the code"));
    } finally {
      setBusy(false);
    }
  };
  const verify = async () => {
    const c = code.replace(/\D/g, "");
    if (c.length !== 6) return toast.error("Enter the 6-digit code from the e-mail or WhatsApp");
    setBusy(true);
    try {
      const { data } = await authApi.loginWithCode(email.trim().toLowerCase(), c);
      await onTokens(data);
      onOpenChange(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "The code is wrong or has expired"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-brand-orange" /> Sign in with a code
          </DialogTitle>
          <DialogDescription>
            {step === "email" ? "No password needed: we e-mail you a 6-digit code." : `Enter the code we sent to ${email.trim()} (or to your WhatsApp, if you chose that in Settings). It works once, for 10 minutes.`}
          </DialogDescription>
        </DialogHeader>
        {step === "email" ? (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="code-email">E-mail</Label>
              <Input id="code-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoFocus />
            </div>
            <Button type="submit" className="w-full bg-brand text-white hover:bg-brand-hover" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Send me a code
            </Button>
          </form>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void verify();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="code-digits">6-digit code</Label>
              <Input
                id="code-digits"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="text-center text-2xl font-bold tracking-[0.5em]"
                autoFocus
              />
            </div>
            <Button type="submit" className="w-full bg-brand text-white hover:bg-brand-hover" disabled={busy || code.length !== 6}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Sign in
            </Button>
            <div className="flex justify-between text-xs">
              <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => setStep("email")} disabled={busy}>
                ← Other e-mail
              </button>
              <button type="button" className="font-semibold text-brand hover:underline" onClick={() => void send()} disabled={busy}>
                Send a new code
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
