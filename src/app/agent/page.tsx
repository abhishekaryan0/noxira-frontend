"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAuth } from "@/lib/auth-context";
import { teamApi } from "@/lib/team-api";
import { formatRelativeTime } from "@/lib/utils";
import {
  Inbox,
  MessageSquare,
  Clock,
  CheckCircle2,
  MailOpen,
  ArrowRight,
  RefreshCw,
  CircleDot,
  Building2,
} from "lucide-react";

type AvailabilityValue = "ONLINE" | "AWAY" | "BUSY" | "OFFLINE";

interface WorkspaceData {
  availability: string;
  maxActiveConversations?: number;
  memberRole?: string;
  organization?: {
    name: string;
    industry?: string | null;
    status?: string | null;
    teamName?: string | null;
  };
  metrics: {
    myActiveConversations: number;
    unreadConversations: number;
    waitingForMyReply: number;
    resolvedToday: number;
  };
  assignedConversations: Array<{
    id: string;
    customerName: string;
    customerIdentifier: string;
    channelType: string;
    status: string;
    lastMessage: string;
    lastMessageTime: string;
    lastMessageSender: string;
    unreadCount: number;
    channelId?: string;
    assignedTeamName?: string | null;
  }>;
  accessibleChannels?: Array<{
    id: string;
    name: string;
    username?: string | null;
    identifier: string;
    channelType: string;
    status: string;
  }>;
}

const AVAILABILITY_OPTIONS: Array<{
  value: AvailabilityValue;
  label: string;
  dotClass: string;
}> = [
  { value: "ONLINE", label: "Online", dotClass: "bg-emerald-500" },
  { value: "AWAY", label: "Away", dotClass: "bg-amber-500" },
  { value: "BUSY", label: "Busy", dotClass: "bg-rose-500" },
  { value: "OFFLINE", label: "Offline", dotClass: "bg-slate-400" },
];

export default function AgentWorkspacePage() {
  const { user } = useAuth();
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    try {
      setError(null);
      const data = await teamApi.getMyWorkspace();
      setWorkspace(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load agent workspace");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
    void teamApi.heartbeat();
    const interval = setInterval(() => {
      void teamApi.heartbeat();
    }, 60_000);
    return () => clearInterval(interval);
  }, [loadWorkspace]);

  const handleAvailabilityChange = async (nextStatus: AvailabilityValue) => {
    if (!user?.teamMemberId) return;
    setUpdatingStatus(true);
    try {
      await teamApi.updateAvailability(user.teamMemberId, nextStatus);
      setWorkspace((prev) => (prev ? { ...prev, availability: nextStatus.toLowerCase() } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update availability");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const currentAvailability = (workspace?.availability || "online").toUpperCase() as AvailabilityValue;
  const activeOption =
    AVAILABILITY_OPTIONS.find((o) => o.value === currentAvailability) || AVAILABILITY_OPTIONS[0];

  const metrics = workspace?.metrics || {
    myActiveConversations: 0,
    unreadConversations: 0,
    waitingForMyReply: 0,
    resolvedToday: 0,
  };

  const org = workspace?.organization || user?.organization;
  const roleDisplay =
    workspace?.memberRole === "MANAGER"
      ? "Team Manager"
      : workspace?.memberRole === "ADMIN"
      ? "Workspace Admin"
      : "Support Agent";

  return (
    <ClientLayout>
      <div className="space-y-6">
        {/* Header + Availability */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-subtle">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
              <CircleDot className="w-3.5 h-3.5" />
              <span>Agent Workspace</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-1">
              Welcome back, {user?.name || "Agent"}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage your assigned customer conversations and live availability status.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              {AVAILABILITY_OPTIONS.map((opt) => {
                const selected = currentAvailability === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleAvailabilityChange(opt.value)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      selected
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <Link
              href="/inbox"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-subtle"
            >
              <Inbox className="w-4 h-4" />
              <span>Open My Inbox</span>
            </Link>
          </div>
        </div>

        {/* Compact Associated Company / Workspace Info */}
        {org?.name && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-3.5 shadow-subtle flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {org.name}
                  </span>
                  {org.status && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 capitalize">
                      {org.status.toLowerCase()}
                    </span>
                  )}
                </div>
                {org.industry && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Industry: {org.industry}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-[11px]">
              <div>
                <span className="text-slate-400">My Role: </span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {roleDisplay}
                </span>
              </div>
              {org.teamName && (
                <div>
                  <span className="text-slate-400">My Team: </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {org.teamName}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={loadWorkspace}
              className="inline-flex items-center gap-1 font-semibold hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        )}

        {/* 4 Real DB Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-subtle">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                My Active Chats
              </span>
              <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {loading ? "—" : metrics.myActiveConversations}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {workspace?.maxActiveConversations
                ? `Capacity limit: ${workspace.maxActiveConversations} concurrent`
                : "Currently assigned to you"}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-subtle">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Unread Conversations
              </span>
              <MailOpen className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {loading ? "—" : metrics.unreadConversations}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Needs immediate attention
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-subtle">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Waiting for My Reply
              </span>
              <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {loading ? "—" : metrics.waitingForMyReply}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Last message from customer
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-subtle">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Resolved Today
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {loading ? "—" : metrics.resolvedToday}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${activeOption.dotClass}`} />
              <span>Status: {activeOption.label}</span>
            </div>
          </div>
        </div>

        {/* Accessible Channels for Agent's Teams */}
        {!loading && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-subtle">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Authorized Team Channels ({workspace?.accessibleChannels?.length || 0})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Social accounts assigned to your team(s) that you can handle in the Unified Inbox
                </p>
              </div>
              <Link
                href="/inbox"
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Open Unified Inbox →
              </Link>
            </div>
            {!workspace?.accessibleChannels?.length ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 py-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-center">
                No social channels are currently assigned to your team. Contact your workspace owner or manager.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {workspace.accessibleChannels.map((ch) => (
                  <div
                    key={ch.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs"
                  >
                    <span className="uppercase text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                      {ch.channelType}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">{ch.name}</span>
                    <span className="text-slate-400 font-mono text-[11px]">
                      {ch.username || ch.identifier}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Assigned Conversations List */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-subtle overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Assigned Conversations
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Active threads currently assigned to your queue
              </p>
            </div>
            <Link
              href="/inbox"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              <span>View all in Inbox</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Loading assigned conversations...
            </div>
          ) : !workspace?.assignedConversations.length ? (
            <div className="p-10 text-center">
              <Inbox className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                No active conversations assigned
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Keep your availability set to Online to receive incoming customer chats.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {workspace.assignedConversations.map((conv) => (
                <Link
                  key={conv.id}
                  href="/inbox"
                  className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {conv.customerName}
                      </span>
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {conv.channelType.replace("_", " ")}
                      </span>
                      {conv.unreadCount > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-600 text-white">
                          {conv.unreadCount} new
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1">
                      {conv.lastMessage || "No messages yet"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {formatRelativeTime(conv.lastMessageTime)}
                    </div>
                    <div className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold mt-0.5">
                      Reply →
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </ClientLayout>
  );
}
