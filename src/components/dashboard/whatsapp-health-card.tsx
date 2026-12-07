"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Activity, AlertTriangle, CheckCheck, CheckCircle2, ChevronDown, CircleDashed, KeyRound, RefreshCw, Send, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { whatsappApi, type WhatsappHealth } from "@/services/api/student-features";
import { cn } from "@/lib/utils";

/** what each internal message name means for an admin */
const MESSAGE_LABEL: Record<string, string> = {
  verifyWhatsapp: "Number check code",
  loginCode: "Sign-in code",
  passwordReset: "Password reset code",
  accountAlert: "Account alert",
};
const label = (t: string) => MESSAGE_LABEL[t] ?? t.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

const STATUS_TONE: Record<string, string> = {
  delivered: "bg-success/15 text-success",
  read: "bg-success/15 text-success",
  sent: "bg-brand/10 text-brand",
  queued: "bg-muted text-muted-foreground",
  failed: "bg-destructive/15 text-destructive",
  undelivered: "bg-destructive/15 text-destructive",
};

function Mark({ ok }: { ok: boolean | null }) {
  if (ok === true) return <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />;
  if (ok === false) return <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />;
  return <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />;
}

function Stat({ icon: Icon, value, label, tone }: { icon: typeof Send; value: number; label: string; tone: string }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <div className={cn("flex items-center gap-1.5 text-xs font-medium", tone)}>
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

/** a section that opens on click — closed when everything is fine */
function Fold({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group rounded-xl border">
      <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="h-4 w-4 text-muted-foreground transition group-open:rotate-180" />
      </summary>
      <div className="border-t px-3 py-3">{children}</div>
    </details>
  );
}

function totals(recent: WhatsappHealth["recent"]) {
  const sum = (st: string[]) => recent.filter((r) => st.includes(r.status)).reduce((n, r) => n + r.n, 0);
  return { arrived: sum(["delivered", "read"]), read: sum(["read"]), sent: sum(["sent", "queued", "accepted"]), failed: sum(["failed", "undelivered"]) };
}

/**
 * A55 / A61: is WhatsApp working? One clear status line, the sends of the last 7 days, and the technical
 * checks folded away (they open by themselves when something is wrong). Read-only — nothing is sent. Admins.
 */
export function WhatsappHealthCard() {
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["wa-health"],
    queryFn: () => whatsappApi.health().then((r) => r.data),
    staleTime: 30_000,
  });
  // A58: create / submit the OTP template (laambad_otp_code)
  const makeOtp = useMutation({
    mutationFn: () => whatsappApi.createCodeTemplate().then((r) => r.data),
    onSuccess: (r) => {
      if (r.status === "approved") toast.success("The OTP template is approved — codes now use it.");
      else if (r.status.startsWith("not")) toast.error(`Not sent to WhatsApp: ${r.detail || r.status}`);
      else toast.success(`${r.created ? "Created" : "OTP template"} — WhatsApp status: ${r.status}. Check again in a few minutes.`);
      refetch();
    },
    onError: (e: Error) => toast.error(e.message || "Could not create the OTP template"),
  });
  const otp = data?.otp_template;
  const otpButton = !!data?.configured && (!otp?.sid || ["unknown", "unsubmitted", "not submitted"].includes(otp.status));

  const working = !!data?.all_ok && otp?.status === "approved";
  const t = totals(data?.recent ?? []);
  // only failures of the last 24 hours count as a current problem
  const dayAgo = Date.now() - 24 * 3600_000;
  const freshFailures = (data?.failures ?? []).filter((f) => !f.date || new Date(f.date).getTime() > dayAgo);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4" /> Status
          </CardTitle>
          <CardDescription>Twilio, the sender number and the messages of the last 7 days.</CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching} aria-label="Check again">
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading || !data ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <>
            <div
              className={cn(
                "flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm",
                working ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
              )}
            >
              {working ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />}
              <div>
                <p className="font-semibold">{working ? "WhatsApp is working" : "WhatsApp needs attention"}</p>
                <p className="text-xs opacity-90">
                  {working
                    ? data.signup.active
                      ? "Codes and course messages go out automatically. Every student and instructor confirms a WhatsApp number at sign-in."
                      : "Codes and course messages go out automatically. The WhatsApp check at sign-in is off (WHATSAPP_SIGNUP=off in Vercel)."
                    : "Open “Technical checks” below to see what is wrong."}
                  {data.blocked_now ? " This server paused WhatsApp for 10 minutes after Twilio refused a send." : ""}
                </p>
              </div>
            </div>

            {otpButton ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-3 text-sm">
                <span className="text-muted-foreground">The OTP template for login codes is not in Twilio yet.</span>
                <Button size="sm" onClick={() => makeOtp.mutate()} disabled={makeOtp.isPending}>
                  <KeyRound className="mr-1.5 h-4 w-4" />
                  {makeOtp.isPending ? "Creating…" : otp?.sid ? "Submit OTP template" : "Create OTP template"}
                </Button>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat icon={CheckCircle2} value={t.arrived} label="Delivered" tone="text-success" />
              <Stat icon={CheckCheck} value={t.read} label="Read" tone="text-success" />
              <Stat icon={Send} value={t.sent} label="On the way" tone="text-brand" />
              <Stat icon={XCircle} value={t.failed} label="Failed" tone={t.failed ? "text-destructive" : "text-muted-foreground"} />
            </div>

            {data.recent.length ? (
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                      <th className="px-3 py-2 font-medium">Message</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 text-right font-medium">Count</th>
                      <th className="px-3 py-2 font-medium">Last</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.map((r) => (
                      <tr key={`${r.template}-${r.status}-${r.error_code}`} className="border-b last:border-0">
                        <td className="px-3 py-2">{label(r.template)}</td>
                        <td className="px-3 py-2">
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STATUS_TONE[r.status] ?? "bg-muted text-muted-foreground")}>
                            {r.status}
                            {r.error_code ? ` · ${r.error_code}` : ""}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{r.n}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{new Date(r.last_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No WhatsApp messages in the last 7 days.</p>
            )}

            <Fold title={`Technical checks${data.all_ok ? "" : " — something is wrong"}`} open={!data.all_ok}>
              <ul className="space-y-2">
                {data.checks.map((c) => (
                  <li key={c.label} className="flex gap-2 text-sm">
                    <Mark ok={c.ok} />
                    <span className="min-w-0">
                      <span className="font-medium">{c.label}</span>
                      <span className="block break-words text-xs text-muted-foreground">{c.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {Object.entries(data.keys).map(([k, set]) => (
                  <span
                    key={k}
                    className={cn(
                      "rounded-full px-2 py-0.5 font-mono text-[11px]",
                      set ? "bg-success/15 text-success" : "bg-muted text-muted-foreground line-through"
                    )}
                  >
                    {k}
                  </span>
                ))}
              </div>
            </Fold>

            {data.failures?.length ? (
              <Fold title={`Failed sends${freshFailures.length ? ` — ${freshFailures.length} in the last 24 hours` : " (older)"}`} open={freshFailures.length > 0}>
                <ul className="space-y-2">
                  {data.failures.map((f) => (
                    <li key={f.sid} className="rounded-lg border p-2.5 text-xs">
                      {f.error ? (
                        <div className="text-destructive">{f.error}</div>
                      ) : (
                        <div className="grid gap-0.5">
                          <span>
                            To <span className="font-mono">{f.to}</span>
                            {f.error_code ? (
                              <>
                                {" · error "}
                                <a
                                  href={`https://www.twilio.com/docs/api/errors/${encodeURIComponent(f.error_code)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-brand underline-offset-2 hover:underline"
                                >
                                  {f.error_code}
                                </a>
                              </>
                            ) : null}
                          </span>
                          {f.error_message ? <span className="text-destructive">{f.error_message}</span> : null}
                          {f.date ? <span className="text-muted-foreground">{new Date(f.date).toLocaleString()}</span> : null}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </Fold>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
