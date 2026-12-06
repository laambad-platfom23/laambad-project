"use client";

import { useEffect, useState, useRef, Fragment } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { coursesApi } from "@/services/api/courses";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  ListTree,
  Loader2,
  Plus,
  Trash2,
  Paperclip,
  Video,
  ChevronDown,
  ChevronRight,
  Layers,
  Check,
  X,
} from "lucide-react";
import { getApiErrorMessage } from "@/lib/utils";
import { LessonMinutesTool } from "@/components/dashboard/lesson-minutes-tool";
import { cn } from "@/lib/utils";
import type { Lesson, Section } from "@/types";
import {
  attachmentsToRows,
  lessonSnapshot,
  parseLessonAttachments,
  rowsToPayload,
  type LessonFormRow,
} from "@/lib/lesson-form";
import {
  BuilderItemsProvider,
  CourseMaterials,
  AfterLessonItems,
  LessonItems,
  TopicItems,
  UnplacedItems,
  type LessonOption,
  type TopicOption,
} from "@/components/dashboard/course-builder/lesson-items";
import type { Course } from "@/types";
import { AssetUploadButton } from "@/components/dashboard/asset-upload-button";
import { useRegisterUnsaved } from "@/components/dashboard/course-builder/unsaved";
import { parseVdoCipherEmbed } from "@/lib/vdocipher-embed";

/** Phase 2: topics with their lessons, in order, for the "topic and position" picker. */
function topicOptionsOf(course: Course | undefined): TopicOption[] {
  return [...(course?.sections ?? [])]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((s) => ({
      id: s.id,
      title: s.title,
      lessons: [...(s.lessons ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((l) => ({ id: l.id, title: l.title })),
    }));
}

/** Every lesson of the course, in order, for the "which lesson" pickers. */
function lessonOptionsOf(course: Course | undefined): LessonOption[] {
  return [...(course?.sections ?? [])]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .flatMap((s) =>
      [...(s.lessons ?? [])]
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((l) => ({ id: l.id, title: l.title, sectionTitle: s.title }))
    );
}

type Props = {
  courseId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Sections + lessons editor (existing data pre-filled, editable). Used inside the dialog and the Course Builder. */
export function CurriculumEditor({ courseId }: { courseId: string }) {
  return <CurriculumBody courseId={courseId} open />;
}

function CurriculumBody({ courseId, open }: { courseId: string | null; open: boolean }) {
  return <ManageCourseCurriculumInner courseId={courseId} open={open} onOpenChange={() => {}} bare />;
}

export function ManageCourseCurriculumDialog({ courseId, open, onOpenChange }: Props) {
  return <ManageCourseCurriculumInner courseId={courseId} open={open} onOpenChange={onOpenChange} />;
}

function ManageCourseCurriculumInner({ courseId, open, onOpenChange, bare = false }: Props & { bare?: boolean }) {
  const queryClient = useQueryClient();
  const enabled = Boolean(open && courseId);

  const { data: course, isLoading, isError } = useQuery({
    queryKey: ["course", courseId],
    queryFn: () => coursesApi.get(courseId!).then((r) => r.data),
    enabled,
  });

  const toastedErr = useRef(false);
  useEffect(() => {
    if (isError && open) {
      if (!toastedErr.current) {
        toastedErr.current = true;
        toast.error("Failed to load course");
      }
    } else {
      toastedErr.current = false;
    }
  }, [isError, open]);

  const invalidate = () => {
    if (courseId) {
      queryClient.invalidateQueries({ queryKey: ["course", courseId] });
    }
    queryClient.invalidateQueries({ queryKey: ["courses"] });
  };

  const addSectionMutation = useMutation({
    mutationFn: async () => {
      if (!courseId || !course) throw new Error("missing");
      const n = course.sections?.length ?? 0;
      await coursesApi.addSection(courseId, { title: "New section", sort_order: n });
    },
    onSuccess: () => {
      invalidate();
      toast.success("Section added");
    },
    onError: () => toast.error("Could not add section"),
  });

  const lessonOptions = lessonOptionsOf(course);
  const topicOptions = topicOptionsOf(course);

  // Course Builder: same editor without the dialog chrome
  if (bare) {
    return (
      <div>
          {isLoading && (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          )}

          {!isLoading && course && (
            <BuilderItemsProvider courseId={course.id} lessonOptions={lessonOptions} topics={topicOptions}>
            <div className="space-y-4">
              {/* A52: this course's lesson minutes from VdoCipher */}
              <LessonMinutesTool courseId={course.id} />
              <p className="text-sm text-muted-foreground">
                Add topics, then lessons inside each — optionally grouped in <strong>sub-sections</strong>. Under every lesson you can add a <strong>quiz</strong>, an{" "}
                <strong>assignment</strong> or a <strong>resource</strong> (file or link) — students see it right under that lesson and
                in the course&apos;s Quizzes / Assignments / Resources tabs.
              </p>

              {(course.sections?.length ?? 0) === 0 && (
                <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  No sections yet. Add a section to start building the curriculum.
                </p>
              )}

              {(course.sections ?? []).map((section, si) => (
                <SectionCard
                  key={section.id}
                  courseId={course.id}
                  section={section}
                  index={si}
                  onInvalidate={invalidate}
                />
              ))}

              <Button
                type="button"
                variant="secondary"
                onClick={() => addSectionMutation.mutate()}
                disabled={addSectionMutation.isPending}
              >
                {addSectionMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                Add section
              </Button>

              <CourseMaterials />
              <UnplacedItems />
            </div>
            </BuilderItemsProvider>
          )}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex max-h-[min(92vh,920px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl lg:max-w-5xl"
        )}
      >
        <div className="border-b bg-muted/30 px-6 py-4">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-xl">
              <ListTree className="h-5 w-5 text-primary" />
              Manage curriculum
            </DialogTitle>
            <DialogDescription>
              {isLoading ? (
                "Loading course…"
              ) : course ? (
                <>
                  <span className="font-medium text-foreground">{course.title}</span> — sections and lessons
                </>
              ) : (
                "Edit sections and lessons for this course."
              )}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {isLoading && (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          )}

          {!isLoading && course && (
            <BuilderItemsProvider courseId={course.id} lessonOptions={lessonOptions} topics={topicOptions}>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Add or edit sections (modules), then lessons inside each. Under every lesson you can add a quiz, an assignment or a
                resource.
              </p>

              {(course.sections?.length ?? 0) === 0 && (
                <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  No sections yet. Add a section to start building the curriculum.
                </p>
              )}

              {(course.sections ?? []).map((section, si) => (
                <SectionCard
                  key={section.id}
                  courseId={course.id}
                  section={section}
                  index={si}
                  onInvalidate={invalidate}
                />
              ))}

              <Button
                type="button"
                variant="secondary"
                onClick={() => addSectionMutation.mutate()}
                disabled={addSectionMutation.isPending}
              >
                {addSectionMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                Add section
              </Button>

              <CourseMaterials />
              <UnplacedItems />
            </div>
            </BuilderItemsProvider>
          )}
        </div>

        <div className="border-t bg-muted/20 px-6 py-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── A52: sub-sections inside a section ──
type LayoutItem = { id: string; sub_section: string | null };

/** keeps every sub-section's lessons together, at the place where the sub-section first appears */
function groupedLayout(items: LayoutItem[]): LayoutItem[] {
  const order: string[] = [];
  const groups = new Map<string, LayoutItem[]>();
  for (const it of items) {
    const key = it.sub_section ? `s:${it.sub_section}` : `l:${it.id}`;
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)!.push(it);
  }
  return order.flatMap((k) => groups.get(k)!);
}

/** puts `me` at the end of its sub-section (or at `fallbackIndex` when it goes directly under the section) */
function placeIn(items: LayoutItem[], me: LayoutItem, fallbackIndex: number): LayoutItem[] {
  const rest = items.filter((i) => i.id !== me.id);
  const last = me.sub_section ? rest.map((i) => i.sub_section).lastIndexOf(me.sub_section) : -1;
  rest.splice(last >= 0 ? last + 1 : Math.min(Math.max(0, fallbackIndex), rest.length), 0, me);
  return rest;
}

type LessonBlock =
  | { kind: "lesson"; lesson: Lesson; index: number }
  | { kind: "sub"; label: string; items: { lesson: Lesson; index: number }[] };

function lessonBlocks(lessons: Lesson[]): LessonBlock[] {
  const out: LessonBlock[] = [];
  lessons.forEach((lesson, index) => {
    const label = (lesson.sub_section ?? "").trim();
    const prev = out[out.length - 1];
    if (!label) out.push({ kind: "lesson", lesson, index });
    else if (prev?.kind === "sub" && prev.label === label) prev.items.push({ lesson, index });
    else out.push({ kind: "sub", label, items: [{ lesson, index }] });
  });
  return out;
}

function SubSectionHeader({
  label,
  count,
  busy,
  onRename,
  onRemove,
}: {
  label: string;
  count: number;
  busy: boolean;
  onRename: (next: string) => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState(label);
  useEffect(() => setName(label), [label]);
  const changed = !!name.trim() && name.trim() !== label;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Layers className="h-4 w-4 shrink-0 text-brand-orange" />
      <span className="text-[11px] font-bold uppercase tracking-wider text-brand-orange">Sub-section</span>
      <Input className="h-8 max-w-xs flex-1 text-sm font-semibold" value={name} maxLength={160} onChange={(e) => setName(e.target.value)} aria-label="Sub-section name" />
      {changed ? (
        <Button type="button" size="sm" variant="secondary" className="h-8" disabled={busy} onClick={() => onRename(name.trim())}>
          Rename
        </Button>
      ) : null}
      <span className="text-xs text-muted-foreground">
        {count} lesson{count === 1 ? "" : "s"}
      </span>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="ml-auto h-8 text-muted-foreground hover:text-destructive"
        disabled={busy}
        onClick={onRemove}
        title="Remove the sub-section — its lessons stay in the section"
      >
        <Trash2 className="mr-1 h-3.5 w-3.5" /> Remove sub-section
      </Button>
    </div>
  );
}

function SectionCard({
  courseId,
  section,
  index,
  onInvalidate,
}: {
  courseId: string;
  section: Section;
  index: number;
  onInvalidate: () => void;
}) {
  const [title, setTitle] = useState(section.title);
  // A17: course contents schedule — days for this topic ("" = automatic, about 2 lessons a day)
  const savedDays = section.schedule_days ? String(section.schedule_days) : "";
  const [days, setDays] = useState(savedDays);
  const autoDays = Math.max(1, Math.ceil((section.lessons?.length ?? 0) / 2));
  const daysValid = days === "" || (/^\d+$/.test(days) && Number(days) >= 1 && Number(days) <= 365);
  const dirty = (!!title.trim() && title.trim() !== section.title) || days !== savedDays;
  const [moduleOpen, setModuleOpen] = useState(true);
  const [openLessonId, setOpenLessonId] = useState<string | null>(null);

  useEffect(() => {
    setTitle(section.title);
  }, [section.id, section.title]);
  useEffect(() => {
    setDays(section.schedule_days ? String(section.schedule_days) : "");
  }, [section.id, section.schedule_days]);

  const queryClient = useQueryClient();

  const saveSection = useMutation({
    mutationFn: async () => {
      const t = title.trim();
      if (!t) throw new Error("empty");
      if (!daysValid) throw new Error("days");
      await coursesApi.updateSection(section.id, { title: t, sort_order: section.sort_order, schedule_days: days === "" ? null : Number(days) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["course", courseId] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Section saved");
    },
    onError: (e) => toast.error((e as Error)?.message === "days" ? "Days must be a whole number from 1 to 365" : "Could not save section"),
  });

  const deleteSectionMutation = useMutation({
    mutationFn: async () => {
      await coursesApi.deleteSection(section.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["course", courseId] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Section removed");
    },
    onError: () => toast.error("Could not delete section"),
  });

  const addLessonMutation = useMutation({
    mutationFn: async () => {
      const n = section.lessons?.length ?? 0;
      const res = await coursesApi.addLesson(section.id, {
        title: "New lesson",
        description: "",
        content: "",
        video_provider: "",
        video_url: "",
        attachments: [],
        sort_order: n,
      });
      return res.data;
    },
    onSuccess: (newLesson) => {
      if (newLesson?.id) setOpenLessonId(newLesson.id);
      onInvalidate();
      toast.success("Lesson added");
    },
    onError: () => toast.error("Could not add lesson"),
  });

  const handleDeleteSection = () => {
    if (!globalThis.confirm("Delete this section and all its lessons?")) return;
    deleteSectionMutation.mutate();
  };

  // ── A52: sub-sections ──
  const sortedLessons = [...(section.lessons ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const subLabels = [...new Set(sortedLessons.map((l) => (l.sub_section ?? "").trim()).filter(Boolean))];
  const baseItems = (): LayoutItem[] => sortedLessons.map((l) => ({ id: l.id, sub_section: (l.sub_section ?? "").trim() || null }));
  const [movingId, setMovingId] = useState<string | null>(null);
  const [newSub, setNewSub] = useState<string | null>(null); // the "Add sub-section" name box (null = closed)

  const layout = useMutation({
    mutationFn: (items: LayoutItem[]) => coursesApi.layoutLessons(section.id, groupedLayout(items)),
    onSuccess: () => onInvalidate(),
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save the sub-section")),
    onSettled: () => setMovingId(null),
  });

  const moveLesson = (id: string, label: string | null) => {
    const items = baseItems();
    setMovingId(id);
    layout.mutate(placeIn(items, { id, sub_section: label }, items.findIndex((i) => i.id === id)));
  };

  const renameSub = (from: string, to: string) => {
    if (to !== from && subLabels.includes(to) && !globalThis.confirm(`“${to}” already exists. Put both sub-sections together?`)) return;
    layout.mutate(baseItems().map((i) => (i.sub_section === from ? { ...i, sub_section: to } : i)));
  };

  const removeSub = (label: string) => {
    if (!globalThis.confirm(`Remove the sub-section “${label}”? Its lessons stay in this section.`)) return;
    layout.mutate(baseItems().map((i) => (i.sub_section === label ? { ...i, sub_section: null } : i)));
  };

  /** a new lesson inside a sub-section (label) — a new sub-section starts with its first lesson */
  const addLessonIn = useMutation({
    mutationFn: async (label: string) => {
      const res = await coursesApi.addLesson(section.id, {
        title: "New lesson",
        description: "",
        content: "",
        video_provider: "",
        video_url: "",
        attachments: [],
        sort_order: sortedLessons.length,
        sub_section: label,
      });
      const created = res.data;
      // an existing sub-section: the new lesson goes to its end (not to the end of the section)
      if (created?.id && subLabels.includes(label)) {
        await coursesApi.layoutLessons(section.id, groupedLayout(placeIn([...baseItems(), { id: created.id, sub_section: label }], { id: created.id, sub_section: label }, sortedLessons.length)));
      }
      return created;
    },
    onSuccess: (created, label) => {
      if (created?.id) setOpenLessonId(created.id);
      setNewSub(null);
      onInvalidate();
      toast.success(subLabels.includes(label) ? `Lesson added to “${label}”` : `Sub-section “${label}” created with its first lesson`);
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not add the lesson")),
  });

  const createSub = () => {
    const name = (newSub ?? "").replace(/\s+/g, " ").trim();
    if (!name) return toast.error("Write the sub-section name, e.g. 1.1 Basics");
    if (subLabels.includes(name)) return toast.error("This sub-section already exists — use “Add lesson” inside it");
    addLessonIn.mutate(name);
  };

  const lessonRow = (lesson: Lesson, li: number) => (
    <Fragment key={lesson.id}>
      <LessonCard
        courseId={courseId}
        lesson={lesson}
        lessonIndex={li}
        onInvalidate={onInvalidate}
        initialCollapsed={lesson.id !== openLessonId}
        subSectionOptions={subLabels}
        onMoveSubSection={(label) => moveLesson(lesson.id, label)}
        moving={movingId === lesson.id}
      />
      {/* Phase 2: the topic's quizzes / assignments placed after this lesson */}
      <AfterLessonItems lessonId={lesson.id} />
    </Fragment>
  );

  // an edited topic title counts as unsaved until "Save section" (or "Save all") is pressed
  useRegisterUnsaved(
    `section:${section.id}`,
    !!title.trim() && dirty && daysValid,
    `Topic “${title.trim()}”`,
    () => saveSection.mutateAsync()
  );

  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-muted-foreground"
          onClick={() => setModuleOpen((o) => !o)}
          aria-expanded={moduleOpen}
          aria-label={moduleOpen ? "Collapse section" : "Expand section"}
        >
          {moduleOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </Button>
        <span className="text-xs font-semibold uppercase text-muted-foreground">Section {index + 1}</span>
        <Input
          className="max-w-md flex-1 font-medium"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Section title"
        />
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Course contents schedule: how many days a learner should spend on this topic. Empty = automatic (about 2 lessons a day).">
          <span className="whitespace-nowrap">Days</span>
          <Input
            className={cn("h-9 w-20", !daysValid && "border-destructive")}
            inputMode="numeric"
            value={days}
            onChange={(e) => setDays(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
            placeholder={`auto ${autoDays}`}
            aria-label="Days for this topic"
          />
        </label>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={!title.trim() || !dirty || !daysValid || saveSection.isPending}
          onClick={() => saveSection.mutate()}
        >
          {saveSection.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save section"}
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          disabled={deleteSectionMutation.isPending}
          onClick={handleDeleteSection}
          aria-label="Delete section"
        >
          {deleteSectionMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Trash2 className="h-4 w-4" />
          )}
        </Button>
      </div>
      {moduleOpen && (
        <div className="ml-2 space-y-3 border-l-2 border-primary/20 pl-4">
          {/* A52: lessons directly under the section, and sub-section boxes with their own lessons */}
          {lessonBlocks(sortedLessons).map((b) =>
            b.kind === "lesson" ? (
              lessonRow(b.lesson, b.index)
            ) : (
              <div key={`sub:${b.label}:${b.items[0].lesson.id}`} className="space-y-3 rounded-lg border border-brand-orange/30 bg-muted/20 p-3">
                <SubSectionHeader
                  label={b.label}
                  count={b.items.length}
                  busy={layout.isPending}
                  onRename={(to) => renameSub(b.label, to)}
                  onRemove={() => removeSub(b.label)}
                />
                <div className="space-y-3 border-l-2 border-brand-orange/30 pl-3">{b.items.map(({ lesson, index: li }) => lessonRow(lesson, li))}</div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-brand-orange hover:text-brand-orange"
                  disabled={addLessonIn.isPending}
                  onClick={() => addLessonIn.mutate(b.label)}
                >
                  {addLessonIn.isPending && addLessonIn.variables === b.label ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />}
                  Add lesson to “{b.label}”
                </Button>
              </div>
            )
          )}
          <TopicItems sectionId={section.id} />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addLessonMutation.mutate()}
              disabled={addLessonMutation.isPending}
            >
              {addLessonMutation.isPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Plus className="mr-1 h-4 w-4" />
              )}
              Add lesson
            </Button>
            {newSub === null ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setNewSub("")} title="Optional: group lessons under a heading inside this section">
                <Layers className="mr-1 h-4 w-4" /> Add sub-section
              </Button>
            ) : (
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  createSub();
                }}
              >
                <Input
                  autoFocus
                  className="h-9 w-64"
                  value={newSub}
                  maxLength={160}
                  onChange={(e) => setNewSub(e.target.value)}
                  placeholder="Sub-section name, e.g. 1.1 Basics"
                  aria-label="New sub-section name"
                />
                <Button type="submit" size="sm" disabled={addLessonIn.isPending}>
                  {addLessonIn.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}
                  Create
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setNewSub(null)} aria-label="Cancel">
                  <X className="h-4 w-4" />
                </Button>
              </form>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Sub-sections are optional: a section can have lessons directly under it and sub-sections with their own lessons.
          </p>
        </div>
      )}
    </div>
  );
}

const VIDEO_PROVIDERS = [
  { value: "__none__", label: "No video" },
  { value: "vdocipher", label: "VdoCipher (secure)" },
  { value: "youtube", label: "YouTube" },
  { value: "vimeo", label: "Vimeo" },
  { value: "loom", label: "Loom" },
  { value: "direct", label: "Direct file (MP4, etc.)" },
  { value: "embed", label: "Other / embed link" },
] as const;

function LessonCard({
  courseId,
  lesson,
  lessonIndex,
  onInvalidate,
  initialCollapsed = false,
  subSectionOptions = [],
  onMoveSubSection,
  moving = false,
}: {
  courseId: string;
  lesson: Lesson;
  lessonIndex: number;
  onInvalidate: () => void;
  /** Newly added lessons start folded; open the chevron to edit. */
  initialCollapsed?: boolean;
  /** A52: the sub-sections of this section (for "Move to") */
  subSectionOptions?: string[];
  /** A52: move the lesson into a sub-section (null = directly under the section) — saved at once */
  onMoveSubSection?: (label: string | null) => void;
  moving?: boolean;
}) {
  const [expanded, setExpanded] = useState(!initialCollapsed);
  const [title, setTitle] = useState(lesson.title);
  const [description, setDescription] = useState(lesson.description ?? "");
  const [content, setContent] = useState(lesson.content ?? "");
  const [videoProvider, setVideoProvider] = useState(() => {
    const p = (lesson.video_provider ?? "").toLowerCase();
    // A56: VdoCipher is chosen first; a lesson saved without a video stays "no video"
    return p && VIDEO_PROVIDERS.some((v) => v.value === p) ? p : lesson.video_url ? "__none__" : "vdocipher";
  });
  const [videoUrl, setVideoUrl] = useState(lesson.video_url ?? "");
  // Phase 2: the VdoCipher embed code (iframe / player link) — or, for old lessons, the 32-character video ID
  const [vdoId, setVdoId] = useState(
    (lesson.video_provider ?? "").toLowerCase() === "vdocipher" && lesson.video_url ? lesson.video_url : lesson.vdocipher_video_id ?? ""
  );
  const [durationMin, setDurationMin] = useState(
    lesson.duration_seconds ? String(Math.round(lesson.duration_seconds / 60)) : ""
  );
  const [isPreview, setIsPreview] = useState(!!lesson.is_preview);
  const [attachmentRows, setAttachmentRows] = useState<LessonFormRow[]>(() =>
    attachmentsToRows(parseLessonAttachments(lesson.attachments_json))
  );

  useEffect(() => {
    setTitle(lesson.title);
    setDescription(lesson.description ?? "");
    setContent(lesson.content ?? "");
    const p = (lesson.video_provider ?? "").toLowerCase();
    setVideoProvider(p && VIDEO_PROVIDERS.some((v) => v.value === p) ? p : lesson.video_url ? "__none__" : "vdocipher");
    setVideoUrl(lesson.video_url ?? "");
    setVdoId((lesson.video_provider ?? "").toLowerCase() === "vdocipher" && lesson.video_url ? lesson.video_url : lesson.vdocipher_video_id ?? "");
    setDurationMin(lesson.duration_seconds ? String(Math.round(lesson.duration_seconds / 60)) : "");
    setIsPreview(!!lesson.is_preview);
    setAttachmentRows(attachmentsToRows(parseLessonAttachments(lesson.attachments_json)));
    savedVdo.current = (lesson.video_provider ?? "").toLowerCase() === "vdocipher" && lesson.video_url ? lesson.video_url : lesson.vdocipher_video_id ?? "";
  }, [lesson.id, lesson.title, lesson.description, lesson.content, lesson.video_provider, lesson.video_url, lesson.attachments_json, lesson.vdocipher_video_id, lesson.duration_seconds, lesson.is_preview]);

  // A36: a newly pasted VdoCipher video fills "Duration" with the video's real length
  const savedVdo = useRef(vdoId);
  const [autoLen, setAutoLen] = useState<{ source: string; seconds: number } | null>(null);
  useEffect(() => {
    const src = vdoId.trim();
    if (videoProvider !== "vdocipher" || !src || src === savedVdo.current.trim()) return;
    if (!parseVdoCipherEmbed(src) && !/^[0-9a-f]{32}$/i.test(src)) return;
    let stop = false;
    const t = setTimeout(async () => {
      try {
        const { data } = await coursesApi.videoLength(src);
        if (stop || !data.duration_seconds) return;
        setAutoLen({ source: src, seconds: data.duration_seconds });
        setDurationMin(String(Math.max(1, Math.round(data.duration_seconds / 60))));
      } catch {
        /* no length: the field stays as it is, and the server tries again on save */
      }
    }, 500);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [vdoId, videoProvider]);
  const autoMatches = !!autoLen && autoLen.source === vdoId.trim() && durationMin === String(Math.max(1, Math.round(autoLen.seconds / 60)));

  const queryClient = useQueryClient();

  const saveLesson = useMutation({
    mutationFn: async () => {
      const t = title.trim();
      if (!t) throw new Error("empty");
      // A56: VdoCipher with nothing pasted = a lesson without a video
      const isVdo = videoProvider === "vdocipher" && !!vdoId.trim();
      const vdoEmbed = isVdo ? parseVdoCipherEmbed(vdoId) : null;
      const vdoIdOk = isVdo && /^[0-9a-f]{32}$/i.test(vdoId.trim());
      if (isVdo && !vdoEmbed && !vdoIdOk) throw new Error("vdo");
      // an embed link plays as provider "vdocipher" + its player link; a video ID uses the server token
      const vp = videoProvider === "__none__" || (videoProvider === "vdocipher" && !isVdo) ? "" : isVdo ? (vdoEmbed ? "vdocipher" : "") : videoProvider;
      const mins = durationMin.trim() === "" ? null : Number(durationMin);
      await coursesApi.updateLesson(lesson.id, {
        title: t,
        description: description.trim(),
        content,
        video_provider: vp,
        video_url: isVdo ? vdoEmbed ?? "" : videoUrl.trim(),
        vdocipher_video_id: isVdo && !vdoEmbed ? vdoId.trim() : null,
        // the exact seconds when the length came from VdoCipher; empty = the server fills it from VdoCipher
        duration_seconds: autoMatches && autoLen ? autoLen.seconds : mins == null || Number.isNaN(mins) ? null : Math.round(mins * 60),
        is_preview: isPreview,
        // A52: the sub-section is saved by "Sub-section" below (at once), not by this form
        attachments: rowsToPayload(attachmentRows),
        sort_order: lesson.sort_order,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["course", courseId] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      setExpanded(false);
      toast.success("Lesson saved");
    },
    onError: (e) =>
      toast.error(
        e instanceof Error && e.message === "vdo"
          ? "Paste the VdoCipher embed code (the <iframe> from VdoCipher) or its 32-character video ID"
          : "Could not save lesson"
      ),
  });

  const removeLesson = useMutation({
    mutationFn: async () => {
      await coursesApi.deleteLesson(lesson.id);
    },
    onSuccess: () => {
      onInvalidate();
      toast.success("Lesson removed");
    },
    onError: () => toast.error("Could not remove lesson"),
  });

  const serverSnap = lessonSnapshot(lesson);
  const vdoEmbedLocal = videoProvider === "vdocipher" ? parseVdoCipherEmbed(vdoId) : null;
  const localSnap = JSON.stringify({
    title: title.trim(),
    description: description.trim(),
    content,
    video_provider: videoProvider === "__none__" || (videoProvider === "vdocipher" && !vdoId.trim()) ? "" : videoProvider,
    video_url: videoProvider === "vdocipher" && vdoId.trim() ? vdoEmbedLocal ?? "" : videoUrl.trim(),
    attachments: rowsToPayload(attachmentRows),
    sort_order: lesson.sort_order,
  });
  const extrasServer = JSON.stringify([
    lesson.vdocipher_video_id ?? "",
    lesson.duration_seconds ? String(Math.round(lesson.duration_seconds / 60)) : "",
    !!lesson.is_preview,
  ]);
  const extrasLocal = JSON.stringify([videoProvider === "vdocipher" && !vdoEmbedLocal ? vdoId.trim() : "", durationMin.trim(), isPreview]);
  const dirty = localSnap !== serverSnap || extrasLocal !== extrasServer;
  // the builder lists unsaved lessons, saves them with "Save all" and before changing step
  useRegisterUnsaved(`lesson:${lesson.id}`, dirty && !!title.trim(), `Lesson “${title.trim()}”`, () => saveLesson.mutateAsync());

  const handleDeleteLesson = () => {
    if (!globalThis.confirm("Delete this lesson?")) return;
    removeLesson.mutate();
  };

  const videoHint =
    videoProvider === "youtube"
      ? "Paste watch URL (youtube.com/watch?v=…) or youtu.be/…"
      : videoProvider === "vimeo"
        ? "Paste vimeo.com/… link"
        : videoProvider === "loom"
          ? "Paste loom.com/share/… link"
          : videoProvider === "direct"
            ? "Direct URL to video file (e.g. .mp4)"
            : videoProvider === "embed"
              ? "Any embeddable page or iframe src URL"
              : "";

  return (
    <div className="space-y-4 rounded-xl border border-border/80 bg-muted/30 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-muted-foreground"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse lesson details" : "Expand lesson details"}
        >
          {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </Button>
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Lesson {lessonIndex + 1}
        </span>
        <Input
          className="max-w-md flex-1 font-medium"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Lesson title"
        />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={!title.trim() || !dirty || saveLesson.isPending}
          onClick={() => saveLesson.mutate()}
        >
          {saveLesson.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save lesson"}
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={handleDeleteLesson}
          disabled={removeLesson.isPending}
          aria-label="Delete lesson"
        >
          {removeLesson.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>

      {!expanded && (
        <p className="pl-10 text-xs text-muted-foreground">
          {description.trim() ? description.slice(0, 120) + (description.length > 120 ? "…" : "") : "Click the arrow to edit the description, content and video."}
        </p>
      )}

      {/* A6: quizzes, assignments and resources of this lesson */}
      <LessonItems lessonId={lesson.id} />

      {expanded && (
        <>
      <div className="space-y-2">
        <Label htmlFor={`ld-${lesson.id}`}>Short description</Label>
        <Textarea
          id={`ld-${lesson.id}`}
          rows={2}
          placeholder="What learners will do in this lesson (shown in outlines / previews)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="resize-y"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`lc-${lesson.id}`}>Lesson content</Label>
        <RichTextEditor
          id={`lc-${lesson.id}`}
          placeholder="Full lesson text: instructions, readings, headings, lists, links…"
          value={content}
          onChange={setContent}
          minHeight={200}
        />
      </div>

      <Separator />

      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
        <Video className="h-4 w-4 text-primary" />
        Video
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Provider</Label>
          <Select value={videoProvider} onValueChange={setVideoProvider}>
            <SelectTrigger>
              <SelectValue placeholder="Choose source" />
            </SelectTrigger>
            <SelectContent>
              {VIDEO_PROVIDERS.map((v) => (
                <SelectItem key={v.value} value={v.value}>
                  {v.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {videoProvider === "vdocipher" ? (
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor={`lvdo-${lesson.id}`}>VdoCipher embed code</Label>
            <Textarea
              id={`lvdo-${lesson.id}`}
              value={vdoId}
              onChange={(e) => setVdoId(e.target.value)}
              placeholder={'Paste the embed code from VdoCipher: <iframe src="https://player.vdocipher.com/v2/?otp=…&playbackInfo=…"></iframe>'}
              rows={3}
              className="font-mono text-xs"
            />
            <p className={cn("text-xs", !vdoId.trim() || parseVdoCipherEmbed(vdoId) || /^[0-9a-f]{32}$/i.test(vdoId.trim()) ? "text-muted-foreground" : "text-destructive")}>
              {!vdoId.trim()
                ? "VdoCipher dashboard → the video → Embed → copy the code. Only the player link is kept; nothing else of the code is stored."
                : parseVdoCipherEmbed(vdoId)
                  ? "✓ VdoCipher player found — it plays for enrolled students."
                  : /^[0-9a-f]{32}$/i.test(vdoId.trim())
                    ? "A video ID: it plays only when the VdoCipher API key is set on the server. The embed code works without it."
                    : "This is not a VdoCipher embed code (it must contain player.vdocipher.com with otp and playbackInfo)."}
            </p>
          </div>
        ) : (
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor={`lv-${lesson.id}`}>Video URL</Label>
            <Input
              id={`lv-${lesson.id}`}
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder={videoHint || "Select a provider above, then paste the URL"}
              disabled={videoProvider === "__none__"}
            />
            {videoHint && videoProvider !== "__none__" && (
              <p className="text-xs text-muted-foreground">{videoHint}</p>
            )}
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor={`ldur-${lesson.id}`}>Duration (minutes)</Label>
          <Input
            id={`ldur-${lesson.id}`}
            type="number"
            min={0}
            value={durationMin}
            onChange={(e) => setDurationMin(e.target.value)}
            placeholder={videoProvider === "vdocipher" ? "Automatic" : "e.g. 12"}
          />
          {videoProvider === "vdocipher" ? (
            <p className="text-xs text-muted-foreground">
              {autoMatches && autoLen
                ? `✓ From VdoCipher: ${Math.floor(autoLen.seconds / 60)} min ${autoLen.seconds % 60} s`
                : "Leave empty: the video's length is read from VdoCipher."}
            </p>
          ) : null}
        </div>
        <label className="flex items-center gap-2.5 self-end rounded-lg border border-border px-3 py-2.5 text-sm">
          <input
            type="checkbox"
            checked={isPreview}
            onChange={(e) => setIsPreview(e.target.checked)}
            className="h-4 w-4 accent-[hsl(var(--brand))]"
          />
          <span>
            <span className="font-medium text-foreground">Free preview</span>
            <span className="block text-xs text-muted-foreground">Visitors can watch without enrolling</span>
          </span>
        </label>
      </div>

      {/* A52: move the lesson into a sub-section of this section (or directly under the section) — saved at once */}
      {onMoveSubSection ? (
        <div className="space-y-1.5">
          <Label htmlFor={`sub-${lesson.id}`}>Sub-section</Label>
          <div className="flex items-center gap-2">
            <select
              id={`sub-${lesson.id}`}
              className="h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 text-sm"
              value={(lesson.sub_section ?? "").trim()}
              disabled={moving}
              onChange={(e) => onMoveSubSection(e.target.value || null)}
            >
              <option value="">— Directly under the section —</option>
              {subSectionOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            {moving ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
          </div>
          <p className="text-xs text-muted-foreground">To make a new sub-section, use “Add sub-section” at the bottom of the section.</p>
        </div>
      ) : null}

      {attachmentRows.length ? (
        <>
      <Separator />

      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
        <Paperclip className="h-4 w-4 text-primary" />
        Links saved with the older editor
      </div>
      <p className="text-xs text-muted-foreground">
        Students still see these. To add new files or links, use <strong>+ Resource</strong> under the lesson.
      </p>
      <div className="space-y-2">
        {attachmentRows.map((row) => (
          <div key={row.clientId} className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <Label className="text-xs">File name</Label>
              <Input
                value={row.name}
                onChange={(e) =>
                  setAttachmentRows((prev) =>
                    prev.map((r) => (r.clientId === row.clientId ? { ...r, name: e.target.value } : r))
                  )
                }
                placeholder="e.g. Lecture slides.pdf"
              />
            </div>
            <div className="min-w-0 flex-[2] space-y-1">
              <Label className="text-xs">URL</Label>
              <div className="flex flex-wrap gap-1.5">
                <Input
                  className="min-w-0 flex-1"
                  value={row.url}
                  onChange={(e) =>
                    setAttachmentRows((prev) =>
                      prev.map((r) => (r.clientId === row.clientId ? { ...r, url: e.target.value } : r))
                    )
                  }
                  placeholder="https://…"
                />
                <AssetUploadButton
                  label="Upload"
                  folder="curriculum"
                  className="shrink-0"
                  onUrl={(url, meta) => {
                    setAttachmentRows((prev) =>
                      prev.map((r) => {
                        if (r.clientId !== row.clientId) return r;
                        const guess = meta?.filename?.trim();
                        const name =
                          r.name.trim() || (guess ? guess.replace(/^.*[/\\]/, "") : "");
                        return { ...r, url, name };
                      })
                    );
                  }}
                />
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="shrink-0"
              onClick={() => setAttachmentRows((prev) => prev.filter((r) => r.clientId !== row.clientId))}
              aria-label="Remove attachment"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
        </>
      ) : null}
        </>
      )}
    </div>
  );
}
