"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FileQuestion, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ExamCover } from "@/components/exam-prep/exam-cover";
import { examPrepApi } from "@/services/api/exam-prep";

/** A20 (students): my exam preps — the ones bought or already tried. */
export default function MyExamPrepPage() {
  const q = useQuery({ queryKey: ["my-exam-preps"], queryFn: () => examPrepApi.mine().then((r) => r.data.data), refetchOnMount: "always" });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <FileQuestion className="h-7 w-7 text-primary" /> Exam prep
          </h1>
          <p className="mt-1 text-muted-foreground">Practice exams you have. Try them as often as you like.</p>
        </div>
        <Button asChild variant="outline">
          <Link href="/exam-prep">Browse exam preps</Link>
        </Button>
      </div>
      {q.isLoading ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : !q.data?.length ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            You have no exam prep yet. <Link href="/exam-prep" className="font-medium text-primary underline">See the exam preps</Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {q.data.map((e) => (
            <Link key={e.id} href={`/exam-prep/${encodeURIComponent(e.slug)}`} className="overflow-hidden rounded-xl border bg-card transition hover:shadow-md">
              <ExamCover url={e.cover_url} title={e.title} className="h-32 w-full object-cover" />
              <div className="p-4">
                <p className="line-clamp-2 font-semibold">{e.title}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <ListChecks className="h-3.5 w-3.5" /> {e.question_count} questions
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
