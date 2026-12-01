"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreateButton } from "@/components/dashboard/page-header";
import { getApiErrorMessage } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, DatabaseBackup, ExternalLink, Hand, Loader2, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtWhen, systemApi } from "@/services/api/system";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/page-header";

const size = (b: number | null) => (b == null ? "—" : b > 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(1)} MB`);

/** A21 (admin): Backup & recovery — the nightly database backup and its restore test (GitHub Actions). */
export default function BackupsPage() {
  const user = useAuthStore((s) => s.user);
  const q = useQuery({ queryKey: ["backups"], queryFn: () => systemApi.backups().then((r) => r.data), enabled: isAdminUser(user), refetchInterval: 60_000 });
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  // A23: "Back up now" — e.g. before fixing data by hand
  const run = useMutation({
    mutationFn: () => systemApi.runBackup(reason.trim()),
    onSuccess: (r) => {
      toast.success(r.data.message);
      setAsking(false);
      setReason("");
      setTimeout(() => qc.invalidateQueries({ queryKey: ["backups"] }), 45_000);
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not start the backup")),
  });
  if (!isAdminUser(user)) return <p className="text-sm text-muted-foreground">Admins only.</p>;
  const d = q.data;
  const late = d?.hours_since_last_ok != null && d.hours_since_last_ok > 30;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
        <PageTitle icon={DatabaseBackup}>Backup & recovery</PageTitle>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Every night the whole database is copied (encrypted) and the copy is restored into an empty test database to prove it works. Copies are kept 30 days.
          The database provider also keeps its own restore history.
        </p>
      </div>
        <CreateButton icon={Hand} onClick={() => setAsking(true)} disabled={!d?.manual_available} title={d && !d.manual_available ? "Add GITHUB_BACKUP_TOKEN in Vercel to switch it on" : undefined}>
          Back up now
        </CreateButton>
      </div>
      {d && !d.manual_available ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          “Back up now” is off until GITHUB_BACKUP_TOKEN is added in Vercel (a GitHub token for this repository with Actions read and write — see docs/BACKUPS.md).
        </p>
      ) : null}
      {!d ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : !d.configured ? (
        <Card className="border-amber-300">
          <CardContent className="flex gap-3 p-5 text-sm">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">No backup has run yet.</p>
              <p className="mt-1 text-muted-foreground">The nightly job starts once the repository secrets are added (see docs/BACKUPS.md). The first run appears here.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className={cn(late ? "border-destructive/40" : "border-success/40")}>
            <CardContent className="flex items-center gap-3 p-5">
              {late ? <AlertTriangle className="h-6 w-6 text-destructive" /> : <CheckCircle2 className="h-6 w-6 text-success" />}
              <div>
                <p className="font-semibold">{d.last_ok_at ? `Last good backup: ${fmtWhen(d.last_ok_at)}` : "No good backup yet"}</p>
                <p className="text-sm text-muted-foreground">{late ? "More than 30 hours ago — check the GitHub Actions job." : "Backups are running every night."}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Started</th>
                    <th className="px-3 py-2">Backup</th>
                    <th className="px-3 py-2">Size</th>
                    <th className="px-3 py-2">Restore test</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {d.data.map((b) => (
                    <tr key={b.id}>
                      <td className="px-3 py-2">
                        <p className="whitespace-nowrap">{fmtWhen(b.started_at)}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {b.trigger === "manual" ? `Manual${b.requested_by ? ` · ${b.requested_by}` : ""}` : "Nightly"}
                        </p>
                        {b.note ? <p className="max-w-[260px] truncate text-[11px] italic text-muted-foreground" title={b.note}>“{b.note}”</p> : null}
                      </td>
                      <td className="px-3 py-2">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", b.status === "ok" ? "bg-success-soft text-success" : b.status === "running" ? "bg-muted" : "bg-destructive/10 text-destructive")}>
                          {b.status}
                        </span>
                        {b.tables ? <span className="ml-2 text-xs text-muted-foreground">{b.tables} tables</span> : null}
                      </td>
                      <td className="px-3 py-2 tabular-nums">{size(b.size_bytes)}</td>
                      <td className="px-3 py-2">
                        {b.restore_ok == null ? "—" : b.restore_ok ? (
                          <span className="inline-flex items-center gap-1 text-success"><CheckCircle2 className="h-4 w-4" /> Restored OK</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-destructive"><XCircle className="h-4 w-4" /> Failed</span>
                        )}
                        {b.restore_note ? <p className="text-xs text-muted-foreground">{b.restore_note}</p> : null}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {b.run_url ? (
                          <a href={b.run_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                            Run <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#E84A27] to-[#FF8A66] text-white">
                <DatabaseBackup className="h-5 w-5" />
              </span>
              Back up now
            </DialogTitle>
            <DialogDescription>
              A full copy of the database is made now (and tested by restoring it) — do this before fixing data by hand. It takes about 5–10 minutes.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="bk-reason">Why?</Label>
            <Input id="bk-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. before fixing the December payments" maxLength={300} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAsking(false)}>
              Cancel
            </Button>
            <Button className="bg-[#E84A27] text-white hover:bg-[#d63f1e]" disabled={run.isPending || reason.trim().length < 3} onClick={() => run.mutate()}>
              {run.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <DatabaseBackup className="h-4 w-4" />} Start the backup
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
