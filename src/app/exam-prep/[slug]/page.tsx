"use client";

import { InstructorName } from "@/components/courses/instructor-name";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookMarked, CheckCircle2, Clock, Layers, Loader2, ListChecks, Lock, Play, Target, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ExamCover } from "@/components/exam-prep/exam-cover";
import { examPrepApi, examPrice, QUESTION_TYPE_LABEL, type QuestionType } from "@/services/api/exam-prep";
import { money, walletApi } from "@/services/api/wallet";
import { useAuthStore } from "@/store/auth-store";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { track } from "@/lib/analytics";

const isMobile = (v: string) => /^(?:\+?252)?0?6\d{8}$/.test(v.replace(/[\s-]/g, ""));

/** A20: one exam prep — what is in it, buy it (WaafiPay / balance), start it, past results. */
export default function ExamPrepPage() {
  const { slug } = useParams<{ slug: string }>();
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["exam-prep", slug, user?.id ?? "guest"],
    queryFn: () => examPrepApi.get(slug).then((r) => r.data),
  });
  const wallet = useQuery({ queryKey: ["my-wallet"], queryFn: () => walletApi.mine().then((r) => r.data), enabled: !!user, staleTime: 30_000 });
  const [phone, setPhone] = useState("");
  const e = q.data;
  const buy = useMutation({
    mutationFn: (method: "wallet" | "waafi") => examPrepApi.buy(e!.id, { method, phone: method === "waafi" ? phone.trim() : undefined }).then((r) => r.data),
    onSuccess: (r) => {
      if (r.outcome === "approved") {
        toast.success(r.message);
        track("Purchase", { value: e!.effective_price / 100, currency: "USD", content_ids: [e!.id], content_name: e!.title, content_type: "product" });
      } else if (r.outcome === "declined") toast.error(r.message);
      else toast.message(r.message);
      qc.invalidateQueries({ queryKey: ["exam-prep", slug] });
      qc.invalidateQueries({ queryKey: ["my-wallet"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, "The payment could not be made")),
  });
  // A22: a free exam prep is enrolled first (it then shows in My exam prep), then started
  const enroll = useMutation({
    mutationFn: () => examPrepApi.enroll(e!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-prep", slug] });
      qc.invalidateQueries({ queryKey: ["my-exam-preps"] });
      router.push(`/exam-prep/${encodeURIComponent(e!.slug)}/take`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, "Could not enroll")),
  });

  if (q.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (!e) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center text-muted-foreground">
        This exam prep was not found. <Link href="/exam-prep" className="text-brand underline">See all exam preps</Link>
      </div>
    );
  }
  const types = Object.entries(e.question_types) as [QuestionType, number][];
  const best = e.attempts.reduce((m, a) => Math.max(m, a.percent), 0);
  const nextHref = `/exam-prep/${encodeURIComponent(e.slug)}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
      <Link href="/exam-prep" className="text-sm text-muted-foreground hover:text-foreground">
        ← All exam preps
      </Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-brand-navy dark:text-white">{e.title}</h1>
            {e.instructor_name ? (
              <p className="mt-1 text-sm text-muted-foreground">
                by <InstructorName id={e.instructor_id} name={e.instructor_name} className="font-medium text-foreground" />
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            {/* A46: a whole-exam practice can draw part of the questions */}
            <Fact
              icon={ListChecks}
              text={
                e.questions_per_attempt && e.questions_per_attempt < e.question_count
                  ? `${e.questions_per_attempt} questions per practice (from ${e.question_count})`
                  : `${e.question_count} questions`
              }
            />
            {e.sections.length ? <Fact icon={Layers} text={`${e.sections.length} units — practise one at a time`} /> : null}
            <Fact icon={Clock} text={e.time_limit_minutes ? `${e.time_limit_minutes} minutes` : "No time limit"} />
            <Fact icon={Target} text={`Pass mark ${e.pass_percent}%`} />
          </div>
          {types.length ? (
            <div className="flex flex-wrap gap-1.5">
              {types.map(([t, n]) => (
                <span key={t} className="rounded-full border px-2.5 py-1 text-xs">
                  {QUESTION_TYPE_LABEL[t]} · {n}
                </span>
              ))}
            </div>
          ) : null}
          {e.description ? <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{e.description}</p> : null}

          {/* A46: "What you'll practise" */}
          {e.highlights?.length ? (
            <section className="rounded-xl border bg-card p-4">
              <h2 className="text-lg font-semibold">What you&apos;ll practise</h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {e.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {h}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {e.book ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/30 p-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-navy text-white">
                <BookMarked className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">Reference book</p>
                <p className="truncate font-semibold">{e.book.title}</p>
              </div>
              {e.has_access && user ? (
                <Button asChild size="sm" variant="outline">
                  <Link href={`/books/${encodeURIComponent(e.book.slug)}/read`}>Read</Link>
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">included</span>
              )}
            </div>
          ) : null}

          {e.sections.length ? (
            <section className="space-y-2">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Layers className="h-5 w-5 text-brand-orange" /> What&apos;s inside
              </h2>
              <ol className="divide-y rounded-xl border">
                {e.sections.map((x, k) => (
                  <li key={x.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-orange/10 text-xs font-bold text-brand-orange">{k + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{x.title}</span>
                    {x.page_from ? <span className="shrink-0 text-xs text-muted-foreground">pages {x.page_from}–{x.page_to ?? x.page_from}</span> : null}
                    <span className="shrink-0 text-xs text-muted-foreground">{x.questions ?? 0} {(x.questions ?? 0) === 1 ? "question" : "questions"}</span>
                    {/* A46: practise this unit only */}
                    {e.has_access && user && (x.questions ?? 0) > 0 ? (
                      <Button size="sm" variant="outline" className="h-8" onClick={() => router.push(`${nextHref}/take?unit=${x.id}`)}>
                        <Play className="mr-1 h-3.5 w-3.5" /> Practise unit
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {e.attempts.length ? (
            <section className="space-y-2">
              <h2 className="text-lg font-semibold">Your results {best ? <span className="text-sm font-normal text-muted-foreground">· best {best}%</span> : null}</h2>
              <div className="divide-y rounded-xl border">
                {e.attempts.map((a) => (
                  <Link key={a.id} href={`/exam-prep/result/${a.id}`} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-muted/50">
                    {a.passed ? <CheckCircle2 className="h-5 w-5 text-success" /> : <XCircle className="h-5 w-5 text-destructive" />}
                    <span className="flex-1">
                      {a.submitted_at ? new Date(a.submitted_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : ""}
                      <span className="ml-2 text-xs text-muted-foreground">{a.unit ? `Unit: ${a.unit}` : "Whole exam"}</span>
                    </span>
                    <span className="font-semibold tabular-nums">
                      {a.percent}% <span className="font-normal text-muted-foreground">({a.score}/{a.max_score})</span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="h-fit overflow-hidden rounded-2xl border bg-card shadow-sm lg:sticky lg:top-24">
          <ExamCover url={e.cover_url} title={e.title} className="h-44 w-full object-cover" />
          <div className="space-y-4 p-5">
            {e.has_access ? (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold text-success">
                  <CheckCircle2 className="h-4 w-4" /> {e.effective_price === 0 ? "Free exam prep" : "You have this exam prep"}
                </p>
                {user && e.effective_price === 0 && !e.enrolled && !e.attempts.length ? (
                  <Button className="h-11 w-full bg-brand text-base font-bold text-white hover:bg-brand-hover" disabled={enroll.isPending} onClick={() => enroll.mutate()}>
                    {enroll.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />} Enroll for free and start
                  </Button>
                ) : user ? (
                  <Button className="h-11 w-full bg-brand text-base font-bold text-white hover:bg-brand-hover" onClick={() => router.push(`${nextHref}/take`)}>
                    <Play className="mr-2 h-4 w-4" /> {e.sections.length ? "Practise the whole exam" : e.attempts.length ? "Try again" : "Start the exam"}
                  </Button>
                ) : (
                  <Button asChild className="h-11 w-full bg-brand font-bold text-white hover:bg-brand-hover">
                    <Link href={`/login?next=${encodeURIComponent(nextHref)}`}>Sign in to start</Link>
                  </Button>
                )}
              </>
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-brand-navy dark:text-white">{examPrice(e.effective_price)}</span>
                  {e.sale_price != null && e.effective_price < e.price ? <span className="text-muted-foreground line-through">{examPrice(e.price)}</span> : null}
                </div>
                {!user ? (
                  <Button asChild className="h-11 w-full bg-brand font-bold text-white hover:bg-brand-hover">
                    <Link href={`/login?next=${encodeURIComponent(nextHref)}`}>
                      <Lock className="mr-2 h-4 w-4" /> Sign in to buy
                    </Link>
                  </Button>
                ) : (
                  <>
                    {e.payment_pending ? (
                      <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                        {e.payment_being_checked
                          ? "We are checking your payment with WaafiPay. The exam opens as soon as it is confirmed; there is no need to pay again."
                          : "A payment is waiting to be confirmed. The exam opens as soon as it is."}
                      </p>
                    ) : null}
                    {wallet.data && wallet.data.balance >= e.effective_price ? (
                      <Button
                        variant="outline"
                        className="h-11 w-full border-2 border-brand/50 font-bold text-brand"
                        disabled={buy.isPending}
                        onClick={() => buy.mutate("wallet")}
                      >
                        {buy.isPending && buy.variables === "wallet" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wallet className="mr-2 h-4 w-4" />}
                        Pay with my balance ({money(wallet.data.balance)})
                      </Button>
                    ) : null}
                    <div className="space-y-1.5">
                      <Label htmlFor="ep-phone">EVC Plus / Zaad / Sahal number</Label>
                      <Input id="ep-phone" inputMode="tel" value={phone} onChange={(ev) => setPhone(ev.target.value)} placeholder="61 234 5678" />
                    </div>
                    <Button
                      className="h-11 w-full bg-brand-navy font-bold text-white hover:bg-brand-navy-soft dark:bg-brand"
                      disabled={buy.isPending || !isMobile(phone)}
                      onClick={() => buy.mutate("waafi")}
                    >
                      {buy.isPending && buy.variables === "waafi" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      {buy.isPending && buy.variables === "waafi" ? "Confirm with your PIN on the phone…" : `Pay ${examPrice(e.effective_price)}`}
                    </Button>
                    <p className="text-[11px] text-muted-foreground">You get a prompt on your phone; enter your PIN to pay.</p>
                  </>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Fact({ icon: Icon, text }: { icon: React.ComponentType<{ className?: string }>; text: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-lg bg-muted px-3 py-1.5")}>
      <Icon className="h-4 w-4 text-brand" /> {text}
    </span>
  );
}
