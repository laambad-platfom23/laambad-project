"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, GraduationCap, Info, Loader2, Mail, Megaphone, Presentation, Send, ShieldCheck, UserPlus } from "lucide-react";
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
  { key: "new_users", title: "New users", text: "Sent right after someone signs up.", icon: UserPlus, tone: "from-emerald-600 to-emerald-400" },
  { key: "students", title: "Students", text: "About their courses, payments and progress.", icon: GraduationCap, tone: "from-[#E84A27] to-[#FF8A66]" },
  { key: "instructors", title: "Instructors", text: "About their courses, books, students and payouts.", icon: Presentation, tone: "from-[#0B1F3A] to-[#2E5A8C]" },
  { key: "admins", title: "Admins", text: "Work waiting for an admin.", icon: ShieldCheck, tone: "from-violet-600 to-violet-400" },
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
    mutationFn: ({ kind, patch }: { kind: string; patch: { in_app?: boolean; email?: boolean } }) => financeApi.saveNotificationRule(kind, patch),
    onSuccess: (r) => {
      qc.setQueryData<NotificationRule[]>(["notification-rules"], (cur) => (cur ?? []).map((x) => (x.kind === r.data.kind ? { ...x, in_app: r.data.in_app, email_on: r.data.email_on } : x)));
      toast.success("Saved");
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const [broadcast, setBroadcast] = useState(false);
  if (user && !admin) return <p className="py-16 text-center text-muted-foreground">Admins only.</p>;
  const on = (data ?? []).filter((r) => r.in_app).length;
  const mailOn = (data ?? []).filter((r) => r.email && r.email_on).length;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={BellRing}
        title="Notification settings"
        description="Turn each kind of notification on or off — in the bell and by e-mail. Changes apply within a minute."
        actions={
          <CreateButton icon={Megaphone} onClick={() => setBroadcast(true)}>
            Send a message
          </CreateButton>
        }
      />
      {data ? (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1F3A]/[0.06] px-3 py-1 font-medium text-[#0B1F3A] dark:bg-white/10 dark:text-white">
            <Bell className="h-3.5 w-3.5 text-[#E84A27]" /> {on} of {data.length} on in the bell
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1F3A]/[0.06] px-3 py-1 font-medium text-[#0B1F3A] dark:bg-white/10 dark:text-white">
            <Mail className="h-3.5 w-3.5 text-[#E84A27]" /> {mailOn} of {data.filter((r) => r.email).length} on by e-mail
          </span>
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
                    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm", g.tone)}>
                      <g.icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0B1F3A] dark:text-white">{g.title}</p>
                      <p className="text-xs text-muted-foreground">{g.text}</p>
                    </div>
                    <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{rows.length}</span>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] gap-2 border-b bg-[#0B1F3A]/[0.03] px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground dark:bg-white/5">
                    <span>Notification</span>
                    <span className="flex items-center justify-center gap-1">
                      <Bell className="h-3.5 w-3.5" /> Bell
                    </span>
                    <span className="flex items-center justify-center gap-1">
                      <Mail className="h-3.5 w-3.5" /> E-mail
                    </span>
                  </div>
                  <ul className="divide-y">
                    {rows.map((r) => (
                      <li key={r.kind} className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center gap-2 px-4 py-3 transition hover:bg-[#E84A27]/[0.03]">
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
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <p className="flex items-start gap-2 rounded-xl border border-[#0B1F3A]/10 bg-[#0B1F3A]/[0.03] px-3.5 py-2.5 text-xs text-muted-foreground dark:bg-white/5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#E84A27]" /> Sign-in codes and password-reset e-mails are always sent; they cannot be turned off.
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
  const { data: courses } = useQuery({
    queryKey: ["broadcast-courses"],
    queryFn: () => coursesApi.list(1, 200, false).then((r) => r.data.data),
    enabled: audience === "course",
    staleTime: 5 * 60_000,
  });
  const send = useMutation({
    mutationFn: () => financeApi.broadcast({ audience, course_id: audience === "course" ? courseId : undefined, title: title.trim(), body: body.trim(), link: link.trim() || undefined }),
    onSuccess: (r) => {
      toast.success(`Sent to ${r.data.sent.toLocaleString()} people`);
      setTitle("");
      setBody("");
      setLink("");
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not send")),
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#E84A27] to-[#FF8A66] text-white">
              <Megaphone className="h-5 w-5" />
            </span>
            Send a message
          </DialogTitle>
          <DialogDescription>It appears in everyone&apos;s bell. (No e-mail: thousands of e-mails would use up the quota needed for sign-in codes.)</DialogDescription>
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
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="bg-[#E84A27] text-white hover:bg-[#d63f1e]"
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
