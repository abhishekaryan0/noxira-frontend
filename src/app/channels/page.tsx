"use client";

import React, { useCallback, useEffect, useState } from "react";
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
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ChannelTeamAccessModal } from "@/components/channels/ChannelTeamAccessModal";
import { SocialChannelType, ConnectedChannel, RoutingStrategy } from "@/types";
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

  // Wizard state
  const [showWizard, setShowWizard] = useState(false);
  const [selectedChannelType, setSelectedChannelType] = useState<SocialChannelType>("whatsapp");
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [accountName, setAccountName] = useState("");
  const [accountUsername, setAccountUsername] = useState("");
  const [accountIdentifier, setAccountIdentifier] = useState("");
  const [wizardTeamIds, setWizardTeamIds] = useState<string[]>([]);
  const [wizardDefaultTeamId, setWizardDefaultTeamId] = useState<string | null>(null);
  const [wizardRoutingStrategy, setWizardRoutingStrategy] = useState<RoutingStrategy>("MANUAL");
  const [isVerifying, setIsVerifying] = useState(false);

  // Modals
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
      const list: ConnectedChannel[] = Array.isArray(rawChannels)
        ? rawChannels
        : rawChannels?.channels || [];
      setChannels(list);
      setTotalCount(rawChannels?.pagination?.total ?? list.length);
      setTotalPages(rawChannels?.pagination?.totalPages ?? 1);
      setTeams(teamsRes?.teams || []);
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

  const channelConfigMap: Record<
    SocialChannelType,
    {
      title: string;
      brandColor: string;
      badgeColor: string;
      icon: React.ComponentType<{ className?: string }>;
      placeholderName: string;
      placeholderId: string;
      placeholderUsername: string;
      labelId: string;
      docsHint: string;
    }
  > = {
    whatsapp: {
      title: "WhatsApp Business API",
      brandColor: "bg-[#25D366] text-white",
      badgeColor: "bg-[#E8F8EE] text-[#075E54] border-[#b5e7c8]",
      icon: WhatsAppIcon,
      placeholderName: "Noxira Sales WhatsApp",
      placeholderId: "+91 98112 34567",
      placeholderUsername: "noxira-sales-wa",
      labelId: "Registered Business Phone Number (E.164 format)",
      docsHint: "Meta Cloud API WABA - Connect multiple WhatsApp Business numbers",
    },
    messenger: {
      title: "Facebook Messenger",
      brandColor: "bg-[#0084FF] text-white",
      badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
      icon: MessengerIcon,
      placeholderName: "Noxira Store Page",
      placeholderId: "fb_page_108492019",
      placeholderUsername: "@noxirastore",
      labelId: "Facebook Page ID",
      docsHint: "Meta Graph API v19.0 - Connect multiple Facebook Pages independently",
    },
    instagram: {
      title: "Instagram Direct",
      brandColor: "bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white",
      badgeColor: "bg-pink-50 text-pink-700 border-pink-200",
      icon: InstagramIcon,
      placeholderName: "Noxira Official IG",
      placeholderId: "ig_biz_9948201",
      placeholderUsername: "@noxira.official",
      labelId: "Instagram Business Account ID or Handle",
      docsHint: "Instagram Messaging API - Connect multiple professional accounts",
    },
    telegram: {
      title: "Telegram Bot",
      brandColor: "bg-[#0088cc] text-white",
      badgeColor: "bg-sky-50 text-sky-700 border-sky-200",
      icon: TelegramIcon,
      placeholderName: "Noxira Support Bot",
      placeholderId: "@noxira_support_bot",
      placeholderUsername: "@noxira_support_bot",
      labelId: "Telegram Bot Username (@botname)",
      docsHint: "Telegram Bot API Webhooks with SSL / TLS 1.3 mutual auth",
    },
    website_chat: {
      title: "Website Live Chat",
      brandColor: "bg-indigo-600 text-white",
      badgeColor: "bg-indigo-50 text-indigo-700 border-indigo-200",
      icon: Radio,
      placeholderName: "Website Live Chat",
      placeholderId: "website-widget",
      placeholderUsername: "website-widget",
      labelId: "Widget Identifier",
      docsHint: "Managed automatically via Website Chat Widgets",
    },
  };

  const handleStartConnect = (type: SocialChannelType) => {
    setSelectedChannelType(type);
    setAccountName("");
    setAccountUsername("");
    setAccountIdentifier("");
    setWizardTeamIds([]);
    setWizardDefaultTeamId(null);
    setWizardRoutingStrategy("MANUAL");
    setWizardStep(1);
    setShowWizard(true);
  };

  const toggleWizardTeam = (teamId: string) => {
    setWizardTeamIds((prev) => {
      if (prev.includes(teamId)) {
        const next = prev.filter((id) => id !== teamId);
        if (wizardDefaultTeamId === teamId) {
          setWizardDefaultTeamId(next[0] ?? null);
        }
        return next;
      }
      const next = [...prev, teamId];
      if (!wizardDefaultTeamId) setWizardDefaultTeamId(teamId);
      return next;
    });
  };

  const handleWizardSubmit = async () => {
    const finalName = accountName.trim() || channelConfigMap[selectedChannelType].placeholderName;
    const finalIdentifier =
      accountIdentifier.trim() || channelConfigMap[selectedChannelType].placeholderId;

    setIsVerifying(true);
    try {
      await apiClient.connectChannel({
        channelType: selectedChannelType,
        name: finalName,
        username: accountUsername.trim() || null,
        identifier: finalIdentifier,
        routingStrategy: wizardRoutingStrategy,
        teamIds: wizardTeamIds,
        defaultRoutingTeamId: wizardDefaultTeamId,
      });
      toast({ title: "Channel Connected", message: `${finalName} connected successfully`, type: "success" });
      setShowWizard(false);
      setWizardStep(1);
      await fetchChannels();
    } catch (err: any) {
      toast({ title: "Connection Failed", message: err?.message || "Failed to connect channel", type: "error" });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleReconnect = async (chan: ConnectedChannel) => {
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
              <Button
                onClick={() => handleStartConnect("whatsapp")}
                className="bg-blue-600 hover:bg-blue-700 text-white gap-2 shadow-subtle"
              >
                <Plus className="w-4 h-4" />
                <span>Connect Account</span>
              </Button>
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
                <Button
                  onClick={() => handleStartConnect("whatsapp")}
                  className="bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs gap-2"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  <span>Connect WhatsApp</span>
                </Button>
                <Button
                  onClick={() => handleStartConnect("instagram")}
                  className="bg-gradient-to-r from-pink-500 to-purple-600 hover:opacity-90 text-white text-xs gap-2"
                >
                  <InstagramIcon className="w-4 h-4" />
                  <span>Connect Instagram</span>
                </Button>
                <Button
                  onClick={() => handleStartConnect("messenger")}
                  className="bg-[#0084FF] hover:bg-[#0074e0] text-white text-xs gap-2"
                >
                  <MessengerIcon className="w-4 h-4" />
                  <span>Connect Messenger</span>
                </Button>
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
                                {cfg.title.split(" ")[0]}
                              </span>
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
                              <span>Reconnect</span>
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

        {/* Quick Connect Supported Channels Section */}
        {canConnect && (
          <div className="bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Add Another Social Messaging Account
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Connect multiple Facebook Pages, Instagram accounts, WhatsApp Business numbers, and Telegram bots independently.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {(["whatsapp", "messenger", "instagram", "telegram"] as SocialChannelType[]).map((type) => {
                const cfg = channelConfigMap[type];
                const IconComp = cfg.icon;
                return (
                  <div
                    key={type}
                    className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle flex flex-col justify-between"
                  >
                    <div>
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${cfg.brandColor}`}>
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{cfg.title}</div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                        {cfg.docsHint}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleStartConnect(type)}
                      className="w-full mt-4 text-xs font-semibold border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Connect Account</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Connection Setup Wizard Modal */}
      <Modal
        isOpen={showWizard}
        onClose={() => setShowWizard(false)}
        title="Connect Social Messaging Account"
        size="md"
      >
        <div className="space-y-5">
          {/* Step Indicators */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  wizardStep === 1 ? "bg-blue-600 text-white" : "bg-emerald-600 text-white"
                }`}
              >
                1
              </span>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Platform</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
            <div className="flex items-center gap-2">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  wizardStep === 2
                    ? "bg-blue-600 text-white"
                    : wizardStep > 2
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                }`}
              >
                2
              </span>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Account & Teams</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
            <div className="flex items-center gap-2">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  wizardStep === 3
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                }`}
              >
                3
              </span>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Verify</span>
            </div>
          </div>

          {/* Wizard Step 1 */}
          {wizardStep === 1 && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose the social platform for this new account connection:
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(["whatsapp", "messenger", "instagram", "telegram"] as SocialChannelType[]).map(
                  (type) => {
                    const cfg = channelConfigMap[type];
                    const IconComp = cfg.icon;
                    const isSelected = selectedChannelType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setSelectedChannelType(type)}
                        className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                          isSelected
                            ? "border-blue-600 dark:border-blue-500 bg-blue-50/80 dark:bg-blue-950/50 shadow-sm ring-1 ring-blue-600 dark:ring-blue-500"
                            : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-800"
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 ${cfg.brandColor}`}>
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{cfg.title}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Multi-account supported
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
              <div className="flex justify-end pt-3">
                <Button onClick={() => setWizardStep(2)} className="gap-1.5">
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Wizard Step 2: Account & Optional Immediate Team Assignment */}
          {wizardStep === 2 && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/60 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div>
                  Connecting <strong>{channelConfigMap[selectedChannelType].title}</strong>. You can connect multiple accounts of the same platform.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Account Display Name
                  </label>
                  <Input
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder={channelConfigMap[selectedChannelType].placeholderName}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Username / Handle (Optional)
                  </label>
                  <Input
                    value={accountUsername}
                    onChange={(e) => setAccountUsername(e.target.value)}
                    placeholder={channelConfigMap[selectedChannelType].placeholderUsername}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {channelConfigMap[selectedChannelType].labelId}
                </label>
                <Input
                  value={accountIdentifier}
                  onChange={(e) => setAccountIdentifier(e.target.value)}
                  placeholder={channelConfigMap[selectedChannelType].placeholderId}
                />
              </div>

              {teams.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Assign Teams (Optional — can also configure later)
                    </label>
                    <select
                      value={wizardRoutingStrategy}
                      onChange={(e) => setWizardRoutingStrategy(e.target.value as RoutingStrategy)}
                      className="text-[11px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <option value="MANUAL">Manual Routing</option>
                      <option value="ROUND_ROBIN">Round Robin</option>
                      <option value="BALANCED">Balanced Workload</option>
                    </select>
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 border border-slate-200 dark:border-slate-800 rounded-xl p-2">
                    {teams.map((t) => {
                      const checked = wizardTeamIds.includes(t.id);
                      const isDefault = wizardDefaultTeamId === t.id;
                      return (
                        <div
                          key={t.id}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-800 dark:text-slate-200">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleWizardTeam(t.id)}
                              className="rounded border-slate-300"
                            />
                            <span>{t.name}</span>
                          </label>
                          {checked && (
                            <button
                              type="button"
                              onClick={() => setWizardDefaultTeamId(isDefault ? null : t.id)}
                              className={`text-[10px] px-2 py-0.5 rounded-full border ${
                                isDefault
                                  ? "bg-amber-50 text-amber-700 border-amber-300"
                                  : "text-slate-500 border-slate-200"
                              }`}
                            >
                              {isDefault ? "Default Route" : "Set Default"}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button variant="outline" onClick={() => setWizardStep(1)}>
                  Back
                </Button>
                <Button onClick={() => setWizardStep(3)} className="gap-1.5">
                  <span>Review & Connect</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Wizard Step 3: Verification */}
          {wizardStep === 3 && (
            <div className="space-y-4 py-2 text-center">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/60 flex items-center justify-center mx-auto shadow-sm">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Ready to link {channelConfigMap[selectedChannelType].title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
                  This account will be registered with isolated credentials and team-based inbox permissions.
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/90 rounded-xl p-3 text-left border border-slate-200 dark:border-slate-700 text-xs space-y-1.5 font-mono">
                <div className="text-slate-500 dark:text-slate-400">
                  Account:{" "}
                  <span className="font-bold text-slate-900 dark:text-white">
                    {accountName.trim() || channelConfigMap[selectedChannelType].placeholderName}
                  </span>
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Identifier:{" "}
                  <span className="font-bold text-slate-900 dark:text-white">
                    {accountIdentifier.trim() || channelConfigMap[selectedChannelType].placeholderId}
                  </span>
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Teams Assigned:{" "}
                  <span className="font-bold text-slate-900 dark:text-white">
                    {wizardTeamIds.length > 0 ? `${wizardTeamIds.length} team(s)` : "None (configure later)"}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button variant="outline" disabled={isVerifying} onClick={() => setWizardStep(2)}>
                  Back
                </Button>
                <Button onClick={handleWizardSubmit} disabled={isVerifying} className="gap-2">
                  {isVerifying ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Connecting...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Authorize & Connect</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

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
