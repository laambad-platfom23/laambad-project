"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CornerDownRight, Loader2, MessageCircle, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { growthApi, type LessonComment } from "@/services/api/growth";
import { cn, getApiErrorMessage, getInitials } from "@/lib/utils";

const when = (iso: string) => {
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

/** A25: students discuss this lesson (Q&A goes to the instructor; comments are for everyone). */
export function LessonCommentsPanel({ lessonId }: { lessonId: string }) {
  const qc = useQueryClient();
  const key = ["lesson-comments", lessonId];
  const q = useQuery({ queryKey: key, queryFn: () => growthApi.comments(lessonId).then((r) => r.data) });
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const send = useMutation({
    mutationFn: (v: { body: string; parent?: string }) => growthApi.comment(lessonId, v.body, v.parent),
    onSuccess: (_r, v) => {
      if (v.parent) {
        setReply("");
        setReplyTo(null);
      } else setDraft("");
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not post the comment")),
  });
  const del = useMutation({
    mutationFn: (id: string) => growthApi.deleteComment(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: key }),
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not remove the comment")),
  });

  const Item = ({ c, child }: { c: LessonComment; child?: boolean }) => (
    <div className={cn("flex gap-3", child && "mt-3")}>
      <Avatar className={cn("shrink-0", child ? "h-8 w-8" : "h-10 w-10")}>
        {c.author_avatar_url ? <AvatarImage src={c.author_avatar_url} alt={c.author_name} className="object-cover" /> : null}
        <AvatarFallback className="bg-brand-navy/10 text-xs font-semibold text-brand-navy">{getInitials(c.author_name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className={cn("rounded-2xl px-3.5 py-2.5", c.is_instructor ? "bg-brand-orange/[0.07] ring-1 ring-brand-orange/20" : "bg-muted/60")}>
          <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold">
            {c.author_name}
            {c.is_instructor ? <span className="rounded-full bg-brand-orange px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Instructor</span> : null}
            <span className="text-xs font-normal text-muted-foreground">{when(c.created_at)}</span>
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">{c.body}</p>
        </div>
        <div className="mt-1 flex gap-3 pl-2 text-xs font-semibold text-muted-foreground">
          {!child ? (
            <button type="button" className="hover:text-brand-orange" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>
              Reply
            </button>
          ) : null}
          {c.can_delete ? (
            <button
              type="button"
              className="inline-flex items-center gap-1 hover:text-destructive"
              onClick={() => {
                if (window.confirm("Remove this comment?")) del.mutate(c.id);
              }}
            >
              <Trash2 className="h-3 w-3" /> Remove
            </button>
          ) : null}
        </div>
        {!child && c.replies?.length ? (
          <div className="border-l-2 border-border pl-3">
            {c.replies.map((r) => (
              <Item key={r.id} c={r} child />
            ))}
          </div>
        ) : null}
        {!child && replyTo === c.id ? (
          <form
            className="mt-2 flex items-start gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (reply.trim()) send.mutate({ body: reply.trim(), parent: c.id });
            }}
          >
            <CornerDownRight className="mt-2.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <Textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={2} maxLength={3000} placeholder={`Reply to ${c.author_name}…`} className="min-h-0" autoFocus />
            <Button type="submit" size="sm" disabled={!reply.trim() || send.isPending}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold">
          <MessageCircle className="h-5 w-5 text-brand-orange" /> Lesson discussion
        </h3>
        <p className="text-sm text-muted-foreground">Talk about this lesson with the other students. A question for the instructor? Use the Q&amp;A tab.</p>
      </div>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) send.mutate({ body: draft.trim() });
        }}
      >
        <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={3000} placeholder="Share a thought, a tip or what you learned…" />
        <div className="flex justify-end">
          <Button type="submit" disabled={!draft.trim() || send.isPending} className="bg-brand-orange hover:bg-[#d63f1e]">
            {send.isPending && !replyTo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Post comment
          </Button>
        </div>
      </form>
      {q.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading comments…</p>
      ) : q.isError ? (
        <p className="text-sm text-destructive">{getApiErrorMessage(q.error, "Could not load the comments")}</p>
      ) : !q.data?.data.length ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No comments yet — start the discussion.</p>
      ) : (
        <div className="space-y-5">
          {q.data.data.map((c) => (
            <Item key={c.id} c={c} />
          ))}
        </div>
      )}
    </div>
  );
}
