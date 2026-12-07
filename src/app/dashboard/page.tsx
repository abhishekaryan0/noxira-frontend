"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { useFeatureAccess } from "@/lib/entitlement-context";
import { reportsApi, type ReportOverviewResponse } from "@/lib/reports-api";
import { DashboardSubscriptionSummary } from "@/components/billing/DashboardSubscriptionSummary";
import { LockedFeatureCard } from "@/components/billing/LockedFeatureCard";
import { StatCardSkeletonGrid, ChartSkeleton, ListSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { formatINR, formatNumber, formatMessageTimestamp, formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { RechargeModal } from "@/components/client/RechargeModal";
import {
  WhatsAppIcon,
  MessengerIcon,
  InstagramIcon,
  TelegramIcon,
  ChannelBadge,
} from "@/components/shared/ChannelIcons";
import {
  Inbox,
  Radio,
  Users,
  Wallet,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  Clock,
  Sparkles,
  Plus,
  MessageSquare,
  AlertCircle,
  HelpCircle,
  Zap,
  UserCheck,
  Send,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";

export default function ClientDashboardPage() {
  const {
    clientWalletBalance,
    conversations,
    connectedChannels,
    teamMembers,
    activeCustomer,
    isBootstrapping,
    hasLoadedBootstrap,
    bootstrapError,
    refreshFromDatabase,
  } = useAppStore();

  const [showRecharge, setShowRecharge] = useState(false);
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "90d">("30d");
  const [reportsOverview, setReportsOverview] = useState<ReportOverviewResponse | null>(null);
  const advancedAnalytics = useFeatureAccess("analytics.advanced");

  useEffect(() => {
    if (!hasLoadedBootstrap || !activeCustomer?.id) return;
    let cancelled = false;
    reportsApi
      .getOverview({ preset: timeRange, customerId: activeCustomer.id })
      .then((data) => {
        if (!cancelled) setReportsOverview(data);
      })
      .catch(() => {
        if (!cancelled) setReportsOverview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [hasLoadedBootstrap, activeCustomer?.id, timeRange]);

  // Derived Social Messaging Metrics directly from PostgreSQL records
  const activeChannelsCount = connectedChannels.filter((c) => c.status === "connected").length;

  const totalConversations = conversations.length;

  const openConversations = useMemo(() => {
    return conversations.filter((c) => c.status === "open").length;
  }, [conversations]);

  const unansweredMessages = useMemo(() => {
    return conversations.filter((c) => c.status === "unread" || c.unreadCount > 0).length;
  }, [conversations]);

  const resolvedConversations = useMemo(() => {
    return conversations.filter((c) => c.status === "resolved").length;
  }, [conversations]);

  const resolutionRate = useMemo(() => {
    if (totalConversations === 0) return "0.0";
    return ((resolvedConversations / totalConversations) * 100).toFixed(1);
  }, [resolvedConversations, totalConversations]);

  // Channel Distribution Data derived from actual conversations
  const channelDistributionData = useMemo(() => {
    const counts = {
      whatsapp: conversations.filter((c) => c.channelType === "whatsapp").length,
      instagram: conversations.filter((c) => c.channelType === "instagram").length,
      messenger: conversations.filter((c) => c.channelType === "messenger").length,
      telegram: conversations.filter((c) => c.channelType === "telegram").length,
    };
    return [
      { name: "WhatsApp Business", value: counts.whatsapp, color: "#25D366" },
      { name: "Instagram Direct", value: counts.instagram, color: "#E1306C" },
      { name: "Facebook Messenger", value: counts.messenger, color: "#0084FF" },
      { name: "Telegram Bot", value: counts.telegram, color: "#0088cc" },
    ];
  }, [conversations]);

  // Conversation activity chart data derived from actual conversation timestamps
  const trafficChartData = useMemo(() => {
    const days = timeRange === "7d" ? 7 : timeRange === "30d" ? 14 : 30;
    const buckets = new Map<string, { date: string; incoming: number; resolved: number }>();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
      buckets.set(key, { date: label, incoming: 0, resolved: 0 });
    }
    conversations.forEach((c) => {
      const key = (c.createdAt || c.lastMessageTime || "").slice(0, 10);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.incoming += 1;
        if (c.status === "resolved") bucket.resolved += 1;
      }
    });
    return Array.from(buckets.values());
  }, [conversations, timeRange]);

  return (
    <ClientLayout>
      <div className="space-y-6">
        {/* Welcome & Launch Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-subtle">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Welcome back, {activeCustomer.ownerName || "Merchant"}
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{activeChannelsCount} Channels Live</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Your centralized social messaging operations center. Monitor incoming chats and respond in real time.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link href="/broadcasts/new">
              <Button variant="outline" size="sm" className="gap-1.5 border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 text-xs">
                <Send className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>New Broadcast</span>
              </Button>
            </Link>

            <Link href="/channels">
              <Button variant="outline" size="sm" className="gap-1.5 border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 text-xs">
                <Radio className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Manage Channels</span>
              </Button>
            </Link>

            <Link href="/inbox">
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white gap-2 text-xs shadow-subtle">
                <Inbox className="w-4 h-4" />
                <span>Launch Unified Inbox</span>
                {unansweredMessages > 0 && (
                  <span className="bg-white/20 text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                    {unansweredMessages}
                  </span>
                )}
              </Button>
            </Link>
          </div>
        </div>

        {/* Time Range Filter Bar */}
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            Messaging Operations Overview
          </div>
          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs shadow-subtle">
            {(["7d", "30d", "90d"] as const).map((r) => (
              <button
                key={r}
                onClick={() => setTimeRange(r)}
                className={`px-3 py-1 rounded-md font-semibold transition-colors ${
                  timeRange === r
                    ? "bg-slate-900 dark:bg-blue-600 text-white shadow-subtle"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {r === "7d" ? "Last 7 Days" : r === "30d" ? "Last 30 Days" : "This Quarter"}
              </button>
            ))}
          </div>
        </div>

        {/* 6 Key Messaging KPI Widgets */}
        {!hasLoadedBootstrap && isBootstrapping ? (
          <div className="space-y-5">
            <StatCardSkeletonGrid count={4} />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2"><ChartSkeleton /></div>
              <ChartSkeleton />
            </div>
            <ListSkeleton rows={4} />
          </div>
        ) : bootstrapError && !hasLoadedBootstrap ? (
          <ErrorRetryState message={bootstrapError} onRetry={refreshFromDatabase} />
        ) : (
        <>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {/* 1. Total Conversations */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle flex flex-col justify-between">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Conversations
            </div>
            <div className="mt-2">
              <div className="text-2xl font-bold text-slate-900 dark:text-white">
                {totalConversations.toLocaleString()}
              </div>
              {(() => {
                const pct = reportsOverview?.metrics?.totalConversations?.changePct ?? null;
                if (pct === null) {
                  return (
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-1">
                      In workspace
                    </div>
                  );
                }
                return (
                  <div
                    className={`flex items-center gap-1 text-[11px] font-semibold mt-1 ${
                      pct >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    <TrendingUp className="w-3 h-3" />
                    <span>
                      {pct >= 0 ? "+" : ""}
                      {pct}% vs prior
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* 2. Open Conversations */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle flex flex-col justify-between">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Open Conversations
            </div>
            <div className="mt-2">
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{openConversations}</div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-1">Active in queue</div>
            </div>
          </div>

          {/* 3. Unanswered Messages */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle flex flex-col justify-between">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Unanswered Messages
            </div>
            <div className="mt-2">
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{unansweredMessages}</div>
              <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium mt-1">Requires reply</div>
            </div>
          </div>

          {/* 4. Resolved Conversations */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle flex flex-col justify-between">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Resolved Conversations
            </div>
            <div className="mt-2">
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {resolvedConversations.toLocaleString()}
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium mt-1">
                {resolutionRate}% Rate
              </div>
            </div>
          </div>

          {/* 5. Average Response Time */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle flex flex-col justify-between">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Avg Response Time
            </div>
            <div className="mt-2">
              {(() => {
                const secs = reportsOverview?.metrics?.avgResponseSeconds?.value ?? null;
                const pct = reportsOverview?.metrics?.avgResponseSeconds?.changePct ?? null;
                const formatted =
                  secs === null
                    ? "—"
                    : secs < 60
                      ? `${secs}s`
                      : `${Math.floor(secs / 60)}m ${secs % 60}s`;
                return (
                  <>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{formatted}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
                      {secs === null
                        ? "No reply data yet"
                        : pct !== null
                          ? `${pct > 0 ? "+" : ""}${pct}% vs prior`
                          : "Calculated from replies"}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {/* 6. Active Channels */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle flex flex-col justify-between">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Active Channels
            </div>
            <div className="mt-2">
              <div className="text-2xl font-bold text-slate-900 dark:text-white">{activeChannelsCount}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
                {activeChannelsCount > 0
                  ? `${connectedChannels.length} total configured`
                  : "No channels connected"}
              </div>
            </div>
          </div>
        </div>

        {/* Charts Row: Activity Trend & Channel Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Area Chart of Inbound vs Resolved Traffic */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Conversation Traffic & Resolution</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Daily incoming customer inquiries compared against resolved threads
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  <span className="text-slate-600 dark:text-slate-300 font-medium">Incoming</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="text-slate-600 dark:text-slate-300 font-medium">Resolved</span>
                </div>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trafficChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorIncoming" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.4} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#111827",
                      color: "#e2e8f0",
                      borderRadius: "8px",
                      fontSize: "11px",
                      border: "1px solid #1f2937",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="incoming"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorIncoming)"
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    stroke="#10b981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorResolved)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right: Channel Breakdown Pie/Donut Chart (Gated by analytics.advanced) */}
          {advancedAnalytics.enabled ? (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle p-5 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Channel Volume Distribution</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Share of conversations per connected channel
              </p>
            </div>

            <div className="h-48 my-3 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={channelDistributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {channelDistributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any) => [`${value} chats`, "Volume"]}
                    contentStyle={{
                      backgroundColor: "#111827",
                      color: "#e2e8f0",
                      borderRadius: "8px",
                      fontSize: "11px",
                      border: "1px solid #1f2937",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              {channelDistributionData.map((item) => (
                <div key={item.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{item.name}</span>
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {totalConversations > 0 ? Math.round((item.value / totalConversations) * 100) : 0}%
                  </span>
                </div>
              ))}
            </div>
          </div>
          ) : (
            <LockedFeatureCard
              title="Channel Volume Distribution"
              description="Unlock multi-channel volume breakdowns, SLA analytics, and campaign attribution."
              requiredPlan={advancedAnalytics.requiredPlan}
              benefits={[
                "Channel-by-channel conversation share",
                "Agent SLA & response time leaderboards",
                "Campaign & broadcast conversion metrics",
              ]}
            />
          )}
        </div>

        {/* Lower Row: Recent Incoming Inquiries & Agent Performance */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Recent Inquiries List */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Customer Inquiries</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Latest incoming chats from WhatsApp, Instagram, Messenger, and Telegram
                </p>
              </div>

              <Link
                href="/inbox"
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-1"
              >
                <span>View all in Inbox</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {conversations.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No customer inquiries yet. Connect a channel to start receiving messages.
                </div>
              ) : (
                conversations.slice(0, 5).map((conv) => (
                <div
                  key={conv.id}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-lg px-2 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0 ring-1 ring-slate-200 dark:ring-slate-800">
                      {conv.customerName
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                          {conv.customerName}
                        </span>
                        <ChannelBadge channelType={conv.channelType} showLabel={false} size="sm" />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{conv.lastMessage}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div
                        className="text-[11px] text-slate-400 dark:text-slate-500 font-medium"
                        title={formatDateTime(conv.lastMessageTime)}
                      >
                        {formatMessageTimestamp(conv.lastMessageTime)}
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                        {conv.assignedToName || "Unassigned"}
                      </span>
                    </div>

                    <Link href={`/inbox`}>
                      <button className="px-2.5 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg border border-blue-200 dark:border-blue-800/70 transition-colors">
                        Reply
                      </button>
                    </Link>
                  </div>
                </div>
              ))
              )}
            </div>
          </div>

          {/* Connected Channels Health Card & Agent Status */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Channel Connections</h3>
                <Link
                  href="/channels"
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
                >
                  Manage →
                </Link>
              </div>

              <div className="space-y-3">
                {connectedChannels.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    No channels connected yet.
                  </div>
                ) : (
                  connectedChannels.map((chan) => (
                  <div
                    key={chan.id}
                    className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/60 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="shrink-0">
                        {chan.channelType === "whatsapp" && (
                          <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                        )}
                        {chan.channelType === "messenger" && (
                          <MessengerIcon className="w-4 h-4 text-[#0084FF]" />
                        )}
                        {chan.channelType === "instagram" && (
                          <InstagramIcon className="w-4 h-4 text-pink-600" />
                        )}
                        {chan.channelType === "telegram" && (
                          <TelegramIcon className="w-4 h-4 text-[#0088cc]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {chan.name}
                        </div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate font-mono">
                          {chan.identifier}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 border ${
                        chan.status === "connected"
                          ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800"
                          : "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800"
                      }`}
                    >
                      {chan.status === "connected" ? "Online" : "Disconnected"}
                    </span>
                  </div>
                  ))
                )}
              </div>
            </div>

            {/* Support Team Quick Glance */}
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-slate-900 dark:text-white">Support Team</span>
                <Link href="/team" className="text-blue-600 dark:text-blue-400 font-semibold hover:text-blue-700 dark:hover:text-blue-300">
                  {teamMembers.length} Agents
                </Link>
              </div>
              <div className="flex items-center -space-x-2">
                {teamMembers.map((m) => (
                  <div
                    key={m.id}
                    title={`${m.name} (${m.status})`}
                    className="w-7 h-7 rounded-full bg-slate-800 text-white flex items-center justify-center text-[10px] font-bold ring-2 ring-white dark:ring-slate-900"
                  >
                    {m.name[0]}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Central Subscription & Usage Summary */}
        <DashboardSubscriptionSummary />
        </>
        )}
      </div>

      {/* Recharge Modal */}
      <RechargeModal isOpen={showRecharge} onClose={() => setShowRecharge(false)} />
    </ClientLayout>
  );
}
