"use client";

import { useQuery } from "@tanstack/react-query";
import apiClient from "@/services/api/client";
import { coursesApi } from "@/services/api/courses";
import type { Course } from "@/types";

export type HomeStats = {
  students: number;
  courses: number;
  instructors: number;
  certificates: number;
  years: number;
  since_year: number;
};

/** The same query key as the old stats section, so one request serves the whole page. */
export function useHomeStats() {
  return useQuery({
    queryKey: ["public-stats"],
    queryFn: () => apiClient.get<HomeStats>("/api/public/stats").then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });
}

/** Courses for the home page: the hero preview and the "Popular courses" grid (filtered by category on the page). */
export const HOME_COURSES_SIZE = 24;
export function useHomeCourses() {
  return useQuery({
    queryKey: ["public-courses", "home", HOME_COURSES_SIZE],
    queryFn: () => coursesApi.publicList(1, HOME_COURSES_SIZE).then((r) => r.data),
    staleTime: 60 * 1000,
  });
}

export function courseTitles(courses: Course[] | undefined, n: number, fallback: string[]) {
  const titles = (courses ?? []).map((c) => c.title).filter(Boolean);
  return Array.from({ length: n }, (_, i) => titles[i] ?? fallback[i] ?? fallback[0]);
}

/** 10941 → "10K+", 640 → "640" */
export function shortCount(n: number) {
  return n >= 1000 ? `${Math.floor(n / 1000)}K+` : String(n);
}
