"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, GraduationCap, Loader2, Lock, ShoppingBag, Tag, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CheckoutHeader,
  CheckoutSkeleton,
  formatMinor,
  isValidSomaliMobile,
  ManualOrderDialog,
  PaymentMethodSection,
  useCheckoutUser,
  usePaymentForm,
  WaafiDialog,
  type ManualOrder,
  type WaafiDialogState,
} from "@/components/checkout/checkout-parts";
import { cartApi, type CartItemRef, type CartWaafiResult } from "@/services/api/cart";
import { useCartStore } from "@/store/cart-store";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { track } from "@/lib/analytics";

const PRIMARY = "bg-brand-navy font-bold text-white hover:bg-brand-navy-soft dark:bg-brand dark:hover:bg-brand-hover";

/**
 * A39 — checkout of the whole cart: every course and book with its own price (sale / campaign / coupon), one total,
 * paid once — WaafiPay (one PIN), a manual EVC / bank transfer, or the balance (courses).
 */
export function CartCheckout() {
  const router = useRouter();
  const qc = useQueryClient();
  const { authed, restoring } = useCheckoutUser();
  const cartItems = useCartStore((s) => s.items);
  const removeItem = useCartStore((s) => s.removeItem);
  const items: CartItemRef[] = useMemo(() => cartItems.map((l) => ({ kind: l.kind, id: l.id })), [cartItems]);
  const pay = usePaymentForm();
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<string | undefined>(undefined);
  const [waafiDialog, setWaafiDialog] = useState<WaafiDialogState<CartWaafiResult>>(null);
  const [manualDone, setManualDone] = useState<ManualOrder | null>(null);

  const q = useQuery({
    queryKey: ["cart-quote", items, coupon],
    queryFn: () => cartApi.quote(items, coupon).then((r) => r.data),
    enabled: authed && items.length > 0,
    retry: false,
    // C5: a quote with a coupon counts toward the coupon-try limit: only ask again when the cart or the code changes
    refetchOnWindowFocus: false,
  });
  // C5: too many coupon tries → drop the code and show the cart at its normal prices
  useEffect(() => {
    if (coupon && isAxiosError(q.error) && q.error.response?.status === 429) {
      toast.error("Too many coupon tries. Please try again later.");
      setCoupon(undefined);
    }
  }, [coupon, q.error]);
  const d = q.data;
  const buying = (d?.lines ?? []).filter((l) => !l.skipped);
  const buyRefs: CartItemRef[] = buying.map((l) => ({ kind: l.kind, id: l.id }));
  const cur = d?.currency ?? "USD";
  const totalLabel = formatMinor(d?.total ?? 0, cur);

  // after paying: the bought items leave the cart (and Meta Pixel / GA hear of the purchase, after cookie consent)
  const done = async (paid = true) => {
    if (paid) track("Purchase", { value: (d?.total ?? 0) / 100, currency: cur, content_ids: buying.map((l) => l.id), content_name: buying.map((l) => l.title).join(", ").slice(0, 200), content_type: "product" });
    for (const l of buying) removeItem(l.kind, l.id);
    await qc.invalidateQueries({ queryKey: ["my-orders"] });
    await qc.invalidateQueries({ queryKey: ["dashboard-overview"] });
    await qc.invalidateQueries({ queryKey: ["books"] });
  };

  const waafi = useMutation({
    mutationFn: (phone: string) => cartApi.payWaafi(buyRefs, phone, coupon).then((r) => r.data),
    onSuccess: async (r) => {
      if (r.outcome === "approved") await done();
      setWaafiDialog({ phase: "done", result: r });
    },
    onError: (e) => setWaafiDialog({ phase: "error", message: getApiErrorMessage(e, "Could not start the payment. Please try again.") }),
  });
  const manual = useMutation({
    mutationFn: () => cartApi.payManual(buyRefs, { sender_phone: pay.senderPhone.trim() || undefined, reference: pay.payRef.trim() || undefined, coupon_code: coupon }).then((r) => r.data),
    onSuccess: async (r) => {
      await done(r.total <= 0);
      if (r.total <= 0) {
        toast.success("Everything in your cart is now yours!");
        router.push("/dashboard/my-learning");
        return;
      }
      setManualDone({
        kind: "cart",
        title: buying.map((l) => l.title).join(", ").slice(0, 300),
        amount: formatMinor(r.total, r.currency),
        senderPhone: pay.senderPhone.trim(),
        reference: [pay.payRef.trim(), r.reference].filter(Boolean).join(" "),
        paymentId: r.reference,
      });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not submit the payment request")),
  });
  const wallet = useMutation({
    mutationFn: () => cartApi.payWallet(buyRefs, coupon).then((r) => r.data),
    onSuccess: async () => {
      await done();
      await qc.invalidateQueries({ queryKey: ["my-wallet"] });
      toast.success("Paid with your balance. Your courses are open!");
      router.push("/dashboard/my-learning");
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not pay with your balance")),
  });

  if (restoring) {
    return (
      <>
        <CheckoutHeader cancelHref="/cart" />
        <CheckoutSkeleton />
      </>
    );
  }
  if (!items.length) {
    return (
      <>
        <CheckoutHeader cancelHref="/courses" />
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <ShoppingBag className="mx-auto h-12 w-12 text-muted-foreground" aria-hidden />
          <p className="mt-3 font-semibold">Your cart is empty.</p>
          <Button asChild className={cn("mt-6", PRIMARY)}>
            <Link href="/courses">Browse courses</Link>
          </Button>
        </div>
      </>
    );
  }
  if (!authed) {
    const next = encodeURIComponent("/checkout?cart=1");
    return (
      <>
        <CheckoutHeader cancelHref="/cart" />
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <Lock className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
          <p className="mt-3 font-semibold">Sign in to pay for your cart</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild className={PRIMARY}>
              <Link href={`/login?next=${next}`}>Sign in</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/register?next=${next}`}>Create account</Link>
            </Button>
          </div>
        </div>
      </>
    );
  }
  if (q.isLoading || !d) {
    return (
      <>
        <CheckoutHeader cancelHref="/cart" />
        {q.isError ? <p className="py-16 text-center text-sm text-destructive">{getApiErrorMessage(q.error, "Could not load your cart")}</p> : <CheckoutSkeleton />}
      </>
    );
  }

  const busy = waafi.isPending || manual.isPending || wallet.isPending;
  const submit = () => {
    if (!buying.length) return;
    if (d.total <= 0) {
      manual.mutate();
      return;
    }
    if (pay.method === "wafi") {
      pay.setWafiPhoneTouched(true);
      if (!isValidSomaliMobile(pay.wafiPhone)) {
        toast.error("Enter your 9-digit mobile wallet number, e.g. 61 234 5678.");
        return;
      }
      setWaafiDialog({ phase: "waiting", phone: pay.wafiPhone.trim(), amount: totalLabel });
      waafi.mutate(pay.wafiPhone.trim());
      return;
    }
    if (pay.senderPhone.trim() && !isValidSomaliMobile(pay.senderPhone)) {
      toast.error("Enter the 9-digit number you paid from, e.g. 61 234 5678.");
      return;
    }
    if (!pay.senderPhone.trim() && !pay.payRef.trim()) {
      toast.error("Enter the number you paid from, or the transaction / bank reference.");
      return;
    }
    manual.mutate();
  };

  return (
    <>
      <CheckoutHeader cancelHref="/cart" />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[1fr_400px] lg:gap-8">
        <div className="space-y-5">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-brand-navy dark:text-white">Checkout</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {buying.length} {buying.length === 1 ? "item" : "items"} in one payment.
            </p>
          </div>
          {d.total > 0 ? <PaymentMethodSection form={pay} amountLabel={totalLabel} itemNoun="items" /> : null}
          {d.balance_can_pay && d.total > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
              <p className="flex items-center gap-2 text-sm">
                <Wallet className="h-4 w-4 text-brand-orange" /> Your balance: <span className="font-semibold">{formatMinor(d.balance, cur)}</span>
              </p>
              <Button variant="outline" disabled={busy} onClick={() => window.confirm(`Pay ${totalLabel} from your balance?`) && wallet.mutate()}>
                {wallet.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />} Pay with balance
              </Button>
            </div>
          ) : null}
        </div>

        <aside className="h-fit rounded-2xl border bg-card p-5 shadow-sm lg:sticky lg:top-6">
          <h2 className="font-semibold">Order summary</h2>
          <ul className="mt-3 divide-y">
            {d.lines.map((l) => (
              <li key={`${l.kind}:${l.id}`} className={cn("flex items-start gap-3 py-2.5", l.skipped && "opacity-60")}>
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                  {l.kind === "book" ? <BookOpen className="h-4 w-4" /> : <GraduationCap className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium">{l.title}</p>
                  {l.skipped ? (
                    <p className="text-xs text-muted-foreground">Left out: {l.skipped}</p>
                  ) : l.coupon_applied ? (
                    <p className="text-xs font-medium text-success">Coupon applied</p>
                  ) : null}
                </div>
                {!l.skipped ? (
                  <div className="shrink-0 text-right text-sm tabular-nums">
                    <p className="font-semibold">{l.amount <= 0 ? "Free" : formatMinor(l.amount, l.currency)}</p>
                    {l.list > l.amount ? <p className="text-xs text-muted-foreground line-through">{formatMinor(l.list, l.currency)}</p> : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setCoupon(couponInput.trim() || undefined);
            }}
          >
            <div className="relative flex-1">
              <Tag className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Coupon code" className="pl-8" />
            </div>
            <Button type="submit" variant="outline" disabled={q.isFetching}>
              Apply
            </Button>
          </form>
          {d.coupon ? (
            <p className={cn("mt-1.5 text-xs", d.coupon.applied ? "text-success" : "text-destructive")}>
              {d.coupon.applied ? `${d.coupon.code}: applied to ${d.coupon.items} ${d.coupon.items === 1 ? "item" : "items"}` : `${d.coupon.code} does not work for these items`}
            </p>
          ) : null}
          <dl className="mt-4 space-y-1.5 border-t pt-3 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <dt>Subtotal</dt>
              <dd>{formatMinor(d.list_total, cur)}</dd>
            </div>
            {d.saved > 0 ? (
              <div className="flex justify-between font-medium text-brand-navy dark:text-brand-orange-light">
                <dt>Coupon</dt>
                <dd>−{formatMinor(d.saved, cur)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t pt-2 text-base font-bold">
              <dt>Total</dt>
              <dd>{totalLabel}</dd>
            </div>
          </dl>
          {d.mixed_currency ? <p className="mt-2 text-xs text-destructive">These items have different currencies — please pay them one by one from the cart.</p> : null}
          <Button className={cn("mt-4 h-12 w-full text-base", PRIMARY)} disabled={busy || !buying.length || d.mixed_currency} onClick={submit}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {d.total <= 0 ? "Get everything" : pay.method === "wafi" ? `Pay ${totalLabel}` : "Submit payment request"}
          </Button>
        </aside>
      </div>
      <WaafiDialog
        state={waafiDialog}
        onClose={() => setWaafiDialog(null)}
        successLabel="Go to my learning"
        onSuccess={() => router.push("/dashboard/my-learning")}
      />
      <ManualOrderDialog order={manualDone} onClose={() => (setManualDone(null), router.push("/dashboard/payments"))} closeLabel="See my orders" />
    </>
  );
}
