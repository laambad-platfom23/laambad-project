"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, CircleAlert, KeyRound, Loader2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { whatsappApi, type WhatsappSettings } from "@/services/api/student-features";
import { formatDateTime, getApiErrorMessage } from "@/lib/utils";
import { toast } from "sonner";

/** A2: the student chooses whether Laambad may send reminders on WhatsApp (explicit opt-in, revocable). */
export function WhatsappConsentCard() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["my-whatsapp"],
    queryFn: () => whatsappApi.get().then((r) => r.data),
  });
  const [phone, setPhone] = useState("");
  const [agree, setAgree] = useState(false);
  useEffect(() => {
    if (data) setPhone(data.whatsapp_phone ?? data.suggested_phone ?? "");
  }, [data]);

  const save = useMutation({
    mutationFn: (consent: boolean) => whatsappApi.set(consent, phone).then((r) => r.data),
    onSuccess: (d) => {
      qc.setQueryData(["my-whatsapp"], d);
      setAgree(false);
      toast.success(d.consent ? "WhatsApp reminders turned on" : "WhatsApp reminders turned off");
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });

  return (
    <Card id="whatsapp" className="scroll-mt-20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-[#25D366]" /> WhatsApp reminders
        </CardTitle>
        <CardDescription>
          Get reminders and updates from Laambad on WhatsApp (learning reminders, weekly progress, new questions to answer, payments). Only with your permission — it stays on until you turn it off.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        ) : data?.consent ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                On · {data.whatsapp_phone}
                <WhatsappVerifiedBadge verified={data.number_verified} />
              </p>
              {data.consent_at ? (
                <p className="text-xs text-muted-foreground">Allowed on {formatDateTime(data.consent_at)}</p>
              ) : null}
            </div>
            <Button variant="outline" size="sm" disabled={save.isPending} onClick={() => save.mutate(false)}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Turn off
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="wa-phone">WhatsApp number</Label>
              <Input
                id="wa-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="61 234 5678 (or +44 … outside Somalia)"
                inputMode="tel"
              />
            </div>
            <div className="flex items-start gap-3">
              <Switch id="wa-agree" checked={agree} onCheckedChange={setAgree} />
              <Label htmlFor="wa-agree" className="text-sm font-normal leading-snug">
                I agree that Laambad may contact me on WhatsApp about my courses (reminders and payment updates).
              </Label>
            </div>
            <Button size="sm" disabled={!agree || !phone.trim() || save.isPending} onClick={() => save.mutate(true)}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Turn on WhatsApp reminders
            </Button>
          </>
        )}
        {data?.consent && data.codes_available ? <WhatsappCodesSection data={data} /> : null}
      </CardContent>
    </Card>
  );
}

/** A59: green "Verified" when the number was proved with a WhatsApp code, otherwise "Not verified" */
export function WhatsappVerifiedBadge({ verified }: { verified?: boolean }) {
  return verified ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
      <BadgeCheck className="h-3.5 w-3.5" /> Verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
      <CircleAlert className="h-3.5 w-3.5" /> Not verified
    </span>
  );
}

const CHANNELS: { value: "email" | "whatsapp" | "both"; label: string }[] = [
  // A68: "Both" is the default and listed first
  { value: "both", label: "Both (e-mail + WhatsApp)" },
  { value: "email", label: "E-mail" },
  { value: "whatsapp", label: "WhatsApp" },
];

/** A48: sign-in and password-reset codes on WhatsApp — only after the number is proved with a code. */
function WhatsappCodesSection({ data }: { data: WhatsappSettings }) {
  const qc = useQueryClient();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");

  const sendCode = useMutation({
    mutationFn: () => whatsappApi.sendVerifyCode().then((r) => r.data),
    onSuccess: (r) => {
      setSent(true);
      setCode("");
      toast.success(`We sent a code to ${r.whatsapp_phone} on WhatsApp`);
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not send the code")),
  });
  const verify = useMutation({
    mutationFn: () => whatsappApi.verify(code).then((r) => r.data),
    onSuccess: (d) => {
      qc.setQueryData(["my-whatsapp"], d);
      setSent(false);
      setCode("");
      toast.success("WhatsApp number confirmed");
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Wrong code")),
  });
  const choose = useMutation({
    mutationFn: (c: "email" | "whatsapp" | "both") => whatsappApi.setCodeChannel(c).then((r) => r.data),
    onSuccess: (d) => {
      qc.setQueryData(["my-whatsapp"], d);
      toast.success("Saved");
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });

  return (
    <div className="space-y-3 border-t pt-4">
      <div>
        <p className="flex items-center gap-2 text-sm font-medium">
          <KeyRound className="h-4 w-4 text-muted-foreground" /> Sign-in and password codes
        </p>
        <p className="text-xs text-muted-foreground">
          Get your 6-digit codes on WhatsApp instead of (or as well as) e-mail. If WhatsApp fails, we send the code by e-mail.
        </p>
      </div>
      {data.number_verified ? (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Send my codes by">
          {CHANNELS.map((c) => (
            <Button
              key={c.value}
              size="sm"
              role="radio"
              aria-checked={data.code_channel === c.value}
              variant={data.code_channel === c.value ? "default" : "outline"}
              disabled={choose.isPending}
              onClick={() => data.code_channel !== c.value && choose.mutate(c.value)}
            >
              {c.label}
            </Button>
          ))}
        </div>
      ) : sent ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="wa-code">Code from WhatsApp</Label>
            <Input
              id="wa-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              className="w-36 tracking-widest"
              placeholder="123456"
            />
          </div>
          <Button size="sm" disabled={code.length !== 6 || verify.isPending} onClick={() => verify.mutate()}>
            {verify.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Confirm
          </Button>
          <Button size="sm" variant="ghost" disabled={sendCode.isPending} onClick={() => sendCode.mutate()}>
            Send again
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="outline" disabled={sendCode.isPending} onClick={() => sendCode.mutate()}>
          {sendCode.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Confirm {data.whatsapp_phone} with a code
        </Button>
      )}
    </div>
  );
}
