import { cn } from "@/lib/utils";

/** A18: a withdrawal's status as a small coloured pill. */
export function WithdrawalStatus({ status }: { status: string }) {
  const tone =
    status === "approved"
      ? "bg-success-soft text-success"
      : status === "pending"
        ? "bg-warning-soft text-warning"
        : status === "rejected"
          ? "bg-destructive/10 text-destructive"
          : "bg-muted text-muted-foreground";
  const label = status === "approved" ? "Paid" : status === "pending" ? "Waiting" : status === "rejected" ? "Rejected" : status === "cancelled" ? "Cancelled" : status;
  return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", tone)}>{label}</span>;
}
