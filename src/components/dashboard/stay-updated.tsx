"use client";

/**
 * A44 — "Stay updated" for students and instructors:
 *  - keeps browser notifications on once the person turned them on (renews the subscription quietly);
 *  - a small banner on the dashboard asks to turn on browser notifications and WhatsApp reminders until they
 *    are on. "Later" hides it for 14 days. Both stay on until the person turns them off (Settings).
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Loader2, MessageCircle, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { growthApi } from "@/services/api/growth";
import { whatsappApi } from "@/services/api/student-features";
import { deviceSubscribed, keepPushOn, pushChoice, pushSupported, turnPushOn } from "@/lib/push-client";

const LATER = "laambad-stay-updated-later";
const LATER_DAYS = 14;

export function StayUpdated() {
  const qc = useQueryClient();
  const push = useQuery({ queryKey: ["push-status"], queryFn: () => growthApi.pushStatus().then((r) => r.data), staleTime: 10 * 60_000 });
  const wa = useQuery({ queryKey: ["my-whatsapp"], queryFn: () => whatsappApi.get().then((r) => r.data), staleTime: 10 * 60_000 });
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [hidden, setHidden] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const until = Number(localStorage.getItem(LATER) || 0);
      setHidden(until > Date.now());
    } catch {
      setHidden(false);
    }
    void deviceSubscribed().then(setSubscribed);
  }, []);

  // on until turned off: renew this device's subscription when the browser dropped it
  const key = push.data?.configured ? push.data.public_key : null;
  useEffect(() => {
    if (key) void keepPushOn(key).then(() => deviceSubscribed().then(setSubscribed));
  }, [key]);

  const askPush = !!key && pushSupported() && subscribed === false && pushChoice() !== "off" && Notification.permission !== "denied";
  const askWa = !!wa.data && !wa.data.consent;
  if (hidden || (!askPush && !askWa)) return null;

  const later = () => {
    try {
      localStorage.setItem(LATER, String(Date.now() + LATER_DAYS * 86_400_000));
    } catch {
      /* private mode */
    }
    setHidden(true);
  };
  const enablePush = async () => {
    if (!key) return;
    setBusy(true);
    try {
      await turnPushOn(key);
      setSubscribed(true);
      void qc.invalidateQueries({ queryKey: ["push-status"] });
      toast.success("Browser notifications are on — they stay on until you turn them off in Settings");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not switch notifications on");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-lb-orange/30 bg-lb-tint/70 px-4 py-3 sm:mx-6 lg:mx-7">
      <BellRing className="h-5 w-5 shrink-0 text-brand-orange" />
      <p className="min-w-0 flex-1 basis-[220px] text-sm text-lb-ink">
        <strong>Stay updated.</strong> Get reminders, new questions, grades and live sessions as they happen
        {askPush && askWa ? " — in this browser and on WhatsApp." : askPush ? " — in this browser." : " — on WhatsApp."}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {askPush ? (
          <Button size="sm" onClick={enablePush} disabled={busy} className="bg-brand-orange hover:bg-brand-orange-hover">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />} Turn on notifications
          </Button>
        ) : null}
        {askWa ? (
          <Button size="sm" variant="outline" asChild>
            <Link href="/dashboard/settings#whatsapp">
              <MessageCircle className="h-4 w-4 text-[#25D366]" /> WhatsApp reminders
            </Link>
          </Button>
        ) : null}
        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={later} aria-label="Later" title="Later">
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
