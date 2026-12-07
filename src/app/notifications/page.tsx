"use client";

import React from "react";
import Link from "next/link";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { formatRelativeTime } from "@/lib/utils";
import { Bell, MessageSquare, ArrowRight } from "lucide-react";

export default function NotificationsPage() {
  const { conversations } = useAppStore();

  const alertConversations = conversations
    .filter((c) => c.unreadCount > 0 || c.status === "unread" || c.lastMessageSender === "customer")
    .slice(0, 20);

  return (
    <ClientLayout>
      <div className="max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Notifications</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Recent unread messages and conversation updates requiring your attention.
            </p>
          </div>
          <Link
            href="/inbox"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
          >
            <span>Open Inbox</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-subtle overflow-hidden">
          {alertConversations.length === 0 ? (
            <div className="p-10 text-center">
              <Bell className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                You are all caught up
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                No unread customer conversations or pending alerts right now.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {alertConversations.map((conv) => (
                <Link
                  key={conv.id}
                  href="/inbox"
                  className="flex items-start justify-between gap-4 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0 mt-0.5">
                      <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {conv.customerName}
                        </span>
                        {conv.unreadCount > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-600 text-white">
                            {conv.unreadCount} unread
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {conv.lastMessage || "New customer message"}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {formatRelativeTime(conv.lastMessageTime)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </ClientLayout>
  );
}
