"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { growthApi } from "@/services/api/growth";
import { useAuthStore } from "@/store/auth-store";
import { isStaffUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";

/** A25: save / remove a course from the wishlist (signed-out visitors are sent to sign in first). */
export function WishlistButton({ courseId, variant = "icon", className }: { courseId: string; variant?: "icon" | "button"; className?: string }) {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const qc = useQueryClient();
  const student = !!user && !isStaffUser(user);
  const ids = useQuery({
    queryKey: ["wishlist-ids", user?.id ?? ""],
    queryFn: () => growthApi.wishlistIds().then((r) => r.data.data),
    enabled: student,
    staleTime: 60_000,
  });
  const saved = !!ids.data?.includes(courseId);
  const toggle = useMutation({
    mutationFn: () => (saved ? growthApi.unwish(courseId) : growthApi.wish(courseId)),
    onSuccess: () => {
      toast.success(saved ? "Removed from your wishlist" : "Saved to your wishlist");
      void qc.invalidateQueries({ queryKey: ["wishlist-ids"] });
      void qc.invalidateQueries({ queryKey: ["wishlist"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not update your wishlist")),
  });
  if (user && isStaffUser(user)) return null;
  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    toggle.mutate();
  };
  const label = saved ? "Remove from wishlist" : "Save to wishlist";
  const icon = toggle.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Heart className={cn("h-4 w-4", saved && "fill-brand-orange text-brand-orange")} />;
  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={toggle.isPending}
        className={cn(
          "inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition",
          saved ? "border-brand-orange/40 bg-brand-orange/10 text-brand-orange" : "border-border bg-background hover:border-brand-orange/50 hover:text-brand-orange",
          className
        )}
      >
        {icon} {saved ? "Saved" : "Wishlist"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={toggle.isPending}
      title={label}
      aria-label={label}
      aria-pressed={saved}
      className={cn("flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-brand-navy shadow-md ring-1 ring-black/5 transition hover:scale-105", className)}
    >
      {icon}
    </button>
  );
}
