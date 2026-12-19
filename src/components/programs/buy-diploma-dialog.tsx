"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { bundleApi, money, type Bundle } from "@/services/api/course-features";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";
import { MANUAL_PAYMENT_TEXT, WAAFI_WALLETS } from "@/lib/payment-info";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { track } from "@/lib/analytics";

/** Buy a diploma (all its courses at once): WaafiPay (EVC Plus · Zaad · Sahal) or a manual transfer; free ones open at once. */
export function BuyDiplomaDialog({ bundle, onClose, onDone }: { bundle: Bundle; onClose: () => void; onDone?: () => void }) {
  const qc = useQueryClient();
  const [method, setMethod] = useState<"waafi" | "manual">("waafi");
  const [phone, setPhone] = useState("");
  const [reference, setReference] = useState("");
  const [manualDone, setManualDone] = useState(false);
  const price = bundle.effective_price === 0 ? "Free" : money(bundle.effective_price, bundle.currency);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["bundles"] });
    qc.invalidateQueries({ queryKey: ["public-diplomas"] });
    qc.invalidateQueries({ queryKey: ["public-diploma"] });
    qc.invalidateQueries({ queryKey: ["dashboard-overview"] });
  };
  const pay = useMutation({
    mutationFn: async () => {
      if (bundle.effective_price === 0) {
        await bundleApi.enrollFree(bundle.id);
        return { outcome: "approved" as const, message: "" };
      }
      if (method === "waafi") return (await bundleApi.payWaafi(bundle.id, phone)).data;
      await bundleApi.payManual(bundle.id, phone, reference || undefined);
      return { outcome: "manual" as const, message: "" };
    },
    onSuccess: (r) => {
      refresh();
      if (r.outcome === "approved") {
        if (bundle.effective_price > 0) {
          track("Purchase", { value: bundle.effective_price / 100, currency: bundle.currency, content_ids: [bundle.id], content_name: bundle.title, content_type: "product" });
        }
        toast.success("All courses are open — good luck!");
        onDone?.();
        onClose();
      } else if (r.outcome === "declined") toast.error(r.message || "The payment was declined.");
      else if (r.outcome === "manual") setManualDone(true);
      else {
        toast.message(r.message);
        onClose();
      }
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Payment failed")),
  });
  const wa = `https://wa.me/${LAAMBAD_CONTACT.whatsappUrl.replace(/\D/g, "")}?text=${encodeURIComponent(
    [`Asc, waxaan iibsaday diploma Laambad (Manual payment).`, `Diploma: ${bundle.title}`, `Lacagta: ${price}`, phone ? `Lambarka: ${phone}` : "", reference ? `Transaction ID: ${reference}` : ""]
      .filter(Boolean)
      .join("\n")
  )}`;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{bundle.title}</DialogTitle>
          <DialogDescription>
            {bundle.course_count} courses · {price}
          </DialogDescription>
        </DialogHeader>
        {manualDone ? (
          <div className="space-y-3 text-center">
            <p className="text-sm">Request submitted. We open the courses after checking your transfer.</p>
            <Button asChild className="w-full">
              <a href={wa} target="_blank" rel="noopener noreferrer">
                Send confirmation on WhatsApp
              </a>
            </Button>
          </div>
        ) : bundle.effective_price === 0 ? (
          <Button onClick={() => pay.mutate()} disabled={pay.isPending}>
            {pay.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Enroll in all courses
          </Button>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!pay.isPending) pay.mutate();
            }}
          >
            <div className="grid grid-cols-2 gap-2">
              {(["waafi", "manual"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={cn("rounded-lg border px-3 py-2 text-left text-sm", method === m ? "border-brand bg-brand-soft font-semibold" : "hover:bg-muted/60")}
                >
                  {m === "waafi" ? "WaafiPay" : "Manual payment"}
                  <span className="block text-[11px] font-normal text-muted-foreground">{m === "waafi" ? WAAFI_WALLETS : "Send, then submit"}</span>
                </button>
              ))}
            </div>
            {method === "manual" ? (
              <p className="text-sm text-muted-foreground">
                Send <strong className="text-foreground">{price}</strong> to <strong className="text-foreground">{MANUAL_PAYMENT_TEXT}</strong>, then submit.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">You will get a prompt on your phone — confirm it with your PIN.</p>
            )}
            <div className="space-y-1.5">
              <Label>{method === "waafi" ? "Mobile number to pay with" : "Number you paid from"}</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="61 234 5678" inputMode="tel" />
            </div>
            {method === "manual" ? (
              <div className="space-y-1.5">
                <Label>Transaction ID (optional)</Label>
                <Input value={reference} onChange={(e) => setReference(e.target.value)} />
              </div>
            ) : null}
            <Button type="submit" className="w-full" disabled={!phone.trim() || pay.isPending}>
              {pay.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {pay.isPending && method === "waafi" ? "Waiting for your PIN…" : method === "waafi" ? `Pay ${price}` : "Submit request"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
