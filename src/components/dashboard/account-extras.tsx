"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BellRing, ExternalLink, ImagePlus, KeyRound, Loader2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { growthApi } from "@/services/api/growth";
import { uploadsApi } from "@/services/api/uploads";
import { getApiErrorMessage } from "@/lib/utils";

/** A25: change the password while signed in. */
export function ChangePasswordCard() {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 8) return toast.error("The new password needs at least 8 characters");
    if (next !== again) return toast.error("The two new passwords are not the same");
    setBusy(true);
    try {
      await growthApi.changePassword(cur, next);
      toast.success("Password changed");
      setCur("");
      setNext("");
      setAgain("");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not change the password"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#E84A27]" /> Change password
        </CardTitle>
        <CardDescription>
          Use at least 8 characters. Signed up with Google and never set a password?{" "}
          <Link href="/forgot-password" className="font-medium text-brand hover:underline">
            Set one here
          </Link>
          .
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="pw-cur">Current password</Label>
            <Input id="pw-cur" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-new">New password</Label>
            <Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-again">New password again</Label>
            <Input id="pw-again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required minLength={8} />
          </div>
          <div className="sm:col-span-3">
            <Button type="submit" disabled={busy || !cur || !next}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Change password
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function keyBytes(base64url: string) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** A25: browser push notifications on this device. */
export function PushCard() {
  const status = useQuery({ queryKey: ["push-status"], queryFn: () => growthApi.pushStatus().then((r) => r.data) });
  const [supported, setSupported] = useState(true);
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setSupported(false);
      return;
    }
    navigator.serviceWorker.getRegistration("/").then(async (reg) => setOn(!!(await reg?.pushManager.getSubscription())));
  }, []);
  const turnOn = async () => {
    const key = status.data?.public_key;
    if (!key) return;
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") throw new Error("Notifications are blocked for this site — allow them in the browser settings.");
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
      await growthApi.pushSubscribe(sub.toJSON());
      setOn(true);
      toast.success("Browser notifications are on for this device");
    } catch (e) {
      toast.error(e instanceof Error && !("response" in e) ? e.message : getApiErrorMessage(e, "Could not switch notifications on"));
    } finally {
      setBusy(false);
    }
  };
  const turnOff = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await growthApi.pushUnsubscribe(sub.endpoint).catch(() => undefined);
        await sub.unsubscribe();
      }
      setOn(false);
      toast.success("Browser notifications are off for this device");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-[#E84A27]" /> Browser notifications
        </CardTitle>
        <CardDescription>Reminders, announcements, live sessions and offers pop up on this device, even when Laambad is closed.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        {!supported ? (
          <p className="text-sm text-muted-foreground">This browser does not support notifications (on iPhone, add Laambad to the Home Screen first).</p>
        ) : status.data && !status.data.configured ? (
          <p className="text-sm text-muted-foreground">Browser notifications are being switched on by the Laambad team — check back soon.</p>
        ) : (
          <>
            <p className="text-sm">
              This device: <strong>{on === null ? "…" : on ? "on" : "off"}</strong>
            </p>
            {on ? (
              <Button variant="outline" onClick={turnOff} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Turn off
              </Button>
            ) : (
              <Button onClick={turnOn} disabled={busy || !status.data?.public_key} className="bg-[#E84A27] hover:bg-[#d63f1e]">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />} Turn on
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** A25: the instructor's public profile (headline, biography, qualifications, cover). */
export function InstructorProfileCard({ userId }: { userId: string }) {
  const q = useQuery({ queryKey: ["my-public-profile"], queryFn: () => growthApi.myProfile().then((r) => r.data) });
  const [f, setF] = useState({ headline: "", bio: "", qualifications: "", cover_url: "" });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (q.data) setF(q.data);
  }, [q.data]);
  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image");
    setUploading(true);
    try {
      const r = await uploadsApi.uploadMedia(file, "avatars");
      setF((x) => ({ ...x, cover_url: r.url }));
      toast.success("Cover uploaded — remember to save");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not upload the cover"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const save = async () => {
    setBusy(true);
    try {
      await growthApi.saveProfile(f);
      toast.success("Public profile saved");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not save the profile"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserRound className="h-5 w-5 text-[#E84A27]" /> Public instructor profile
        </CardTitle>
        <CardDescription>
          Students see this on your profile page and next to your courses.{" "}
          <Link href={`/instructors/${userId}`} target="_blank" className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
            View my profile <ExternalLink className="h-3 w-3" />
          </Link>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label>Cover image</Label>
          <div
            className="mt-1.5 flex h-28 items-end justify-end rounded-xl bg-gradient-to-r from-[#0B1F3A] to-[#E84A27] bg-cover bg-center p-2"
            style={f.cover_url ? { backgroundImage: `url(${f.cover_url})` } : undefined}
          >
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={upload} />
            <Button type="button" size="sm" variant="secondary" disabled={uploading} onClick={() => fileRef.current?.click()}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {f.cover_url ? "Change cover" : "Add cover"}
            </Button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">A wide image (about 1600 × 400). Your profile photo is set above.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pp-headline">Headline</Label>
          <Input id="pp-headline" maxLength={160} value={f.headline} onChange={(e) => setF({ ...f, headline: e.target.value })} placeholder="e.g. Certified accountant · 10 years teaching finance" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pp-bio">Biography</Label>
          <Textarea id="pp-bio" rows={5} maxLength={5000} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} placeholder="Who you are, what you teach and how you help students." />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pp-q">Qualifications (one per line)</Label>
          <Textarea id="pp-q" rows={4} maxLength={3000} value={f.qualifications} onChange={(e) => setF({ ...f, qualifications: e.target.value })} placeholder={"MSc Finance — University of Nairobi\nACCA member"} />
        </div>
        <Button onClick={save} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save public profile
        </Button>
      </CardContent>
    </Card>
  );
}
