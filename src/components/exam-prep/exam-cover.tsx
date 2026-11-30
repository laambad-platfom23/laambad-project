import { cn } from "@/lib/utils";

/** A20: an exam prep's cover (or its title on the brand gradient when it has none) */
export function ExamCover({ url, title, className, compact }: { url: string | null; title: string; className?: string; compact?: boolean }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className={className ?? "h-40 w-full object-cover"} />
  ) : (
    <div className={cn("flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#0B1F3A] to-[#E84A27] text-center", compact ? "p-1.5" : "p-4", className ?? "h-40 w-full")}>
      <span className={cn("font-extrabold text-white", compact ? "line-clamp-2 text-[10px] leading-tight" : "line-clamp-3 text-lg")}>{title}</span>
    </div>
  );
}
