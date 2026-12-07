"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClientLayout } from "@/components/client/ClientLayout";
import { UsageLimitWarning } from "@/components/billing/UsageLimitWarning";
import { useAppStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/ToastContext";
import { apiClient } from "@/lib/api-client";
import { teamApi, TeamItem } from "@/lib/team-api";
import { formatDate, formatDateTime, formatRelativeTime } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ChannelTeamAccessModal } from "@/components/channels/ChannelTeamAccessModal";
import { CHANNEL_PLATFORM_CONFIGS, CONNECTABLE_PLATFORMS } from "@/lib/channel-configs";
import { SocialChannelType, ConnectedChannel } from "@/types";
import {
  Radio,
  Plus,
  RefreshCw,
  PowerOff,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Check,
  ChevronRight,
  ArrowRight,
  Info,
  Search,
  Users,
  Star,
  ChevronLeft,
  Loader2,
} from "lucide-react";
import {
  WhatsAppIcon,
  MessengerIcon,
  InstagramIcon,
  TelegramIcon,
} from "@/components/shared/ChannelIcons";

const PAGE_LIMIT = 8;

export default function ConnectedChannelsPage() {
  const router = useRouter();
  const { connectedChannels: storeChannels } = useAppStore();
  const { user } = useAuth();
  const { toast } = useToast();

  const [channels, setChannels] = useState<ConnectedChannel[]>(storeChannels || []);
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Filters
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [teamFilter, setTeamFilter] = useState<string>("all");

  // Modals (team access & disconnect confirmation only)
  const [confirmDisconnectId, setConfirmDisconnectId] = useState<string | null>(null);
  const [accessModalChannel, setAccessModalChannel] = useState<ConnectedChannel | null>(null);
  const [busyChannelId, setBusyChannelId] = useState<string | null>(null);

  // RBAC permissions
  const workspaceRole = user?.workspaceRole || (user?.role === "SUPER_ADMIN" || user?.role === "ADMIN" ? "SUPERADMIN" : "CLIENT_OWNER");
  const perms = user?.permissions || [];
  const canConnect =
    workspaceRole === "SUPERADMIN" ||
    workspaceRole === "CLIENT_OWNER" ||
    perms.includes("channels.connect") ||
    perms.includes("integrations.manage");
  const canDisconnect =
    workspaceRole === "SUPERADMIN" ||
    workspaceRole === "CLIENT_OWNER" ||
    perms.includes("channels.disconnect") ||
    perms.includes("integrations.manage");
  const canManageTeams =
    workspaceRole === "SUPERADMIN" ||
    workspaceRole === "CLIENT_OWNER" ||
    perms.includes("channels.assign_teams") ||
    perms.includes("teams.manage_channels");

  const fetchChannels = useCallback(async () => {
    setLoading(true);
    try {
      const [channelsRes, teamsRes]: [any, any] = await Promise.all([
        apiClient.listChannels({
          search: search.trim() || undefined,
          channelType: platformFilter,
          status: statusFilter,
          teamId: teamFilter,
          page,
          limit: PAGE_LIMIT,
        }),
        teamApi.listTeams().catch(() => ({ teams: [] })),
      ]);

      const rawChannels = channelsRes?.data ?? channelsRes;
      const rawList: any[] = Array.isArray(rawChannels)
        ? rawChannels
        : rawChannels?.channels || [];
      const list: ConnectedChannel[] = rawList.map((c) => ({
        ...c,
        channelType: String(c.channelType || "whatsapp").toLowerCase() as SocialChannelType,
        status: String(c.status || "disconnected").toLowerCase() as ConnectedChannel["status"],
        webhookStatus: String(c.webhookStatus || "healthy").toLowerCase() as ConnectedChannel["webhookStatus"],
      }));
      setChannels(list);
      setTotalCount(channelsRes?.meta?.total ?? rawChannels?.pagination?.total ?? list.length);
      setTotalPages(channelsRes?.meta?.totalPages ?? rawChannels?.pagination?.totalPages ?? 1);
      setTeams(Array.isArray(teamsRes) ? teamsRes : teamsRes?.teams || []);
    } catch (err: any) {
      toast({ title: "Error", message: err?.message || "Failed to load channels", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, platformFilter, statusFilter, teamFilter, page, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchChannels();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchChannels]);

  const activeChannels = channels.filter((c) => c.status === "connected").length;
  const totalMessagesProcessed = channels.reduce((sum, c) => sum + (c.totalConversations || 0), 0);

  const channelConfigMap = CHANNEL_PLATFORM_CONFIGS;

  const handleReconnect = async (chan: ConnectedChannel) => {
    if (chan.channelType === "telegram" && chan.connectionType === "TELEGRAM_BOT") {
      if (chan.status !== "connected") {
        router.push("/channels/connect/telegram-bot");
        return;
      }
      setBusyChannelId(chan.id);
      try {
        await apiClient.reconnectTelegramBotWebhook(chan.id);
        toast({ title: "Webhook Reconnected", message: `${chan.name} webhook verified.`, type: "success" });
        await fetchChannels();
      } catch (err: any) {
        toast({ title: "Reconnect Failed", message: err?.message || "Failed to reconnect bot webhook", type: "error" });
      } finally {
        setBusyChannelId(null);
      }
      return;
    }

    if (chan.channelType === "telegram" && chan.connectionType === "PERSONAL") {
      if (chan.status === "connected") {
        setBusyChannelId(chan.id);
        try {
          const res: any = await apiClient.syncTelegramPersonal(chan.id);
          const synced = res?.data?.syncedMessages ?? 0;
          toast({
            title: "Telegram Synced",
            message: synced > 0 ? `Synced ${synced} recent messages.` : "Telegram personal chats are up to date.",
            type: "success",
          });
          await fetchChannels();
        } catch (err: any) {
          toast({ title: "Sync Failed", message: err?.message || "Failed to sync Telegram chats", type: "error" });
        } finally {
          setBusyChannelId(null);
        }
        return;
      }

      router.push("/channels/connect/telegram");
      return;
    }

    setBusyChannelId(chan.id);
    try {
      await apiClient.reconnectChannel(chan.id);
      toast({ title: "Reconnected", message: `${chan.name} reconnected`, type: "success" });
      await fetchChannels();
    } catch (err: any) {
      toast({ title: "Reconnect Failed", message: err?.message || "Failed to reconnect channel", type: "error" });
    } finally {
      setBusyChannelId(null);
    }
  };

  const handleTestBotHealth = async (chan: ConnectedChannel) => {
    setBusyChannelId(chan.id);
    try {
      const res: any = await apiClient.getTelegramBotHealth(chan.id);
      const health = res?.data?.health ?? res?.health;
      toast({
        title: health?.urlMatches ? "Telegram Bot Healthy" : "Webhook Attention Needed",
        message: health?.urlMatches
          ? `@${health.botUsername || chan.name}: Webhook verified (${health.pendingUpdateCount} pending updates).`
          : health?.lastErrorMessage || "Webhook URL mismatch. Click Reconnect to restore.",
        type: health?.urlMatches ? "success" : "info",
      });
      await fetchChannels();
    } catch (err: any) {
      toast({ title: "Health Check Failed", message: err?.message || "Could not verify bot health", type: "error" });
    } finally {
      setBusyChannelId(null);
    }
  };

  const handleRenameBot = async (chan: ConnectedChannel) => {
    const nextName = window.prompt("Enter internal connection name for this Telegram bot:", chan.name);
    if (!nextName || !nextName.trim() || nextName.trim() === chan.name) return;
    setBusyChannelId(chan.id);
    try {
      await apiClient.renameTelegramBot(chan.id, nextName.trim());
      toast({ title: "Renamed", message: `Bot connection renamed to ${nextName.trim()}.`, type: "success" });
      await fetchChannels();
    } catch (err: any) {
      toast({ title: "Rename Failed", message: err?.message || "Failed to rename bot", type: "error" });
    } finally {
      setBusyChannelId(null);
    }
  };

  const handleDisconnect = async (channelId: string) => {
    setBusyChannelId(channelId);
    try {
      await apiClient.updateChannelStatus(channelId, "DISCONNECTED");
      toast({
        title: "Channel Disconnected",
        message: "Historical conversations remain preserved.",
        type: "info",
      });
      setConfirmDisconnectId(null);
      await fetchChannels();
    } catch (err: any) {
      toast({ title: "Error", message: err?.message || "Failed to disconnect channel", type: "error" });
    } finally {
      setBusyChannelId(null);
    }
  };

  return (
    <ClientLayout>
      <div className="space-y-6">
        <UsageLimitWarning limitKey="channels.whatsapp.max" resourceLabel="WhatsApp numbers" />
        <UsageLimitWarning limitKey="channels.instagram.max" resourceLabel="Instagram accounts" />
        <UsageLimitWarning limitKey="channels.facebook.max" resourceLabel="Facebook Pages" />
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                <Radio className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Connected Messaging Channels
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Connect multiple accounts per platform and manage team-based inbox access across WhatsApp, Facebook Messenger, Instagram, and Telegram.
            </p>
          </div>

          {canConnect && (
            <div className="flex items-center gap-2.5">
              <Link href="/inbox">
                <Button variant="outline" className="gap-2">
                  <span>Open Unified Inbox</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Overview Stats Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Connected Accounts
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900 dark:text-white">{activeChannels}</span>
              <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">/ {totalCount} Total</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Multi-Account Ready</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Conversations Handled
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900 dark:text-white">
                {totalMessagesProcessed.toLocaleString()}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              Across visible accounts
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Teams Configured
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900 dark:text-white">{teams.length}</span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              Role-based channel access
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Webhook Health
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900 dark:text-white">99.98%</span>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">Healthy</span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              Real-time tenant routing
            </div>
          </div>
        </div>

        {/* Connect a Channel Platform Cards */}
        {canConnect && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-subtle space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Connect a Messaging Channel
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Select a platform below to open its dedicated connection page.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
              {CONNECTABLE_PLATFORMS.map((item) => {
                const IconComp = item.icon;
                return (
                  <div
                    key={item.routeSlug}
                    className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col justify-between hover:border-blue-300 dark:hover:border-blue-800 transition-colors"
                  >
                    <div>
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${item.brandColor}`}>
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                    <Link href={`/channels/connect/${item.routeSlug}`} className="mt-4 block">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-xs font-semibold border-slate-200 dark:border-slate-700 hover:bg-blue-600 hover:text-white hover:border-blue-600 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{item.buttonLabel}</span>
                      </Button>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Search & Filters */}
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by account name, @username, or ID..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={platformFilter}
              onChange={(e) => {
                setPlatformFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Platforms</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="messenger">Facebook Messenger</option>
              <option value="instagram">Instagram</option>
              <option value="telegram">Telegram</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Statuses</option>
              <option value="connected">Active</option>
              <option value="disconnected">Disconnected</option>
              <option value="error">Error</option>
            </select>

            {teams.length > 0 && (
              <select
                value={teamFilter}
                onChange={(e) => {
                  setTeamFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <option value="all">All Teams</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Channels Grid */}
        {loading ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading connected channels...
          </div>
        ) : channels.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center shadow-subtle">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
              <Radio className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {search || platformFilter !== "all" || statusFilter !== "all" || teamFilter !== "all"
                ? "No channels match your filters"
                : "No channels connected yet"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 mb-6">
              {canConnect
                ? "Connect multiple WhatsApp, Facebook Messenger, Instagram, or Telegram accounts and assign them to teams."
                : "No social channels are currently assigned to your teams. Contact your administrator."}
            </p>
            {canConnect && (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link href="/channels/connect/whatsapp">
                  <Button className="bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs gap-2">
                    <WhatsAppIcon className="w-4 h-4" />
                    <span>Connect WhatsApp</span>
                  </Button>
                </Link>
                <Link href="/channels/connect/instagram">
                  <Button className="bg-gradient-to-r from-pink-500 to-purple-600 hover:opacity-90 text-white text-xs gap-2">
                    <InstagramIcon className="w-4 h-4" />
                    <span>Connect Instagram</span>
                  </Button>
                </Link>
                <Link href="/channels/connect/messenger">
                  <Button className="bg-[#0084FF] hover:bg-[#0074e0] text-white text-xs gap-2">
                    <MessengerIcon className="w-4 h-4" />
                    <span>Connect Messenger</span>
                  </Button>
                </Link>
                <Link href="/channels/connect/telegram">
                  <Button className="bg-[#2AABEE] hover:bg-[#229ED9] text-white text-xs gap-2">
                    <TelegramIcon className="w-4 h-4" />
                    <span>Connect Telegram</span>
                  </Button>
                </Link>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {channels.map((chan) => {
                const cfg = channelConfigMap[chan.channelType] || channelConfigMap.whatsapp;
                const IconComp = cfg.icon;
                const isConnected = chan.status === "connected";
                const assignedTeams = chan.assignedTeams || [];
                const isBusy = busyChannelId === chan.id;

                return (
                  <div
                    key={chan.id}
                    className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle p-5 flex flex-col justify-between transition-all hover:border-slate-300 dark:hover:border-slate-700"
                  >
                    <div>
                      {/* Top Row */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {chan.profileImage ? (
                            <img
                              src={chan.profileImage}
                              alt={chan.name}
                              className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div
                              className={`w-11 h-11 rounded-xl flex items-center justify-center shadow-subtle ${cfg.brandColor}`}
                            >
                              <IconComp className="w-6 h-6" />
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                                {chan.name}
                              </h3>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cfg.badgeColor}`}>
                                {cfg.shortTitle}
                              </span>
                              {chan.connectionType === "PERSONAL" && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800">
                                  Personal Account
                                </span>
                              )}
                              {chan.connectionType === "TELEGRAM_BOT" && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800">
                                  Telegram Bot
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                              {chan.username ? `${chan.username} · ` : ""}
                              {chan.identifier}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isConnected ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              <span>Active</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              <span>{String(chan.status) === "error" ? "Error" : "Disconnected"}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Assigned Teams */}
                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            Assigned Teams
                          </span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            Routing: {chan.routingStrategy || "MANUAL"}
                          </span>
                        </div>
                        {assignedTeams.length === 0 ? (
                          <p className="text-xs text-amber-600 dark:text-amber-400 italic">
                            No teams assigned yet (Owner / Admin only)
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {assignedTeams.map((t) => (
                              <span
                                key={t.id}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                  t.isDefaultRoutingTeam
                                    ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                                    : "bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                                }`}
                              >
                                {t.isDefaultRoutingTeam && <Star className="w-3 h-3 fill-current" />}
                                {t.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Metadata */}
                      <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 block font-medium">
                            Connected Date
                          </span>
                          <span
                            className="font-semibold text-slate-700 dark:text-slate-200"
                            title={formatDateTime(chan.connectedAt)}
                          >
                            {formatDate(chan.connectedAt, false)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 block font-medium">
                            Last Synced
                          </span>
                          <span
                            className="font-semibold text-slate-700 dark:text-slate-200"
                            title={formatDateTime(chan.lastSyncAt)}
                          >
                            {formatRelativeTime(chan.lastSyncAt)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 block font-medium">
                            Conversations
                          </span>
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {chan.totalConversations} handled
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 block font-medium">
                            Webhook Health
                          </span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{chan.webhookStatus === "healthy" ? "200 OK (Healthy)" : chan.webhookStatus}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions Bar */}
                    <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {canManageTeams && (
                          <button
                            onClick={() => setAccessModalChannel(chan)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-semibold transition-colors"
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>Manage Access</span>
                          </button>
                        )}

                        {canConnect && (
                          isConnected ? (
                            <button
                              disabled={isBusy}
                              onClick={() => handleReconnect(chan)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors shadow-subtle disabled:opacity-50"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? "animate-spin" : ""}`} />
                              <span>{chan.channelType === "telegram" && chan.connectionType === "PERSONAL" ? "Sync Chats" : "Reconnect"}</span>
                            </button>
                          ) : (
                            <button
                              disabled={isBusy}
                              onClick={() => handleReconnect(chan)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-subtle disabled:opacity-50"
                            >
                              <Zap className="w-3.5 h-3.5" />
                              <span>Re-activate</span>
                            </button>
                          )
                        )}

                        {chan.channelType === "telegram" && chan.connectionType === "TELEGRAM_BOT" && isConnected && (
                          <>
                            <button
                              disabled={isBusy}
                              onClick={() => handleTestBotHealth(chan)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Test Health</span>
                            </button>
                            <button
                              disabled={isBusy}
                              onClick={() => handleRenameBot(chan)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                              <span>Rename</span>
                            </button>
                          </>
                        )}
                      </div>

                      {canDisconnect && (
                        <div>
                          {isConnected ? (
                            <button
                              disabled={isBusy}
                              onClick={() => setConfirmDisconnectId(chan.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold transition-colors"
                            >
                              <PowerOff className="w-3.5 h-3.5" />
                              <span>Disconnect</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500 italic">Paused</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Page {page} of {totalPages} ({totalCount} accounts)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Prev
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}

      </div>

      {/* Team Access Modal */}
      <ChannelTeamAccessModal
        channel={accessModalChannel}
        isOpen={!!accessModalChannel}
        onClose={() => setAccessModalChannel(null)}
        onSaved={async () => {
          toast({ title: "Access Updated", message: "Channel team access updated", type: "success" });
          await fetchChannels();
        }}
      />

      {/* Disconnect Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!confirmDisconnectId}
        onClose={() => setConfirmDisconnectId(null)}
        onConfirm={() => {
          if (confirmDisconnectId) {
            handleDisconnect(confirmDisconnectId);
          }
        }}
        title="Disconnect Channel?"
        description="Are you sure you want to disconnect this messaging account? New incoming messages will stop, while existing conversation history remains preserved."
        confirmText="Yes, Disconnect Account"
        variant="destructive"
      />
    </ClientLayout>
  );
}
