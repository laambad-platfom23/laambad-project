import apiClient from "./client";
import type { Notification, PaginatedResponse } from "@/types";

export const notificationsApi = {
  /** Phase 2: 12 per page; `unread` in the answer = every unread notification (not only this page) */
  list: (page = 1, pageSize = 12, unread = false) =>
    apiClient.get<PaginatedResponse<Notification> & { unread?: number }>("/api/v1/notifications", {
      params: { page, page_size: pageSize, unread: unread ? "1" : undefined },
    }),

  unreadCount: () => apiClient.get<{ unread: number }>("/api/v1/notifications/unread-count"),

  markRead: (id: string) =>
    apiClient.patch(`/api/v1/notifications/${id}/read`),

  markAllRead: () =>
    apiClient.post("/api/v1/notifications/read-all"),
};
