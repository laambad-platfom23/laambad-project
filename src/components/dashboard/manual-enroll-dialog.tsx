"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookMarked, BookOpen, Loader2, Search, TicketPercent, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import apiClient from "@/services/api/client";
import { coursesApi } from "@/services/api/courses";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { CreateButton } from "@/components/dashboard/page-header";

type Student = { id: string; name: string; email: string; role: string };
type Kind = "course" | "book";
type Quote = {
  title: string;
  list_price: number;
  current_price: number;
  total: number;
  coupon: { valid: boolean; message: string; code: string | null } | null;
};
const usd = (c: number) => `$${(c / 100).toFixed(2)}`;

/**
 * A19 / A22 — an admin enrolls an existing student in a course or gives a book by hand (paid outside the site,
 * a gift …). The real price (sale / campaign) is read, a coupon can be applied, and the amount is recorded
 * (Orders + the instructor's commission); 0 = free.
 */
export function ManualEnrollButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <CreateButton icon={UserPlus} onClick={() => setOpen(true)}>
        Enroll a student
      </CreateButton>
      {open ? <ManualEnrollDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ManualEnrollDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [kind, setKind] = useState<Kind>("course");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [student, setStudent] = useState<Student | null>(null);
  const [itemId, setItemId] = useState("");
  const [filter, setFilter] = useState("");
  const [amount, setAmount] = useState("");
  const [amountEdited, setAmountEdited] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const { data: found, isFetching } = useQuery({
    queryKey: ["admin-student-search", q],
    queryFn: () => apiClient.get<{ data: Student[] }>("/api/v1/admin/students/search", { params: { q } }).then((r) => r.data.data),
    enabled: q.length >= 2 && !student,
  });
  const { data: courses } = useQuery({
    queryKey: ["manual-enroll-courses"],
    queryFn: () => coursesApi.list(1, 300, false).then((r) => r.data.data.map((c) => ({ id: c.id, title: decodeHtmlEntities(c.title) }))),
    staleTime: 5 * 60_000,
    enabled: kind === "course",
  });
  const { data: books } = useQuery({
    queryKey: ["manual-enroll-books"],
    queryFn: () => apiClient.get<{ data: { id: string; title: string }[] }>("/api/v1/admin/enrollments/books").then((r) => r.data.data),
    staleTime: 5 * 60_000,
    enabled: kind === "book",
  });
  const items = (kind === "course" ? courses : books) ?? [];
  const list = items.filter((c) => !filter.trim() || c.title.toLowerCase().includes(filter.trim().toLowerCase()));
  const quote = useQuery({
    queryKey: ["manual-enroll-quote", kind, itemId, student?.id ?? "", coupon],
    queryFn: () =>
      apiClient
        .get<Quote>("/api/v1/admin/enrollments/quote", { params: { kind, id: itemId, user_id: student?.id, coupon: coupon || undefined } })
        .then((r) => r.data),
    enabled: !!itemId,
  });
  // the amount follows the price (after the coupon) until the admin types another one
  useEffect(() => {
    if (quote.data && !amountEdited) setAmount((quote.data.total / 100).toFixed(2));
  }, [quote.data, amountEdited]);
  useEffect(() => {
    if (quote.data?.coupon && !quote.data.coupon.valid) toast.error(`Coupon: ${quote.data.coupon.message}`);
  }, [quote.data?.coupon]);
  const n = amount === "" ? 0 : Number(amount);
  const couponOk = !!quote.data?.coupon?.valid;
  const save = useMutation({
    mutationFn: () =>
      apiClient.post("/api/v1/admin/enrollments", {
        user_id: student!.id,
        ...(kind === "course" ? { course_id: itemId } : { book_id: itemId }),
        amount: n,
        coupon_code: couponOk ? coupon : undefined,
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(kind === "course" ? `${student!.name} is now enrolled` : `${student!.name} now has the book`);
      qc.invalidateQueries({ queryKey: ["admin-enrollments"] });
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not enroll")),
  });
  const switchKind = (k: Kind) => {
    setKind(k);
    setItemId("");
    setFilter("");
    setCoupon("");
    setCouponInput("");
    setAmountEdited(false);
    setAmount("");
  };
  const Q = quote.data;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#E84A27] to-[#FF8A66] text-white">
              <UserPlus className="h-5 w-5" />
            </span>
            Enroll a student
          </DialogTitle>
          <DialogDescription>Give an existing student a course or a book — paid outside the site, or a gift. The student is told.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["course", "Course", BookOpen],
                ["book", "Book", BookMarked],
              ] as const
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                type="button"
                onClick={() => switchKind(k)}
                className={cn("flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition", kind === k ? "border-[#E84A27] bg-[#E84A27]/10 text-[#E84A27]" : "hover:bg-muted")}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label>Student</Label>
            {student ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{student.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{student.email}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setStudent(null)}>
                  Change
                </Button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, e-mail or username" className="pl-9" autoFocus />
                </div>
                {q.length >= 2 ? (
                  <ul className="max-h-48 overflow-y-auto rounded-lg border">
                    {isFetching && !found ? <li className="px-3 py-2 text-sm text-muted-foreground">Searching…</li> : null}
                    {(found ?? []).map((u) => (
                      <li key={u.id}>
                        <button type="button" onClick={() => setStudent(u)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-muted">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{u.name}</span>
                            <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                          </span>
                          {u.role !== "user" ? <span className="rounded-full bg-muted px-1.5 text-[10px] font-semibold uppercase">{u.role}</span> : null}
                        </button>
                      </li>
                    ))}
                    {found && !found.length ? <li className="px-3 py-2 text-sm text-muted-foreground">No account found.</li> : null}
                  </ul>
                ) : null}
              </>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>{kind === "course" ? "Course" : "Book"}</Label>
            <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={kind === "course" ? "Find a course" : "Find a book"} className="h-9" />
            <div className="max-h-40 overflow-y-auto rounded-lg border p-1">
              {list.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setItemId(c.id);
                    setAmountEdited(false);
                  }}
                  className={cn("block w-full truncate rounded-md px-2 py-1.5 text-left text-sm", itemId === c.id ? "bg-brand-soft font-semibold text-brand" : "hover:bg-muted")}
                >
                  {c.title}
                </button>
              ))}
              {!list.length ? <p className="px-2 py-2 text-sm text-muted-foreground">Nothing found.</p> : null}
            </div>
          </div>

          {itemId ? (
            <div className="space-y-3 rounded-xl border bg-muted/30 p-3">
              {quote.isLoading || !Q ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Reading the price…
                </p>
              ) : (
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Price</span>
                    <span className={cn("tabular-nums", Q.current_price < Q.list_price && "text-muted-foreground line-through")}>{Q.list_price ? usd(Q.list_price) : "Free"}</span>
                  </div>
                  {Q.current_price < Q.list_price ? (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Sale / campaign price</span>
                      <span className="tabular-nums">{usd(Q.current_price)}</span>
                    </div>
                  ) : null}
                  {couponOk ? (
                    <div className="flex justify-between text-success">
                      <span>Coupon {Q.coupon?.code}</span>
                      <span className="tabular-nums">−{usd(Q.current_price - Q.total)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between border-t pt-1 font-semibold">
                    <span>To pay</span>
                    <span className="tabular-nums">{usd(Q.total)}</span>
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <TicketPercent className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="Coupon code (optional)" className="h-9 pl-9" />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9"
                  disabled={!couponInput.trim()}
                  onClick={() => {
                    setCoupon(couponInput.trim());
                    setAmountEdited(false);
                  }}
                >
                  Apply
                </Button>
                {coupon ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-9"
                    onClick={() => {
                      setCoupon("");
                      setCouponInput("");
                      setAmountEdited(false);
                    }}
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Amount paid ($)</Label>
              <Input
                inputMode="decimal"
                value={amount}
                onChange={(e) => {
                  setAmountEdited(true);
                  setAmount(e.target.value.replace(/[^0-9.]/g, "").slice(0, 8));
                }}
                placeholder="0 = free"
              />
              {amountEdited && Q && Math.round(n * 100) !== Q.total ? (
                <button type="button" className="text-[11px] font-medium text-[#E84A27] hover:underline" onClick={() => setAmountEdited(false)}>
                  Use the price ({usd(Q.total)})
                </button>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label>Note / reference</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. EVC 0612… paid by hand" />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {n > 0
              ? `The payment is recorded (it shows in Orders and counts for the ${kind === "course" ? "instructor" : "author"}'s commission).`
              : "Free access — no payment is recorded."}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button className="bg-[#E84A27] text-white hover:bg-[#d63f1e]" onClick={() => save.mutate()} disabled={!student || !itemId || !Number.isFinite(n) || save.isPending}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} {kind === "course" ? "Enroll" : "Give the book"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
