"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  MessageSquare,
  UserCheck,
  Send,
  CreditCard,
  Sparkles,
  Users,
  CheckCheck,
  AlertCircle,
} from "lucide-react";
import { apiClient, API_BASE_URL, getStoredAccessToken } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { formatRelativeTime, cn } from "@/lib/utils";

export interface AppNotificationItem {
  id: string;
  customerId: string;
  recipientUserId: string;
  type: string;
  title: string;
  description: string;
  entityType?: string | null;
  entityId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export function getNotificationIcon(type: string) {
  switch (type) {
    case "NEW_MESSAGE":
    case "NEW_CONVERSATION":
      return MessageSquare;
    case "ASSIGNMENT":
      return UserCheck;
    case "CAMPAIGN":
      return Send;
    case "PAYMENT":
      return CreditCard;
    case "SUBSCRIPTION":
      return Sparkles;
    case "TEAM_ACTIVITY":
      return Users;
    default:
      return Bell;
  }
}

export function getNotificationTargetRoute(item: AppNotificationItem): string {
  const et = (item.entityType || "").toLowerCase();
  const id = item.entityId ? encodeURIComponent(item.entityId) : "";
  if (et === "conversation") return id ? `/inbox?conversationId=${id}` : "/inbox";
  if (et === "campaign") return id ? `/broadcasts/${id}` : "/broadcasts";
  if (et === "billing" || et === "subscription") return "/subscription";
  if (et === "team") return "/team";
  if (et === "channel") return "/channels";
  return "/notifications";
}

export function NotificationBellDropdown() {
  const router = useRouter();
  const { user } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const fetchDropdownNotifications = useCallback(async (background = false) => {
    if (!getStoredAccessToken()) return;
    if (!background) setLoading(true);
    setError(null);
    try {
      const res: any = await apiClient.listNotifications({ page: 1, limit: 7 });
      const data = res?.data ?? res;
      if (Array.isArray(data?.items)) {
        setItems(data.items);
        setUnreadCount(Number(data.unreadCount ?? 0));
      }
      setHasLoaded(true);
    } catch (err: any) {
      if (!background) {
        setError(err?.message || "Failed to load notifications.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch initial unread count & latest notifications
  useEffect(() => {
    if (!user?.id) return;
    void fetchDropdownNotifications(false);
  }, [user?.id, fetchDropdownNotifications]);

  // Real-time SSE subscription (/api/v1/notifications/events)
  useEffect(() => {
    if (typeof window === "undefined" || !user?.id) return;
    const token = getStoredAccessToken();
    if (!token) return;

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;

    const connect = async () => {
      if (cancelled) return;
      const currentToken = getStoredAccessToken();
      if (!currentToken) return;
      controller = new AbortController();
      try {
        const res = await fetch(`${API_BASE_URL}/notifications/events`, {
          headers: { Authorization: `Bearer ${currentToken}` },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error("Notification SSE unavailable");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() || "";

          for (const chunk of chunks) {
            const lines = chunk.split("\n");
            let eventName = "message";
            let dataLine = "";
            for (const line of lines) {
              if (line.startsWith("event:")) eventName = line.slice(6).trim();
              else if (line.startsWith("data:")) dataLine += line.slice(5).trim();
            }
            if (!dataLine || eventName !== "notification") continue;
            try {
              const incoming: AppNotificationItem = JSON.parse(dataLine);
              setItems((prev) => {
                if (prev.some((n) => n.id === incoming.id)) return prev;
                return [incoming, ...prev].slice(0, 7);
              });
              if (!incoming.isRead) {
                setUnreadCount((c) => c + 1);
              }
            } catch {
              // ignore malformed chunk
            }
          }
        }
      } catch {
        // silent reconnect
      } finally {
        if (!cancelled) {
          reconnectTimer = setTimeout(connect, 6000);
        }
      }
    };

    void connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      controller?.abort();
    };
  }, [user?.id]);

  // Click outside & Escape key
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void fetchDropdownNotifications(hasLoaded);
    }
  };

  const handleNotificationClick = async (item: AppNotificationItem) => {
    setOpen(false);
    if (!item.isRead) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      apiClient.markNotificationRead(item.id).catch(() => {});
    }
    router.push(getNotificationTargetRoute(item));
  };

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await apiClient.markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // keep state on failure
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="menu"
        className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors relative"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center leading-none">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl z-50 overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">Notifications</span>
              {unreadCount > 0 && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || markingAll}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all as read</span>
            </button>
          </div>

          {/* Body */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {loading && !hasLoaded ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((s) => (
                  <div key={s} className="flex items-start gap-3 animate-pulse">
                    <div className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-800 shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
                      <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800/60 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error && items.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <AlertCircle className="w-5 h-5 text-rose-500 mx-auto" />
                <p className="text-xs text-slate-600 dark:text-slate-300">{error}</p>
                <button
                  type="button"
                  onClick={() => fetchDropdownNotifications(false)}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Retry
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center">
                <Bell className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  You&apos;re all caught up.
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  No recent notifications right now.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const IconComp = getNotificationIcon(item.type);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleNotificationClick(item)}
                    className={cn(
                      "w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60",
                      !item.isRead && "bg-blue-50/40 dark:bg-blue-950/20"
                    )}
                  >
                    <div
                      className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border",
                        !item.isRead
                          ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                      )}
                    >
                      <IconComp className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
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
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] text-slate-400">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                          {!item.isRead && <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 text-center">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
