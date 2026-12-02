"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, GraduationCap, Info, Loader2, Mail, Megaphone, MessageCircle, MonitorSmartphone, Presentation, Send, ShieldCheck, UserPlus } from "lucide-react";
import { growthApi } from "@/services/api/growth";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CreateButton, PageHeader } from "@/components/dashboard/page-header";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { financeApi, type NotificationRule } from "@/services/api/finance";
import { coursesApi } from "@/services/api/courses";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { getApiErrorMessage } from "@/lib/utils";

const GROUPS: { key: NotificationRule["audience"]; title: string; text: string; icon: React.ComponentType<{ className?: string }>; tone: string }[] = [
  { key: "new_users", title: "New users", text: "Sent right after someone signs up.", icon: UserPlus, tone: "bg-success" },
  { key: "students", title: "Students", text: "About their courses, payments and progress.", icon: GraduationCap, tone: "bg-brand-orange" },
  { key: "instructors", title: "Instructors", text: "About their courses, books, students and payouts.", icon: Presentation, tone: "bg-brand-navy" },
  { key: "admins", title: "Admins", text: "Work waiting for an admin.", icon: ShieldCheck, tone: "bg-brand-navy-soft" },
];

/** A18: notification management — every kind on / off (bell and e-mail), and messages to everyone. */
export default function NotificationSettingsPage() {
  const user = useAuthStore((s) => s.user);
  const admin = isAdminUser(user);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["notification-rules"],
    queryFn: () => financeApi.notificationRules().then((r) => r.data.data),
    enabled: admin,
  });
  const save = useMutation({
    mutationFn: ({ kind, patch }: { kind: string; patch: { in_app?: boolean; email?: boolean; whatsapp?: boolean; push?: boolean } }) =>
      financeApi.saveNotificationRule(kind, patch),
    onSuccess: (r) => {
      const d = r.data as NotificationRule;
      qc.setQueryData<NotificationRule[]>(["notification-rules"], (cur) =>
        (cur ?? []).map((x) => (x.kind === d.kind ? { ...x, in_app: d.in_app, email_on: d.email_on, whatsapp_on: d.whatsapp_on, push_on: d.push_on } : x))
      );
      toast.success("Saved");
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const [broadcast, setBroadcast] = useState(false);
  // A25: are WhatsApp and browser push switched on (keys set on the server)?
  const channels = useQuery({ queryKey: ["notify-channels"], queryFn: () => growthApi.channels().then((r) => r.data), enabled: admin });
  if (user && !admin) return <p className="py-16 text-center text-muted-foreground">Admins only.</p>;
  const on = (data ?? []).filter((r) => r.in_app).length;
  const mailOn = (data ?? []).filter((r) => r.email && r.email_on).length;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={BellRing}
        title="Notification settings"
        description="Turn each kind of notification on or off — in the bell, by e-mail, WhatsApp and browser push. Changes apply within a minute."
        actions={
          <CreateButton icon={Megaphone} onClick={() => setBroadcast(true)}>
            Send a message
          </CreateButton>
        }
      />
      {data ? (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-navy/[0.06] px-3 py-1 font-medium text-brand-navy dark:bg-white/10 dark:text-white">
            <Bell className="h-3.5 w-3.5 text-brand-orange" /> {on} of {data.length} on in the bell
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-navy/[0.06] px-3 py-1 font-medium text-brand-navy dark:bg-white/10 dark:text-white">
            <Mail className="h-3.5 w-3.5 text-brand-orange" /> {mailOn} of {data.filter((r) => r.email).length} on by e-mail
          </span>
          {channels.data ? (
            <>
              <span
                className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium", channels.data.whatsapp ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900")}
                title={channels.data.whatsapp ? "Sent to students who opted in with their number" : "Set WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID (Meta WhatsApp Cloud API) to switch it on"}
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp {channels.data.whatsapp ? "connected" : "not connected yet"}
              </span>
              <span
                className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium", channels.data.push ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900")}
                title={channels.data.push ? "Sent to browsers that switched notifications on" : "Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to switch it on"}
              >
                <MonitorSmartphone className="h-3.5 w-3.5" /> Browser push {channels.data.push ? "on" : "not set up yet"}
              </span>
            </>
          ) : null}
        </div>
      ) : null}
      <Broadcast open={broadcast} onClose={() => setBroadcast(false)} />

      {isLoading || !data ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {GROUPS.map((g) => {
            const rows = data.filter((r) => r.audience === g.key);
            if (!rows.length) return null;
            return (
              <Card key={g.key} className="overflow-hidden rounded-2xl border shadow-sm">
                <CardContent className="p-0">
                  <div className="flex items-center gap-3 border-b px-4 py-3.5">
                    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm", g.tone)}>
                      <g.icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-brand-navy dark:text-white">{g.title}</p>
                      <p className="text-xs text-muted-foreground">{g.text}</p>
                    </div>
                    <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{rows.length}</span>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem_3.5rem_3.5rem] gap-1 border-b bg-brand-navy/[0.03] px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground dark:bg-white/5">
                    <span>Notification</span>
                    <span className="flex items-center justify-center gap-1">
                      <Bell className="h-3.5 w-3.5" /> Bell
                    </span>
                    <span className="flex items-center justify-center gap-1">
                      <Mail className="h-3.5 w-3.5" /> E-mail
                    </span>
                    <span className="flex items-center justify-center gap-1" title="WhatsApp (students who opted in)">
                      <MessageCircle className="h-3.5 w-3.5" /> WA
                    </span>
                    <span className="flex items-center justify-center gap-1" title="Browser push">
                      <MonitorSmartphone className="h-3.5 w-3.5" /> Push
                    </span>
                  </div>
                  <ul className="divide-y">
                    {rows.map((r) => (
                      <li key={r.kind} className="grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem_3.5rem_3.5rem] items-center gap-1 px-4 py-3 transition hover:bg-brand-orange/[0.03]">
                        <span className="text-sm font-medium">{r.label}</span>
                        <span className="flex justify-center">
                          <Switch checked={r.in_app} onCheckedChange={(v) => save.mutate({ kind: r.kind, patch: { in_app: v } })} aria-label={`${r.label}: bell`} />
                        </span>
                        <span className="flex justify-center">
                          {r.email ? (
                            <Switch checked={r.email_on} onCheckedChange={(v) => save.mutate({ kind: r.kind, patch: { email: v } })} aria-label={`${r.label}: e-mail`} />
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </span>
                        <span className="flex justify-center">
                          {r.whatsapp ? (
                            <Switch checked={!!r.whatsapp_on} onCheckedChange={(v) => save.mutate({ kind: r.kind, patch: { whatsapp: v } })} aria-label={`${r.label}: WhatsApp`} />
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </span>
                        <span className="flex justify-center">
                          <Switch checked={r.push_on !== false} onCheckedChange={(v) => save.mutate({ kind: r.kind, patch: { push: v } })} aria-label={`${r.label}: browser push`} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <p className="flex items-start gap-2 rounded-xl border border-brand-navy/10 bg-brand-navy/[0.03] px-3.5 py-2.5 text-xs text-muted-foreground dark:bg-white/5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-orange" /> Sign-in codes and password-reset e-mails are always sent; they cannot be turned off.
      </p>
    </div>
  );
}

function Broadcast({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [audience, setAudience] = useState("students");
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  // A38: e-mail only when asked (it counts against the e-mail plan)
  const [byEmail, setByEmail] = useState(false);
  const { data: courses } = useQuery({
    queryKey: ["broadcast-courses"],
    queryFn: () => coursesApi.list(1, 200, false).then((r) => r.data.data),
    enabled: audience === "course",
    staleTime: 5 * 60_000,
  });
  const send = useMutation({
    mutationFn: () => financeApi.broadcast({ audience, course_id: audience === "course" ? courseId : undefined, title: title.trim(), body: body.trim(), link: link.trim() || undefined, email: byEmail }),
    onSuccess: (r) => {
      toast.success(`Sent to ${r.data.sent.toLocaleString()} people`);
      setTitle("");
      setBody("");
      setLink("");
      setByEmail(false);
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not send")),
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-orange text-white">
              <Megaphone className="h-5 w-5" />
            </span>
            Send a message
          </DialogTitle>
          <DialogDescription>It appears in everyone&apos;s bell, and as a browser notification / WhatsApp where those are on.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>To</Label>
            <select value={audience} onChange={(e) => setAudience(e.target.value)} className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm">
              <option value="students">All students</option>
              <option value="instructors">All instructors</option>
              <option value="everyone">Students and instructors</option>
              <option value="course">The students of one course</option>
            </select>
          </div>
          {audience === "course" ? (
            <div className="space-y-1.5">
              <Label>Course</Label>
              <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm">
                <option value="">Choose a course</option>
                {(courses ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {decodeHtmlEntities(c.title)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Link (optional)</Label>
              <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="/courses" />
            </div>
          )}
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Message</Label>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={2000} />
          </div>
          <label className="flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm sm:col-span-2">
            <input type="checkbox" checked={byEmail} onChange={(e) => setByEmail(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[hsl(var(--brand))]" />
            <span>
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <Mail className="h-4 w-4 text-brand-orange" /> Also send by e-mail
              </span>
              <span className="text-xs text-muted-foreground">
                To confirmed e-mail addresses, at most 2,000 people per message. Every e-mail counts against the e-mail plan (Resend), which also sends the sign-in codes.
              </span>
            </span>
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="bg-brand-orange text-white hover:bg-[#d63f1e]"
            onClick={() => window.confirm("Send this message now?") && send.mutate()}
            disabled={send.isPending || !title.trim() || !body.trim() || (audience === "course" && !courseId)}
          >
            {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send now
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
