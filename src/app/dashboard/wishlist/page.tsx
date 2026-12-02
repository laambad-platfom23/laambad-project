"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Heart, PlayCircle } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { SimpleCourseCard } from "@/components/courses/simple-course-card";
import { WishlistButton } from "@/components/courses/wishlist-button";
import { formatCatalogPrice } from "@/components/landing/featured-courses";
import { growthApi } from "@/services/api/growth";
import { useAuthStore } from "@/store/auth-store";

/** A25: courses the student saved for later. */
export default function WishlistPage() {
  const user = useAuthStore((s) => s.user);
  const q = useQuery({
    queryKey: ["wishlist", user?.id ?? ""],
    queryFn: () => growthApi.wishlist().then((r) => r.data.data),
    enabled: !!user,
  });
  const list = q.data ?? [];
  return (
    <div className="space-y-6">
      <PageHeader icon={Heart} title="Wishlist" description="Courses you saved for later — enroll when you are ready." />
      {q.isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-80 rounded-2xl" />
          ))}
        </div>
      ) : !list.length ? (
        <div className="rounded-2xl border border-dashed px-6 py-14 text-center">
          <Heart className="mx-auto h-12 w-12 text-muted-foreground/30" />
          <p className="mt-3 font-semibold">Your wishlist is empty</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Tap the heart on any course to save it here.</p>
          <Link href="/courses" className="mt-4 inline-flex h-10 items-center rounded-xl bg-brand-orange px-4 text-sm font-semibold text-white hover:bg-[#d63f1e]">
            Browse courses
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((c, i) => (
            <SimpleCourseCard
              key={c.id}
              course={c}
              index={i}
              action={<WishlistButton courseId={c.id} />}
              footer={
                c.is_enrolled ? (
                  <Link
                    href={`/learn/${encodeURIComponent(c.slug)}`}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-emerald-600 text-[13px] font-bold text-white hover:bg-emerald-700"
                  >
                    <PlayCircle className="h-4 w-4" /> Enrolled — continue
                  </Link>
                ) : (
                  <>
                    <p className="truncate text-lg font-extrabold tabular-nums">{formatCatalogPrice(c)}</p>
                    <Link
                      href={`/courses/${encodeURIComponent(c.slug)}`}
                      className="inline-flex h-9 items-center rounded-full bg-brand-orange px-4 text-[13px] font-bold text-white hover:bg-[#d63f1e]"
                    >
                      Enroll
                    </Link>
                  </>
                )
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
