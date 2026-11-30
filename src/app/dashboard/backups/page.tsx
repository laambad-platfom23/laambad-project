"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, DatabaseBackup, ExternalLink, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtWhen, systemApi } from "@/services/api/system";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn } from "@/lib/utils";

const size = (b: number | null) => (b == null ? "—" : b > 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(1)} MB`);

/** A21 (admin): Backup & recovery — the nightly database backup and its restore test (GitHub Actions). */
export default function BackupsPage() {
  const user = useAuthStore((s) => s.user);
  const q = useQuery({ queryKey: ["backups"], queryFn: () => systemApi.backups().then((r) => r.data), enabled: isAdminUser(user), refetchInterval: 120_000 });
  if (!isAdminUser(user)) return <p className="text-sm text-muted-foreground">Admins only.</p>;
  const d = q.data;
  const late = d?.hours_since_last_ok != null && d.hours_since_last_ok > 30;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <DatabaseBackup className="h-7 w-7 text-primary" /> Backup & recovery
        </h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Every night the whole database is copied (encrypted) and the copy is restored into an empty test database to prove it works. Copies are kept 30 days.
          The database provider also keeps its own restore history.
        </p>
      </div>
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
                      <td className="whitespace-nowrap px-3 py-2">{fmtWhen(b.started_at)}</td>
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
    </div>
  );
}
