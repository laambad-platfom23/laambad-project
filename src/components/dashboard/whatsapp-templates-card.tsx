"use client";

import { useQuery } from "@tanstack/react-query";
import { FileCheck2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { whatsappApi } from "@/services/api/student-features";
import { cn } from "@/lib/utils";

const TONE: Record<string, string> = {
  approved: "bg-success/15 text-success",
  pending: "bg-warning/15 text-warning",
  received: "bg-warning/15 text-warning",
  rejected: "bg-destructive/15 text-destructive",
};

/** A49: the WhatsApp event templates — found in Twilio by name, with their approval status (admins). */
export function WhatsappTemplatesCard() {
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["wa-templates"],
    queryFn: () => whatsappApi.templates().then((r) => r.data),
    staleTime: 60_000,
  });
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileCheck2 className="h-4 w-4" /> Message templates
          </CardTitle>
          <CardDescription>
            Each event sends its own template once WhatsApp approves it. Until then the general alert template is used (if set), and if WhatsApp fails the message goes by e-mail.
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : !data?.configured ? (
          <p className="text-sm text-muted-foreground">Twilio is not set up yet (TWILIO_* keys).</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Template</th>
                  <th className="py-2 pr-3 font-medium">Variables</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.templates.map((t) => (
                  <tr key={t.key} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-mono text-xs">{t.name}</td>
                    <td className="py-2 pr-3 text-xs text-muted-foreground">
                      {t.variables.map((v, i) => `{{${i + 1}}} ${v}`).join(" · ")}
                    </td>
                    <td className="py-2">
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", TONE[t.status] ?? "bg-muted text-muted-foreground")}>{t.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
