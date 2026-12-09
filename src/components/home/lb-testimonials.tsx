"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Quote, Star } from "lucide-react";
import apiClient from "@/services/api/client";
import { cn } from "@/lib/utils";
import { Container, Eyebrow, Face, SectionTitle } from "./lb-ui";

type Testimonial = {
  id: string;
  rating: number;
  comment: string;
  name: string;
  avatar_url: string | null;
  course: string;
  category: string | null;
};

/**
 * "What Our Learners Say" (Figma "Testimonials · Carousel"): real approved 4–5 star reviews written by learners
 * (GET /api/public/testimonials). Hidden until there is at least one.
 */
export function LbTestimonials() {
  const { data } = useQuery({
    queryKey: ["public-testimonials"],
    queryFn: () => apiClient.get<{ data: Testimonial[] }>("/api/public/testimonials").then((r) => r.data.data),
    staleTime: 10 * 60 * 1000,
  });
  const list = data ?? [];
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);

  const measure = useCallback(() => {
    const el = track.current;
    // A79: not laid out yet (width 0) → n would be Infinity and the dots would crash the page
    if (!el || el.clientWidth < 1) return;
    const n = Math.min(50, Math.max(1, Math.ceil((el.scrollWidth - 4) / el.clientWidth)));
    setPages(n);
    setPage(Math.min(n - 1, Math.round(el.scrollLeft / el.clientWidth)));
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, list.length]);

  if (!list.length) return null;

  const scrollTo = (n: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: Math.max(0, Math.min(pages - 1, n)) * el.clientWidth, behavior: "smooth" });
  };
  const arrow =
    "flex h-[42px] w-[42px] items-center justify-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60";

  return (
    <section id="testimonials" className="scroll-mt-24 bg-lb-page py-16 sm:py-20 lg:py-[88px]">
      <Container>
        <div className="mx-auto flex max-w-[640px] flex-col items-center gap-3.5 text-center">
          <Eyebrow>Testimonials</Eyebrow>
          <SectionTitle before="What Our " highlight="Learners" after=" Say" />
          <p className="m-0 text-[15px] leading-6 text-lb-soft sm:text-base">Our students consistently share positive experiences about our online courses.</p>
        </div>

        <div
          ref={track}
          onScroll={measure}
          className="lb-no-scrollbar mt-10 flex flex-col gap-5 pt-1 sm:-mx-6 sm:snap-x sm:snap-mandatory sm:flex-row sm:overflow-x-auto sm:scroll-px-6 sm:px-6 sm:pb-6 lg:mx-0 lg:scroll-px-0 lg:px-0"
          aria-label="Learner reviews"
        >
          {/* A68: phones = one under the other (first 4), no sideways scroll */}
          {list.map((t, n) => (
            <figure
              key={t.id}
              className={cn(
                "m-0 flex w-full shrink-0 snap-start flex-col rounded-[20px] border border-lb-line bg-lb-card p-6 shadow-lb-landing sm:w-[calc((100%-20px)/2)] sm:p-7",
                n >= 4 && "hidden sm:flex",
              )}
            >
              <div className="flex items-start justify-between gap-4">
                <span className="flex gap-1" aria-label={`${t.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className={cn("h-4 w-4", s <= t.rating ? "fill-lb-orange text-lb-orange" : "fill-lb-line text-lb-line")} aria-hidden />
                  ))}
                </span>
                <Quote className="h-9 w-9 shrink-0 fill-lb-orange/30 text-transparent" aria-hidden />
              </div>
              <blockquote className="m-0 mt-4 line-clamp-5 flex-1 text-base leading-7 text-lb-ink">{t.comment}</blockquote>
              {/* A68: the whole name wraps instead of being cut on phones; the course is shown under it */}
              <figcaption className="mt-5 flex items-start gap-3 border-t border-lb-muted pt-5">
                <Face name={t.name} src={t.avatar_url} className="h-10 w-10 shrink-0 bg-lb-muted text-sm text-lb-ink" />
                <span className="min-w-0 flex-1">
                  <b className="block break-words text-[15px] font-semibold leading-5 text-lb-ink">{t.name}</b>
                  <span className="mt-0.5 line-clamp-2 block text-[13px] leading-[18px] text-lb-soft" title={t.course}>
                    {t.course || "Laambad Learner"}
                  </span>
                  {t.category ? (
                    <span className="mt-2 inline-block max-w-full truncate rounded-full bg-lb-tint px-2.5 py-1 text-xs font-semibold text-lb-accent">
                      {t.category}
                    </span>
                  ) : null}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>

        {pages > 1 ? (
          <div className="mt-4 flex items-center justify-center gap-4">
            <button type="button" onClick={() => scrollTo(page - 1)} disabled={page <= 0} aria-label="Previous reviews" className={cn(arrow, "border border-lb-line bg-lb-card text-lb-ink hover:border-lb-ink/40")}>
              <ArrowLeft className="h-[18px] w-[18px]" aria-hidden />
            </button>
            <div className="flex items-center gap-2">
              {Array.from({ length: pages }).map((_, n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`Page ${n + 1}`}
                  aria-current={n === page}
                  onClick={() => scrollTo(n)}
                  className={cn("h-1.5 rounded-full transition-all duration-300", n === page ? "w-5 bg-lb-orange" : "w-1.5 bg-lb-ink/80 hover:bg-lb-ink")}
                />
              ))}
            </div>
            <button type="button" onClick={() => scrollTo(page + 1)} disabled={page >= pages - 1} aria-label="Next reviews" className={cn(arrow, "bg-lb-inverse text-white hover:bg-lb-orange hover:text-lb-navy")}>
              <ArrowRight className="h-[18px] w-[18px]" aria-hidden />
            </button>
          </div>
        ) : null}
      </Container>
    </section>
  );
}
