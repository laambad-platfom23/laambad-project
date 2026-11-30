"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { notificationsApi } from "@/services/api/notifications";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, CheckCheck, Circle } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { toast } from "sonner";
import type { Notification } from "@/types";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { cn } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/page-header";

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [onlyUnread, setOnlyUnread] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["notifications", page, onlyUnread],
    queryFn: () => notificationsApi.list(page, 12, onlyUnread).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
      toast.success("All notifications marked as read");
    },
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
    },
  });

  const notifications: Notification[] = Array.isArray(data) ? data : (data?.data || []);
  const unreadCount = data && !Array.isArray(data) && typeof data.unread === "number" ? data.unread : notifications.filter((n) => !n.read_at && !n.read).length;
  const total = data && !Array.isArray(data) ? data.total : notifications.length;
  const showFilter = (filter: boolean) => {
    setOnlyUnread(filter);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <PageTitle icon={Bell}>Notifications</PageTitle>
          <p className="text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} unread` : "All caught up!"}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending}
          >
            <CheckCheck className="h-4 w-4" /> Mark all read
          </Button>
        )}
      </div>

      <div className="flex gap-2">
        {(
          [
            [false, "All"],
            [true, `Unread (${unreadCount})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={String(k)}
            type="button"
            onClick={() => showFilter(k)}
            className={cn("rounded-full border px-3 py-1.5 text-sm font-medium transition", onlyUnread === k ? "border-brand bg-brand text-white" : "hover:bg-muted")}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-20">
          <Bell className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <p className="text-lg font-medium text-muted-foreground">{onlyUnread ? "No unread notifications" : "No notifications"}</p>
          <p className="text-sm text-muted-foreground mt-1">
            You&apos;ll be notified when something happens.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((notification: Notification) => {
            // the API sends read_at; a link (site path only) opens the page the notification is about
            const isRead = !!notification.read_at || !!notification.read;
            const link = notification.meta?.link;
            const href = link && link.startsWith("/") && !link.startsWith("//") ? link : null;
            return (
            <Card
              key={notification.id}
              className={`transition-all ${!isRead ? "border-secondary/50 bg-secondary/5" : ""}`}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="mt-1">
                    {isRead ? (
                      <Circle className="h-2 w-2 text-muted-foreground/30" />
                    ) : (
                      <Circle className="h-2 w-2 fill-secondary text-secondary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    {href ? (
                      <Link
                        href={href}
                        onClick={() => !isRead && markOneMutation.mutate(notification.id)}
                        className="text-sm font-medium hover:underline"
                      >
                        {notification.title}
                      </Link>
                    ) : (
                      <p className="text-sm font-medium">{notification.title}</p>
                    )}
                    <p className="text-sm text-muted-foreground mt-0.5">{notification.body}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {formatDate(notification.created_at)}
                    </p>
                  </div>
                  {!isRead && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs"
                      onClick={() => markOneMutation.mutate(notification.id)}
                    >
                      Mark read
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
            );
          })}
          <PaginationBar className="pt-2" page={page} pageSize={12} total={total} onPage={setPage} noun="notifications" />
        </div>
      )}
    </div>
  );
}
