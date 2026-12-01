"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { growthApi } from "@/services/api/growth";
import { getApiErrorMessage } from "@/lib/utils";

/**
 * A25 — Marketing analytics: the Meta Pixel and Google Analytics 4 IDs. The scripts load on the public
 * site only after a visitor accepts cookies; views, add-to-cart, checkout, purchase and sign-up are tracked.
 */
export function MarketingSettingsCard() {
  const q = useQuery({ queryKey: ["admin-marketing"], queryFn: () => growthApi.marketing().then((r) => r.data) });
  const [pixel, setPixel] = useState("");
  const [ga, setGa] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.data) {
      setPixel(q.data.meta_pixel_id);
      setGa(q.data.ga_measurement_id);
    }
  }, [q.data]);
  const save = async () => {
    setBusy(true);
    try {
      await growthApi.saveMarketing({ meta_pixel_id: pixel.trim(), ga_measurement_id: ga.trim() });
      toast.success("Saved — the tracking starts for visitors who accept cookies");
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not save"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <BarChart3 className="h-5 w-5" /> Marketing analytics
        </CardTitle>
        <CardDescription>
          Meta Pixel and Google Analytics load only after a visitor accepts the cookie banner. Tracked: page views, course views, add to cart, checkout, purchase and sign-up.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="mk-pixel">Meta Pixel ID</Label>
          <Input id="mk-pixel" inputMode="numeric" value={pixel} onChange={(e) => setPixel(e.target.value)} placeholder="e.g. 123456789012345" />
          <p className="text-xs text-muted-foreground">Meta Events Manager → Data sources → your Pixel.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mk-ga">Google Analytics 4 ID</Label>
          <Input id="mk-ga" value={ga} onChange={(e) => setGa(e.target.value)} placeholder="G-XXXXXXXXXX" />
          <p className="text-xs text-muted-foreground">Google Analytics → Admin → Data streams → Measurement ID.</p>
        </div>
        <div className="sm:col-span-2">
          <Button onClick={save} disabled={busy || q.isLoading}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
