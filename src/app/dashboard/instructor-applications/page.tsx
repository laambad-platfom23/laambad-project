"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, GraduationCap, Loader2, Mail, Phone, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import apiClient from "@/services/api/client";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn, formatDate, getApiErrorMessage } from "@/lib/utils";

type Application = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  expertise: string;
  bio: string;
  course_idea: string | null;
  links: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  has_account: boolean;
  created_at: string;
  reviewed_at: string | null;
};

const TABS = [
  { key: "pending", label: "Waiting" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

/** A19 — admins review "Become an instructor" applications (approve → the account becomes an instructor). */
export default function InstructorApplicationsPage() {
  const user = useAuthStore((s) => s.user);
  const admin = isAdminUser(user);
  const qc = useQueryClient();
  const [status, setStatus] = useState("pending");
  const [acting, setActing] = useState<{ a: Application; action: "approve" | "reject" } | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ["instructor-applications", status],
    queryFn: () => apiClient.get<{ counts: Record<string, number>; data: Application[] }>("/api/v1/admin/instructor-applications", { params: { status } }).then((r) => r.data),
    enabled: admin,
  });
  if (user && !admin) return <p className="py-16 text-center text-muted-foreground">Admins only.</p>;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <GraduationCap className="h-7 w-7 text-primary" /> Instructor applications
        </h1>
        <p className="mt-1 text-muted-foreground">
          People who applied on “Become an instructor”. Approving makes their account an instructor (a new account is created when the e-mail has none) and e-mails
          them how to sign in at /instructor.
        </p>
      </div>
      <div className="inline-flex rounded-full border bg-card p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStatus(t.key)}
            className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold", status === t.key ? "bg-brand text-white" : "text-muted-foreground hover:text-foreground")}
          >
            {t.label}
            {data?.counts[t.key] ? <span className="ml-1 opacity-80">({data.counts[t.key]})</span> : null}
          </button>
        ))}
      </div>
      {isLoading || !data ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : !data.data.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">No applications here.</CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {data.data.map((a) => (
            <li key={a.id} className="rounded-2xl border bg-card p-5">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-bold">{a.name}</p>
                  <p className="font-medium text-brand">{a.expertise}</p>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" /> {a.email}
                    </span>
                    {a.phone ? (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" /> {a.phone}
                      </span>
                    ) : null}
                    <span>applied {formatDate(a.created_at)}</span>
                    <span>{a.has_account ? "has a Laambad account" : "no account yet"}</span>
                  </p>
                </div>
                {a.status === "pending" ? (
                  <div className="flex shrink-0 gap-2">
                    <Button size="sm" onClick={() => setActing({ a, action: "approve" })}>
                      <Check className="h-4 w-4" /> Approve
                    </Button>
                    <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setActing({ a, action: "reject" })}>
                      <X className="h-4 w-4" /> Reject
                    </Button>
                  </div>
                ) : (
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", a.status === "approved" ? "bg-success-soft text-success" : "bg-destructive/10 text-destructive")}>
                    {a.status === "approved" ? "Approved" : "Rejected"}
                  </span>
                )}
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{a.bio}</p>
              {a.course_idea ? (
                <p className="mt-2 whitespace-pre-line rounded-lg bg-muted/50 px-3 py-2 text-sm">
                  <b>Course idea: </b>
                  {a.course_idea}
                </p>
              ) : null}
              {a.links ? <p className="mt-2 break-all text-sm text-muted-foreground">Links: {a.links}</p> : null}
              {a.admin_note ? <p className="mt-2 text-sm text-destructive">Reason: {a.admin_note}</p> : null}
            </li>
          ))}
        </ul>
      )}
      {acting ? (
        <ReviewDialog
          a={acting.a}
          action={acting.action}
          onClose={() => setActing(null)}
          onDone={() => {
            setActing(null);
            qc.invalidateQueries({ queryKey: ["instructor-applications"] });
            qc.invalidateQueries({ queryKey: ["instructor-applications-count"] });
          }}
        />
      ) : null}
    </div>
  );
}

function ReviewDialog({ a, action, onClose, onDone }: { a: Application; action: "approve" | "reject"; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState("");
  const go = useMutation({
    mutationFn: () => apiClient.post<{ account_created: boolean; email_sent: boolean }>(`/api/v1/admin/instructor-applications/${a.id}`, { action, note: note.trim() || undefined }),
    onSuccess: (r) => {
      toast.success(
        action === "approve"
          ? `${a.name} is now an instructor${r.data.account_created ? " (new account)" : ""}${r.data.email_sent ? " — e-mail sent" : ""}`
          : "Application rejected — the applicant was told"
      );
      onDone();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{action === "approve" ? `Approve ${a.name}?` : `Reject ${a.name}?`}</DialogTitle>
          <DialogDescription>
            {action === "approve"
              ? a.has_account
                ? "Their account becomes an instructor account. They sign in at /instructor."
                : "A new instructor account is created with this e-mail. They set their password with “Forgot password”, then sign in at /instructor."
              : "Write the reason — it is sent to the applicant."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>{action === "approve" ? "Note (optional)" : "Reason"}</Label>
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => go.mutate()} disabled={go.isPending || (action === "reject" && !note.trim())} variant={action === "reject" ? "destructive" : "default"}>
              {go.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {action === "approve" ? "Approve" : "Reject"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
