"use client";

import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Bell, CheckCircle2, Inbox, Mail, MessageCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { fmtWhen, systemApi } from "@/services/api/system";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";

/** A21 (admin): one place for every message the platform sends — e-mail, in-app (bell) and WhatsApp. */
export default function NotificationCenterPage() {
  const user = useAuthStore((s) => s.user);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [failed, setFailed] = useState(false);
  const r = useQuery({
    queryKey: ["notification-center", page, q, failed],
    queryFn: () => systemApi.notificationCenter({ page, q, failed: failed ? 1 : undefined }).then((x) => x.data),
    placeholderData: keepPreviousData,
    enabled: isAdminUser(user),
  });
  if (!isAdminUser(user)) return <p className="text-sm text-muted-foreground">Admins only.</p>;
  const d = r.data;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Inbox className="h-7 w-7 text-primary" /> Notification center
          </h1>
          <p className="mt-1 text-muted-foreground">E-mails, in-app notifications and WhatsApp in one place (last 30 days).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/notification-settings">Settings & broadcast</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/whatsapp">WhatsApp contacts</Link>
          </Button>
        </div>
      </div>
      {!d ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Mail className="h-4 w-4" /> E-mails sent</p>
                <p className="text-2xl font-bold tabular-nums">{d.summary.emails_30d.toLocaleString()}</p>
                <p className="text-[11px] text-muted-foreground">{d.summary.emails_failed_30d} could not be sent</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Bell className="h-4 w-4" /> In-app notifications</p>
                <p className="text-2xl font-bold tabular-nums">{d.summary.in_app_30d.toLocaleString()}</p>
                <p className="text-[11px] text-muted-foreground">{d.summary.in_app_unread_30d.toLocaleString()} not read yet</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><MessageCircle className="h-4 w-4" /> WhatsApp</p>
                <p className="text-2xl font-bold tabular-nums">{d.summary.whatsapp_contacts.toLocaleString()}</p>
                <p className="text-[11px] text-muted-foreground">contacts who agreed · sending starts when the WhatsApp API is connected</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
            <Card>
              <CardContent className="p-0">
                <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
                  <p className="mr-auto text-sm font-semibold">E-mails</p>
                  <Input value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} placeholder="Search address or subject" className="h-8 w-56" />
                  <label className="flex items-center gap-1.5 text-xs">
                    <input type="checkbox" checked={failed} onChange={(e) => (setFailed(e.target.checked), setPage(1))} className="accent-[#E84A27]" /> Not sent only
                  </label>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <tbody className="divide-y">
                      {d.emails.data.map((m) => (
                        <tr key={m.id}>
                          <td className="w-6 px-3 py-2">{m.ok ? <CheckCircle2 className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-destructive" />}</td>
                          <td className="px-2 py-2">
                            <p className="font-medium">{m.subject}</p>
                            <p className="text-xs text-muted-foreground">{m.to}</p>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-right text-xs text-muted-foreground">{fmtWhen(m.created_at)}</td>
                        </tr>
                      ))}
                      {!d.emails.data.length ? (
                        <tr>
                          <td className="px-3 py-8 text-center text-muted-foreground">No e-mail yet (recorded from 30 Nov 2026).</td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
            <Card className="h-fit">
              <CardContent className="p-0">
                <p className="border-b px-4 py-2.5 text-sm font-semibold">In-app by kind</p>
                <div className="divide-y text-sm">
                  {d.in_app_by_type.map((t) => (
                    <div key={t.type} className="flex justify-between px-4 py-2">
                      <span className="truncate">{t.type.replace(/_/g, " ")}</span>
                      <span className="tabular-nums text-muted-foreground">{t.count.toLocaleString()}</span>
                    </div>
                  ))}
                  {!d.in_app_by_type.length ? <p className="px-4 py-4 text-muted-foreground">None.</p> : null}
                </div>
              </CardContent>
            </Card>
          </div>
          <PaginationBar page={page} pageSize={d.emails.page_size} total={d.emails.total} onPage={setPage} noun="e-mails" />
        </>
      )}
    </div>
  );
}
