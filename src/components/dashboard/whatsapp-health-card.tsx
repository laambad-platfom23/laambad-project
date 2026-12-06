"use client";

import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Activity, CheckCircle2, CircleDashed, KeyRound, RefreshCw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { whatsappApi } from "@/services/api/student-features";
import { cn } from "@/lib/utils";

const STATUS_TONE: Record<string, string> = {
  delivered: "text-success",
  read: "text-success",
  sent: "text-success",
  queued: "text-muted-foreground",
  failed: "text-destructive",
  undelivered: "text-destructive",
};

function Mark({ ok }: { ok: boolean | null }) {
  if (ok === true) return <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />;
  if (ok === false) return <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />;
  return <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />;
}

/**
 * A55: is Twilio working? Read-only checks run on the server (nothing is sent, no secret is shown), the sign-up
 * WhatsApp check switch, and the WhatsApp sends of the last 7 days by status (counts only). Admins.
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
      else if (r.status === "not submitted" || r.status.startsWith("not")) toast.error(`Not sent to WhatsApp: ${r.detail || r.status}`);
      else toast.success(`${r.created ? "Created" : "OTP template"} — WhatsApp status: ${r.status}. Check again in a few minutes.`);
      refetch();
    },
    onError: (e: Error) => toast.error(e.message || "Could not create the OTP template"),
  });
  const otp = data?.otp_template;
  const otpButton = !!data?.configured && (!otp?.sid || ["unknown", "unsubmitted", "not submitted"].includes(otp.status));

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4" /> Twilio status
          </CardTitle>
          <CardDescription>Checks the keys, the account, the Messaging Service and the code template. Nothing is sent.</CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching} aria-label="Check again">
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading || !data ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <>
            <div
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium",
                data.all_ok ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
              )}
            >
              {data.all_ok
                ? "Twilio accepts the keys. Next: Settings → WhatsApp → Confirm on your own number to prove a message arrives."
                : "Twilio is not ready yet — see the red lines below."}
              {data.blocked_now ? " This server paused WhatsApp for 10 minutes after Twilio refused a send." : ""}
            </div>

            <ul className="space-y-2">
              {data.checks.map((c) => (
                <li key={c.label} className="flex gap-2 text-sm">
                  <Mark ok={c.ok} />
                  <span>
                    <span className="font-medium">{c.label}</span>
                    <span className="block break-words text-xs text-muted-foreground">{c.detail}</span>
                  </span>
                </li>
              ))}
              <li className="flex gap-2 text-sm">
                <Mark ok={data.signup.active ? true : null} />
                <span>
                  <span className="font-medium">WhatsApp check at sign-up</span>
                  <span className="block text-xs text-muted-foreground">
                    {data.signup.active
                      ? "On — new students confirm a WhatsApp number (or choose e-mail instead)."
                      : data.signup.env === "off"
                        ? "Off (WHATSAPP_SIGNUP=off in Vercel). Remove that variable after a test message arrives."
                        : "Off — it turns on by itself once the code template and keys work."}
                  </span>
                </span>
              </li>
            </ul>

            {otpButton ? (
              <div className="rounded-lg border border-dashed p-3 text-sm">
                <p className="mb-2 text-muted-foreground">
                  Creates <span className="font-mono">laambad_otp_code</span> in Twilio — WhatsApp’s authentication format
                  (“123456 is your verification code…” + a Copy code button) — and sends it to WhatsApp for approval. Once
                  approved, every sign-in, reset and WhatsApp check code uses it. Nothing else changes.
                </p>
                <Button size="sm" onClick={() => makeOtp.mutate()} disabled={makeOtp.isPending}>
                  <KeyRound className="mr-1.5 h-4 w-4" />
                  {makeOtp.isPending ? "Creating…" : otp?.sid ? "Submit OTP template to WhatsApp" : "Create OTP template"}
                </Button>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-1.5">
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

            <div>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">WhatsApp sends, last 7 days</p>
              {data.recent.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  None yet. Send one from{" "}
                  <Link href="/dashboard/settings" className="text-brand underline-offset-2 hover:underline">
                    Settings → WhatsApp → Confirm
                  </Link>
                  .
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs text-muted-foreground">
                        <th className="py-1.5 pr-3 font-medium">Message</th>
                        <th className="py-1.5 pr-3 font-medium">Status</th>
                        <th className="py-1.5 pr-3 font-medium">Error</th>
                        <th className="py-1.5 pr-3 text-right font-medium">Count</th>
                        <th className="py-1.5 font-medium">Last</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent.map((r) => (
                        <tr key={`${r.template}-${r.status}-${r.error_code}`} className="border-b last:border-0">
                          <td className="py-1.5 pr-3 font-mono text-xs">{r.template}</td>
                          <td className={cn("py-1.5 pr-3 text-xs font-medium", STATUS_TONE[r.status] ?? "")}>{r.status}</td>
                          <td className="py-1.5 pr-3 text-xs">
                            {r.error_code ? (
                              <a
                                href={`https://www.twilio.com/docs/api/errors/${encodeURIComponent(r.error_code)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-brand underline-offset-2 hover:underline"
                              >
                                {r.error_code}
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-1.5 pr-3 text-right tabular-nums">{r.n}</td>
                          <td className="py-1.5 text-xs text-muted-foreground">{new Date(r.last_at).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {data.failures?.length ? (
              <div>
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">Last failed sends — as Twilio stored them</p>
                <ul className="space-y-2">
                  {data.failures.map((f) => (
                    <li key={f.sid} className="rounded-lg border p-2.5 text-xs">
                      <div className="font-mono text-muted-foreground">{f.sid}</div>
                      {f.error ? (
                        <div className="text-destructive">{f.error}</div>
                      ) : (
                        <div className="mt-1 grid gap-0.5">
                          <span>
                            <span className="text-muted-foreground">From:</span> <span className="font-mono">{f.from}</span>
                            {" · "}
                            <span className="text-muted-foreground">To:</span> <span className="font-mono">{f.to}</span>
                          </span>
                          <span>
                            <span className="text-muted-foreground">Status:</span> {f.status}
                            {f.error_code ? ` · error ${f.error_code}` : ""}
                          </span>
                          {f.error_message ? <span className="text-destructive">{f.error_message}</span> : null}
                          {f.date ? <span className="text-muted-foreground">{f.date}</span> : null}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
