"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import apiClient from "@/services/api/client";
import { coursesApi } from "@/services/api/courses";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { cn, getApiErrorMessage } from "@/lib/utils";

type Student = { id: string; name: string; email: string; role: string };

/**
 * A19 — an admin enrolls an existing student in a course by hand (paid outside the site, a gift …).
 * With an amount, the sale is recorded (Orders + the instructor's commission); without, it is free.
 */
export function ManualEnrollButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4" /> Enroll a student
      </Button>
      {open ? <ManualEnrollDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ManualEnrollDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [student, setStudent] = useState<Student | null>(null);
  const [courseId, setCourseId] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [amount, setAmount] = useState("");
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
    queryFn: () => coursesApi.list(1, 300, false).then((r) => r.data.data),
    staleTime: 5 * 60_000,
  });
  const list = (courses ?? []).filter((c) => !courseFilter.trim() || c.title.toLowerCase().includes(courseFilter.trim().toLowerCase()));
  const n = amount === "" ? 0 : Number(amount);
  const save = useMutation({
    mutationFn: () => apiClient.post("/api/v1/admin/enrollments", { user_id: student!.id, course_id: courseId, amount: n, note: note.trim() || undefined }),
    onSuccess: () => {
      toast.success(`${student!.name} is now enrolled`);
      qc.invalidateQueries({ queryKey: ["admin-enrollments"] });
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not enroll")),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>Enroll a student</DialogTitle>
          <DialogDescription>Give an existing student a course without an order — e.g. paid outside the site, or a gift. The student is told.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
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
            <Label>Course</Label>
            <Input value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} placeholder="Find a course" className="h-9" />
            <div className="max-h-44 overflow-y-auto rounded-lg border p-1">
              {list.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCourseId(c.id)}
                  className={cn("block w-full truncate rounded-md px-2 py-1.5 text-left text-sm", courseId === c.id ? "bg-brand-soft font-semibold text-brand" : "hover:bg-muted")}
                >
                  {decodeHtmlEntities(c.title)}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Amount paid ($)</Label>
              <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, "").slice(0, 8))} placeholder="0 = free" />
            </div>
            <div className="space-y-1.5">
              <Label>Note / reference</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. EVC 0612… paid by hand" />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {n > 0 ? "The payment is recorded (it shows in Orders and counts for the instructor's commission)." : "Free access — no payment is recorded."}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} disabled={!student || !courseId || !Number.isFinite(n) || save.isPending}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Enroll
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
