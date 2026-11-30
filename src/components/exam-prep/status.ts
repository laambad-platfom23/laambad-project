/** A20: how an exam prep's review status is shown to staff */
export const STATUS_LOOK: Record<string, { label: string; tone: string }> = {
  draft: { label: "Draft", tone: "bg-muted text-muted-foreground" },
  pending: { label: "Waiting for review", tone: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200" },
  published: { label: "Published", tone: "bg-success-soft text-success" },
  rejected: { label: "Changes needed", tone: "bg-destructive/10 text-destructive" },
};
