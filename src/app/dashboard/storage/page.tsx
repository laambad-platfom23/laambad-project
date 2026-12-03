"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Cloud, FileLock2, Film, Info, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { coursesApi } from "@/services/api/courses";
import { getApiErrorMessage } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { financeApi } from "@/services/api/finance";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/page-header";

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
        <PageTitle icon={Cloud}>Storage &amp; secure links</PageTitle>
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
          {data.video_security ? (
            <Card className={data.video_security.not_secured ? "border-amber-300" : "border-success/40"}>
              <CardContent className="space-y-3 p-5">
                <p className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="h-5 w-5 text-brand" /> Video security (students)
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-success-soft p-3">
                    <p className="text-xs text-muted-foreground">Per-viewer link, locked to Laambad (DRM)</p>
                    <p className="text-2xl font-bold text-success">{data.video_security.otp_watermark.toLocaleString()}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {data.video_security.from_video_id.toLocaleString()} migrated · {data.video_security.from_embed.toLocaleString()} pasted embeds
                    </p>
                  </div>
                  <div className={data.video_security.not_secured ? "rounded-xl bg-amber-50 p-3 dark:bg-amber-950/30" : "rounded-xl bg-muted/50 p-3"}>
                    <p className="text-xs text-muted-foreground">Embeds that could not be read</p>
                    <p className="text-2xl font-bold">{data.video_security.not_secured}</p>
                    <p className="text-[11px] text-muted-foreground">These play the pasted link: paste the VdoCipher embed code again.</p>
                  </div>
                  <div className="rounded-xl bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
                    Screen recording cannot be blocked 100% in a web browser (VdoCipher: Windows browsers block most recorders; on Mac only Safari with
                    FairPlay — turn it on in the VdoCipher dashboard → Security). Every view gets its own short-lived link that only plays on Laambad.
                  </div>
                </div>
                {data.video_security.not_secured_lessons.length ? (
                  <ul className="space-y-1 text-sm">
                    {data.video_security.not_secured_lessons.map((l) => (
                      <li key={l.id} className="truncate">
                        <b>{l.title}</b> <span className="text-muted-foreground">· {l.course}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <FillDurations />
              </CardContent>
            </Card>
          ) : null}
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

/** A36: lessons whose VdoCipher video has no duration yet get the video's length (new lessons get it on save). */
function FillDurations() {
  const run = useMutation({
    mutationFn: () => coursesApi.fillVideoDurations().then((r) => r.data),
    onSuccess: (r) =>
      toast.success(
        r.filled || !r.remaining
          ? `${r.filled} lesson durations filled from VdoCipher${r.remaining ? ` · ${r.remaining} left — press again` : " · all done"}`
          : `No duration could be read (${r.failed} videos not found on VdoCipher)`
      ),
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not read the video lengths")),
  });
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
      <p className="flex items-center gap-2 text-sm">
        <Clock className="h-4 w-4 text-brand" /> Lesson durations: fill the empty ones with each VdoCipher video&apos;s real length.
      </p>
      <Button size="sm" variant="outline" disabled={run.isPending} onClick={() => run.mutate()}>
        {run.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
        Fill missing durations
      </Button>
    </div>
  );
}
