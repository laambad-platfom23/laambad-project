import apiClient from "./client";

export type LessonQuestion = {
  id: string;
  lesson_id: string;
  body: string;
  author_name: string;
  created_at: string;
  answer?: string | null;
  answerer_name?: string | null;
  answered_at?: string | null;
};

/** D1: one page of a lesson's questions, newest first */
export type LessonQuestionPage = {
  data: LessonQuestion[];
  total: number;
  page: number;
  page_size: number;
};

export const lessonQaApi = {
  /** Course members only (enrolled students, the course's instructor, content admins). */
  list: (lessonId: string, page: number, pageSize: number) =>
    apiClient.get<LessonQuestionPage>(`/api/v1/lessons/${encodeURIComponent(lessonId)}/questions`, {
      params: { page, page_size: pageSize },
    }),

  ask: (lessonId: string, body: string) =>
    apiClient.post<{ data: LessonQuestion }>(`/api/v1/lessons/${encodeURIComponent(lessonId)}/questions`, {
      body,
    }),

  answer: (questionId: string, answer: string) =>
    apiClient.patch<{ data: { id: string; answered: boolean } }>(
      `/api/v1/lesson-questions/${encodeURIComponent(questionId)}`,
      { answer },
    ),
};
