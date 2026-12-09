"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ClientLayout } from "@/components/client/ClientLayout";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import { TableSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import {
  type AppNotificationItem,
  getNotificationIcon,
  getNotificationTargetRoute,
} from "@/components/client/NotificationBellDropdown";
import { formatRelativeTime, cn } from "@/lib/utils";
import {
  Bell,
  CheckCheck,
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";

const NOTIFICATION_TYPES = [
  { value: "all", label: "All Categories" },
  { value: "NEW_MESSAGE", label: "Messages" },
  { value: "NEW_CONVERSATION", label: "Conversations" },
  { value: "ASSIGNMENT", label: "Assignments" },
  { value: "CAMPAIGN", label: "Campaigns" },
  { value: "PAYMENT", label: "Payments" },
  { value: "SUBSCRIPTION", label: "Subscription" },
  { value: "TEAM_ACTIVITY", label: "Team Activity" },
];

export default function NotificationsPage() {
  const router = useRouter();

  const [items, setItems] = useState<AppNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState<"all" | "unread" | "read">("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const PAGE_LIMIT = 15;

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchHistory = useCallback(
    async (background = false) => {
      if (background && hasLoaded) setIsRefreshing(true);
      else if (!hasLoaded) setLoading(true);
      setError(null);

      try {
        const res: any = await apiClient.listNotifications({
          status: statusFilter,
          type: typeFilter !== "all" ? typeFilter : undefined,
          search: debouncedSearch || undefined,
          page,
          limit: PAGE_LIMIT,
        });
        const data = res?.data ?? res;
        setItems(Array.isArray(data?.items) ? data.items : []);
        setUnreadCount(Number(data?.unreadCount ?? 0));
        setTotalCount(Number(data?.meta?.total ?? 0));
        setTotalPages(Number(data?.meta?.totalPages ?? 1));
        setHasLoaded(true);
      } catch (err: any) {
        setError(err?.message || "Failed to load notifications.");
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [statusFilter, typeFilter, debouncedSearch, page, hasLoaded]
  );

  useEffect(() => {
    void fetchHistory(hasLoaded);
  }, [fetchHistory, hasLoaded]);

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await apiClient.markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    } finally {
      setMarkingAll(false);
    }
  };

  const handleItemClick = async (item: AppNotificationItem) => {
    if (!item.isRead) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      apiClient.markNotificationRead(item.id).catch(() => {});
    }
    router.push(getNotificationTargetRoute(item));
  };

  return (
    <ClientLayout>
      <div className="max-w-4xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Notifications</h1>
              {unreadCount > 0 && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Workspace alerts for messages, assignments, campaigns, payments, and subscriptions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchHistory(true)}
              disabled={loading || isRefreshing}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || markingAll}
              className="gap-1.5 text-xs"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all as read
            </Button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs">
            {(["all", "unread", "read"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setStatusFilter(tab);
                  setPage(1);
                }}
                className={cn(
                  "px-3 py-1.5 rounded-md font-semibold capitalize transition-colors",
                  statusFilter === tab
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search notifications..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
            >
              {NOTIFICATION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* List */}
        {loading && !hasLoaded ? (
          <TableSkeleton rows={6} cols={3} />
        ) : error && items.length === 0 ? (
          <ErrorRetryState message={error} onRetry={() => fetchHistory(false)} />
        ) : items.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-subtle">
            <Bell className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              You&apos;re all caught up.
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              No notifications match your current filter.
            </p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-subtle overflow-hidden">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((item) => {
                const IconComp = getNotificationIcon(item.type);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={cn(
                      "w-full text-left flex items-start justify-between gap-4 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors",
                      !item.isRead && "bg-blue-50/40 dark:bg-blue-950/20"
                    )}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border",
                          !item.isRead
                            ? "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400"
                            : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                        )}
                      >
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "text-xs truncate",
                              !item.isRead
                                ? "font-semibold text-slate-900 dark:text-white"
                                : "font-medium text-slate-700 dark:text-slate-300"
                            )}
                          >
                            {item.title}
                          </span>
                          {!item.isRead && <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </button>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Page {page} of {totalPages} ({totalCount} total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1 || isRefreshing}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 px-2 text-xs gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Prev
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages || isRefreshing}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 px-2 text-xs gap-1"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ClientLayout>
  );
}
