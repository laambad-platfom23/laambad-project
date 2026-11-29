"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Loader2, Mail, Megaphone, Send } from "lucide-react";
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

const GROUPS: { key: NotificationRule["audience"]; title: string; text: string }[] = [
  { key: "new_users", title: "New users", text: "Sent right after someone signs up." },
  { key: "students", title: "Students", text: "About their courses, payments and progress." },
  { key: "instructors", title: "Instructors", text: "About their courses, books, students and payouts." },
  { key: "admins", title: "Admins", text: "Work waiting for an admin." },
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
  if (user && !admin) return <p className="py-16 text-center text-muted-foreground">Admins only.</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <BellRing className="h-7 w-7 text-primary" /> Notification settings
        </h1>
        <p className="mt-1 text-muted-foreground">Turn each kind of notification on or off — in the bell (in-app) and by e-mail. Changes apply within a minute.</p>
      </div>

      <Broadcast />

      {isLoading || !data ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {GROUPS.map((g) => {
            const rows = data.filter((r) => r.audience === g.key);
            if (!rows.length) return null;
            return (
              <Card key={g.key} className="border-none shadow-sm">
                <CardContent className="p-0">
                  <div className="border-b px-4 py-3">
                    <p className="font-semibold">{g.title}</p>
                    <p className="text-xs text-muted-foreground">{g.text}</p>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] gap-2 border-b bg-muted/40 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <span>Notification</span>
                    <span className="text-center">Bell</span>
                    <span className="text-center">E-mail</span>
                  </div>
                  <ul className="divide-y">
                    {rows.map((r) => (
                      <li key={r.kind} className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center gap-2 px-4 py-2.5">
                        <span className="text-sm">{r.label}</span>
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
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Mail className="h-3.5 w-3.5" /> Sign-in codes and password-reset e-mails are always sent; they cannot be turned off.
      </p>
    </div>
  );
}

function Broadcast() {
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
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not send")),
  });
  return (
    <Card className="border-none shadow-sm">
      <CardContent className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold">
          <Megaphone className="h-5 w-5 text-brand" /> Send a message
        </p>
        <p className="text-xs text-muted-foreground">It appears in everyone&apos;s bell. (No e-mail: sending thousands of e-mails would use up the e-mail quota needed for sign-in codes.)</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>To</Label>
            <select value={audience} onChange={(e) => setAudience(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
              <option value="students">All students</option>
              <option value="instructors">All instructors</option>
              <option value="everyone">Students and instructors</option>
              <option value="course">The students of one course</option>
            </select>
          </div>
          {audience === "course" ? (
            <div className="space-y-1.5">
              <Label>Course</Label>
              <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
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
        <div className="flex justify-end">
          <Button
            onClick={() => window.confirm("Send this message now?") && send.mutate()}
            disabled={send.isPending || !title.trim() || !body.trim() || (audience === "course" && !courseId)}
          >
            {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
