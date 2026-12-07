"use client";

import { useQuery } from "@tanstack/react-query";
import apiClient from "@/services/api/client";
import { coursesApi } from "@/services/api/courses";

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

/** Courses for the home page "Featured Courses" carousel (the most enrolled of these are shown). */
export const HOME_COURSES_SIZE = 12;
export function useHomeCourses() {
  return useQuery({
    queryKey: ["public-courses", "home-popular", HOME_COURSES_SIZE],
    queryFn: () => coursesApi.publicList(1, HOME_COURSES_SIZE, "popular").then((r) => r.data),
    staleTime: 60 * 1000,
  });
}
