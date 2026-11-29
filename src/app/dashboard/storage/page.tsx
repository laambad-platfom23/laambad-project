"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Cloud, FileLock2, Film, Info, ShieldCheck, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { financeApi } from "@/services/api/finance";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn } from "@/lib/utils";

const PROVIDER: Record<string, string> = {
  vdocipher: "VdoCipher (DRM)",
  none: "No video",
  embedded: "Embedded player",
  html5: "Video file link",
  external: "External link",
  youtube: "YouTube",
  vimeo: "Vimeo",
};

function Ok({ on, yes, no }: { on: boolean; yes: string; no: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm font-semibold", on ? "text-success" : "text-destructive")}>
      {on ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} {on ? yes : no}
    </span>
  );
}

/** A18: AWS / storage — where videos and files live and how access is controlled (read-only, no secrets). */
export default function StoragePage() {
  const user = useAuthStore((s) => s.user);
  const admin = isAdminUser(user);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-storage"],
    queryFn: () => financeApi.storage().then((r) => r.data),
    enabled: admin,
  });
  if (user && !admin) return <p className="py-16 text-center text-muted-foreground">Admins only.</p>;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Cloud className="h-7 w-7 text-primary" /> Storage &amp; secure links
        </h1>
        <p className="mt-1 text-muted-foreground">How course videos and files are protected.</p>
      </div>
      {isLoading || !data ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="border-none shadow-sm">
              <CardContent className="space-y-2 p-5">
                <p className="flex items-center gap-2 font-semibold">
                  <FileLock2 className="h-5 w-5 text-brand" /> AWS S3 (old-site files)
                </p>
                <Ok on={data.s3.configured} yes="Signed links on" no="Keys missing — public links" />
                <ul className="space-y-1 text-sm text-muted-foreground">
                  <li>
                    Bucket <b className="text-foreground">{data.s3.bucket}</b> · {data.s3.region}
                  </li>
                  <li>
                    <b className="text-foreground">{data.s3.files.toLocaleString()}</b> files
                  </li>
                  <li>
                    A link expires after <b className="text-foreground">{Math.round(data.s3.link_seconds / 60)} minutes</b>
                  </li>
                  <li>Who can open: {data.s3.access}</li>
                </ul>
              </CardContent>
            </Card>
            <Card className="border-none shadow-sm">
              <CardContent className="space-y-2 p-5">
                <p className="flex items-center gap-2 font-semibold">
                  <Film className="h-5 w-5 text-brand" /> Lesson videos
                </p>
                <Ok on={data.vdocipher.configured} yes="VdoCipher connected" no="VdoCipher not connected" />
                <ul className="space-y-1 text-sm">
                  {data.videos.map((v) => (
                    <li key={v.provider} className="flex justify-between gap-2">
                      <span className="text-muted-foreground">{PROVIDER[v.provider] ?? v.provider}</span>
                      <b className="tabular-nums">{v.n.toLocaleString()}</b>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <Card className="border-none shadow-sm">
              <CardContent className="space-y-2 p-5">
                <p className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="h-5 w-5 text-brand" /> Files added in the Course Builder
                </p>
                <ul className="space-y-1 text-sm">
                  <li className="flex justify-between">
                    <span className="text-muted-foreground">Files</span>
                    <b>{(data.builder_files.file ?? 0).toLocaleString()}</b>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-muted-foreground">Links</span>
                    <b>{(data.builder_files.link ?? 0).toLocaleString()}</b>
                  </li>
                </ul>
                <p className="text-xs text-muted-foreground">Stored on Vercel Blob; the address is given only to members of the course.</p>
              </CardContent>
            </Card>
          </div>
          <Card className="border-none bg-muted/40 shadow-none">
            <CardContent className="space-y-1.5 p-4 text-sm">
              {data.notes.map((n) => (
                <p key={n} className="flex items-start gap-2">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /> {n}
                </p>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
