"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { useFeatureAccess } from "@/lib/entitlement-context";
import { LockedFeaturePage } from "@/components/billing/LockedFeaturePage";
import { LockedFeatureCard } from "@/components/billing/LockedFeatureCard";
import { exportToCSV, formatDate, formatDateRange, formatINR, formatNumber } from "@/lib/utils";
import { StatCard } from "@/components/shared/StatCard";
import { ChartCard } from "@/components/shared/ChartCard";
import { DataTable, Column } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { DateRangePicker, DateFilterOption } from "@/components/shared/DateRangePicker";
import {
  ReportKpiSkeletonGrid,
  ReportChartSkeleton,
  ReportEmptyState,
  ReportErrorState,
} from "@/components/client/reports/ReportStates";
import {
  reportsApi,
  ReportGroupBy,
  ReportOverviewResponse,
  MessageActivityResponse,
  ConversationsReportResponse,
  ChannelsReportResponse,
  CampaignsReportResponse,
  AgentsReportResponse,
  ContactsEngagementResponse,
  MessageActivityRow,
  CampaignReportRow,
  AgentPerformanceRow,
} from "@/lib/reports-api";
import type { ServerPaginationMeta } from "@/hooks/useServerTable";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  Download,
  RefreshCw,
  MessageSquare,
  ArrowDownLeft,
  ArrowUpRight,
  MessagesSquare,
  CheckCircle2,
  Clock,
  Users,
  Send,
  AlertCircle,
} from "lucide-react";

type TableTab = "activity" | "campaigns" | "agents";

const CONVERSATION_COLORS: Record<string, string> = {
  OPEN: "#2563eb",
  UNREAD: "#f59e0b",
  RESOLVED: "#10b981",
};

const TOOLTIP_STYLE = {
  backgroundColor: "#0f172a",
  borderRadius: "8px",
  color: "#f8fafc",
  fontSize: "12px",
  border: "1px solid #1e293b",
};

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return "—";
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

function formatDelta(pct: number | null, invertGood = false): {
  change?: string;
  trend?: "up" | "down" | "neutral";
} {
  if (pct === null || pct === undefined) return {};
  if (pct === 0) return { change: "0.0%", trend: "neutral" };
  const sign = pct > 0 ? "+" : "";
  const isUp = pct > 0;
  const trend: "up" | "down" = invertGood ? (isUp ? "down" : "up") : isUp ? "up" : "down";
  return { change: `${sign}${pct}%`, trend };
}

const DEFAULT_PAGINATION: ServerPaginationMeta = {
  page: 1,
  limit: 10,
  totalRecords: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

export default function ReportsPage() {
  const { activeCustomer } = useAppStore();
  const basicAnalytics = useFeatureAccess("analytics.basic");
  const advancedAnalytics = useFeatureAccess("analytics.advanced");
  const customerId = activeCustomer?.id;

  // Shared Date & Channel Filters
  const [datePreset, setDatePreset] = useState<DateFilterOption>("30d");
  const [customFrom, setCustomFrom] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return d.toISOString().slice(0, 10);
  });
  const [customTo, setCustomTo] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [groupBy, setGroupBy] = useState<ReportGroupBy>("day");
  const [refreshTick, setRefreshTick] = useState(0);

  // Analytics sections state
  const [overview, setOverview] = useState<ReportOverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [activityData, setActivityData] = useState<MessageActivityResponse | null>(null);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);

  const [convData, setConvData] = useState<ConversationsReportResponse | null>(null);
  const [convLoading, setConvLoading] = useState(true);
  const [convError, setConvError] = useState<string | null>(null);

  const [channelsData, setChannelsData] = useState<ChannelsReportResponse | null>(null);
  const [channelsLoading, setChannelsLoading] = useState(true);
  const [channelsError, setChannelsError] = useState<string | null>(null);

  const [campaignsData, setCampaignsData] = useState<CampaignsReportResponse | null>(null);
  const [campaignsLoading, setCampaignsLoading] = useState(true);
  const [campaignsError, setCampaignsError] = useState<string | null>(null);

  const [contactsData, setContactsData] = useState<ContactsEngagementResponse | null>(null);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [contactsError, setContactsError] = useState<string | null>(null);

  const [agentsData, setAgentsData] = useState<AgentsReportResponse | null>(null);
  const [agentsLoading, setAgentsLoading] = useState(true);
  const [agentsError, setAgentsError] = useState<string | null>(null);

  // Detailed table controls
  const [activeTab, setActiveTab] = useState<TableTab>("activity");
  const [tablePage, setTablePage] = useState(1);
  const [tableLimit, setTableLimit] = useState(10);
  const [tableSearchInput, setTableSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [tableSortBy, setTableSortBy] = useState<string>("date");
  const [tableSortOrder, setTableSortOrder] = useState<"asc" | "desc">("desc");
  const [campaignStatusFilter, setCampaignStatusFilter] = useState("all");

  // Debounce table search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(tableSearchInput);
      setTablePage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [tableSearchInput]);

  // Reset table paging/sorting when switching tabs
  const handleTabChange = (tab: TableTab) => {
    setActiveTab(tab);
    setTablePage(1);
    setTableSearchInput("");
    setDebouncedSearch("");
    if (tab === "activity") {
      setTableSortBy("date");
      setTableSortOrder("desc");
    } else if (tab === "campaigns") {
      setTableSortBy("createdAt");
      setTableSortOrder("desc");
    } else {
      setTableSortBy("assignedConversations");
      setTableSortOrder("desc");
    }
  };

  const isCustomValid =
    datePreset !== "custom" ||
    (Boolean(customFrom) && Boolean(customTo) && customFrom <= customTo);

  const baseParams = useMemo(
    () => ({
      preset: datePreset,
      dateFrom: datePreset === "custom" ? customFrom : undefined,
      dateTo: datePreset === "custom" ? customTo : undefined,
      channel: channelFilter,
      groupBy,
      customerId,
    }),
    [datePreset, customFrom, customTo, channelFilter, groupBy, customerId],
  );

  // Reset table page when global filters change
  useEffect(() => {
    setTablePage(1);
  }, [datePreset, customFrom, customTo, channelFilter]);

  // Fetch Overview, Conversations, Channels, Contacts
  const fetchCoreReports = useCallback(() => {
    if (!customerId || !isCustomValid) return;
    const ac = new AbortController();

    setOverviewLoading(true);
    setOverviewError(null);
    reportsApi
      .getOverview(baseParams, ac.signal)
      .then(setOverview)
      .catch((e) => {
        if (e.name !== "AbortError") setOverviewError(e.message || "Failed to load overview");
      })
      .finally(() => {
        if (!ac.signal.aborted) setOverviewLoading(false);
      });

    setConvLoading(true);
    setConvError(null);
    reportsApi
      .getConversations(baseParams, ac.signal)
      .then(setConvData)
      .catch((e) => {
        if (e.name !== "AbortError") setConvError(e.message || "Failed to load conversations");
      })
      .finally(() => {
        if (!ac.signal.aborted) setConvLoading(false);
      });

    if (!advancedAnalytics.enabled) {
      setChannelsLoading(false);
      setContactsLoading(false);
      return () => ac.abort();
    }

    setChannelsLoading(true);
    setChannelsError(null);
    reportsApi
      .getChannels(baseParams, ac.signal)
      .then(setChannelsData)
      .catch((e) => {
        if (e.name !== "AbortError") setChannelsError(e.message || "Failed to load channels");
      })
      .finally(() => {
        if (!ac.signal.aborted) setChannelsLoading(false);
      });

    setContactsLoading(true);
    setContactsError(null);
    reportsApi
      .getContactsEngagement(baseParams, ac.signal)
      .then(setContactsData)
      .catch((e) => {
        if (e.name !== "AbortError") setContactsError(e.message || "Failed to load contacts");
      })
      .finally(() => {
        if (!ac.signal.aborted) setContactsLoading(false);
      });

    return () => ac.abort();
  }, [customerId, isCustomValid, baseParams]);

  useEffect(() => {
    const cleanup = fetchCoreReports();
    return cleanup;
  }, [fetchCoreReports, refreshTick]);

  // Fetch Message Activity (chart + table)
  const activityAbortRef = useRef<AbortController | null>(null);
  const fetchActivity = useCallback(() => {
    if (!customerId || !isCustomValid) return;
    activityAbortRef.current?.abort();
    const ac = new AbortController();
    activityAbortRef.current = ac;

    setActivityLoading(true);
    setActivityError(null);
    reportsApi
      .getMessageActivity(
        {
          ...baseParams,
          page: activeTab === "activity" ? tablePage : 1,
          limit: activeTab === "activity" ? tableLimit : 10,
          search: activeTab === "activity" ? debouncedSearch : undefined,
          sortBy: activeTab === "activity" ? tableSortBy : "date",
          sortOrder: activeTab === "activity" ? tableSortOrder : "desc",
        },
        ac.signal,
      )
      .then(setActivityData)
      .catch((e) => {
        if (e.name !== "AbortError") setActivityError(e.message || "Failed to load message activity");
      })
      .finally(() => {
        if (!ac.signal.aborted) setActivityLoading(false);
      });
  }, [customerId, isCustomValid, baseParams, activeTab, tablePage, tableLimit, debouncedSearch, tableSortBy, tableSortOrder]);

  useEffect(() => {
    fetchActivity();
    return () => activityAbortRef.current?.abort();
  }, [fetchActivity, refreshTick]);

  // Fetch Campaign Performance (chart + table)
  const campaignsAbortRef = useRef<AbortController | null>(null);
  const fetchCampaigns = useCallback(() => {
    if (!customerId || !isCustomValid) return;
    campaignsAbortRef.current?.abort();
    const ac = new AbortController();
    campaignsAbortRef.current = ac;

    setCampaignsLoading(true);
    setCampaignsError(null);
    reportsApi
      .getCampaigns(
        {
          ...baseParams,
          page: activeTab === "campaigns" ? tablePage : 1,
          limit: activeTab === "campaigns" ? tableLimit : 10,
          search: activeTab === "campaigns" ? debouncedSearch : undefined,
          status: activeTab === "campaigns" ? campaignStatusFilter : undefined,
          sortBy: activeTab === "campaigns" ? tableSortBy : "createdAt",
          sortOrder: activeTab === "campaigns" ? tableSortOrder : "desc",
        },
        ac.signal,
      )
      .then(setCampaignsData)
      .catch((e) => {
        if (e.name !== "AbortError") setCampaignsError(e.message || "Failed to load campaigns");
      })
      .finally(() => {
        if (!ac.signal.aborted) setCampaignsLoading(false);
      });
  }, [customerId, isCustomValid, baseParams, activeTab, tablePage, tableLimit, debouncedSearch, campaignStatusFilter, tableSortBy, tableSortOrder]);

  useEffect(() => {
    fetchCampaigns();
    return () => campaignsAbortRef.current?.abort();
  }, [fetchCampaigns, refreshTick]);

  // Fetch Agents Performance
  const agentsAbortRef = useRef<AbortController | null>(null);
  const fetchAgents = useCallback(() => {
    if (!customerId || !isCustomValid) return;
    agentsAbortRef.current?.abort();
    const ac = new AbortController();
    agentsAbortRef.current = ac;

    setAgentsLoading(true);
    setAgentsError(null);
    reportsApi
      .getAgents(
        {
          ...baseParams,
          page: activeTab === "agents" ? tablePage : 1,
          limit: activeTab === "agents" ? tableLimit : 10,
          search: activeTab === "agents" ? debouncedSearch : undefined,
          sortBy: activeTab === "agents" ? tableSortBy : "assignedConversations",
          sortOrder: activeTab === "agents" ? tableSortOrder : "desc",
        },
        ac.signal,
      )
      .then(setAgentsData)
      .catch((e) => {
        if (e.name !== "AbortError") setAgentsError(e.message || "Failed to load agent performance");
      })
      .finally(() => {
        if (!ac.signal.aborted) setAgentsLoading(false);
      });
  }, [customerId, isCustomValid, baseParams, activeTab, tablePage, tableLimit, debouncedSearch, tableSortBy, tableSortOrder]);

  useEffect(() => {
    fetchAgents();
    return () => agentsAbortRef.current?.abort();
  }, [fetchAgents, refreshTick]);

  const handleSortToggle = (key: string) => {
    if (tableSortBy === key) {
      setTableSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setTableSortBy(key);
      setTableSortOrder("desc");
    }
    setTablePage(1);
  };

  const handleRefreshAll = () => {
    setRefreshTick((t) => t + 1);
  };

  const handleExport = () => {
    const suffix = `${datePreset}_${channelFilter}`;
    if (activeTab === "activity" && activityData?.rows?.length) {
      exportToCSV(
        activityData.rows.map((r) => ({
          Date: r.date,
          Channel: r.channel.toUpperCase(),
          Incoming: r.incoming,
          Outgoing: r.outgoing,
          Total: r.total,
        })),
        `message_activity_${suffix}`,
      );
      return;
    }
    if (activeTab === "campaigns" && campaignsData?.items?.length) {
      exportToCSV(
        campaignsData.items.map((c) => ({
          Campaign: c.campaignName,
          Channel: c.channel.toUpperCase(),
          Recipients: c.totalRecipients,
          Delivered: c.delivered,
          Failed: c.failed,
          Delivery_Rate_Pct: c.deliveryRate,
          Status: c.status,
          Date: c.createdDate,
        })),
        `campaign_performance_${suffix}`,
      );
      return;
    }
    if (activeTab === "agents" && agentsData?.items?.length) {
      exportToCSV(
        agentsData.items.map((a) => ({
          Agent: a.name,
          Role: a.role,
          Assigned_Conversations: a.assignedConversations,
          Resolved_Conversations: a.resolvedConversations,
          Avg_Response_Time: formatDuration(a.avgResponseSeconds),
        })),
        `agent_performance_${suffix}`,
      );
      return;
    }
    if (overview?.metrics) {
      const m = overview.metrics;
      exportToCSV(
        [
          {
            Total_Messages: m.totalMessages.value,
            Incoming_Messages: m.incomingMessages.value,
            Outgoing_Messages: m.outgoingMessages.value,
            Total_Conversations: m.totalConversations.value,
            Resolved_Conversations: m.resolvedConversations.value,
            Avg_Response_Time: formatDuration(m.avgResponseSeconds.value),
            Total_Contacts: m.totalContacts.value,
            Campaign_Delivery_Rate_Pct: m.campaignDeliveryRate.value ?? "N/A",
          },
        ],
        `reports_overview_${suffix}`,
      );
    }
  };

  const activityColumns: Column<MessageActivityRow>[] = [
    {
      header: "Date",
      accessorKey: "date",
      sortable: true,
      sortKey: "date",
      cell: (row) => <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{formatDate(row.date, false)}</span>,
    },
    {
      header: "Channel",
      accessorKey: "channel",
      sortable: true,
      sortKey: "channel",
      cell: (row) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
          {row.channel}
        </span>
      ),
    },
    {
      header: "Incoming",
      accessorKey: "incoming",
      sortable: true,
      sortKey: "incoming",
      cell: (row) => <span className="font-semibold text-blue-600 dark:text-blue-400">{formatNumber(row.incoming)}</span>,
    },
    {
      header: "Outgoing",
      accessorKey: "outgoing",
      sortable: true,
      sortKey: "outgoing",
      cell: (row) => <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatNumber(row.outgoing)}</span>,
    },
    {
      header: "Total Messages",
      accessorKey: "total",
      sortable: true,
      sortKey: "total",
      cell: (row) => <span className="font-bold text-slate-900 dark:text-white">{formatNumber(row.total)}</span>,
    },
  ];

  const campaignColumns: Column<CampaignReportRow>[] = [
    {
      header: "Campaign Name",
      accessorKey: "campaignName",
      sortable: true,
      sortKey: "campaignName",
      cell: (row) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{row.campaignName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{formatDate(row.createdDate, false)}</div>
        </div>
      ),
    },
    {
      header: "Channel",
      accessorKey: "channel",
      sortable: true,
      sortKey: "channel",
      cell: (row) => <span className="uppercase text-xs font-bold text-slate-700 dark:text-slate-300">{row.channel}</span>,
    },
    {
      header: "Recipients",
      accessorKey: "totalRecipients",
      sortable: true,
      sortKey: "totalRecipients",
      cell: (row) => <span className="font-semibold">{formatNumber(row.totalRecipients)}</span>,
    },
    {
      header: "Delivered",
      accessorKey: "delivered",
      sortable: true,
      sortKey: "delivered",
      cell: (row) => <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatNumber(row.delivered)}</span>,
    },
    {
      header: "Failed",
      accessorKey: "failed",
      sortable: true,
      sortKey: "failed",
      cell: (row) => (
        <span className={row.failed > 0 ? "font-semibold text-rose-600 dark:text-rose-400" : "text-slate-400"}>
          {formatNumber(row.failed)}
        </span>
      ),
    },
    {
      header: "Delivery Rate",
      cell: (row) => <span className="font-bold text-slate-900 dark:text-white">{row.deliveryRate}%</span>,
    },
    {
      header: "Cost",
      cell: (row) => <span className="text-slate-700 dark:text-slate-300">{formatINR(row.cost)}</span>,
    },
    {
      header: "Status",
      accessorKey: "status",
      sortable: true,
      sortKey: "status",
      cell: (row) => <StatusBadge status={row.status} />,
    },
  ];

  const agentColumns: Column<AgentPerformanceRow>[] = [
    {
      header: "Agent",
      accessorKey: "name",
      sortable: true,
      sortKey: "name",
      cell: (row) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{row.name}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.email}</div>
        </div>
      ),
    },
    {
      header: "Role",
      accessorKey: "role",
      cell: (row) => <span className="capitalize text-xs font-medium text-slate-600 dark:text-slate-300">{row.role}</span>,
    },
    {
      header: "Assigned Conversations",
      accessorKey: "assignedConversations",
      sortable: true,
      sortKey: "assignedConversations",
      cell: (row) => <span className="font-semibold text-slate-900 dark:text-white">{formatNumber(row.assignedConversations)}</span>,
    },
    {
      header: "Resolved Conversations",
      accessorKey: "resolvedConversations",
      sortable: true,
      sortKey: "resolvedConversations",
      cell: (row) => <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatNumber(row.resolvedConversations)}</span>,
    },
    {
      header: "Avg Response Time",
      accessorKey: "avgResponseSeconds",
      sortable: true,
      sortKey: "avgResponseSeconds",
      cell: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
          {formatDuration(row.avgResponseSeconds)}
        </span>
      ),
    },
  ];

  const isAnyLoading = overviewLoading || activityLoading || convLoading || channelsLoading;

  const m = overview?.metrics;
  const totalConvsInChart = convData?.total ?? 0;

  return (
    <ClientLayout>
      {!basicAnalytics.enabled ? (
        <LockedFeaturePage
          title="Reports & Analytics"
          description="Access message volume, conversation resolution rates, and operational insights."
          requiredPlan={basicAnalytics.requiredPlan}
        />
      ) : (
      <>
        {!advancedAnalytics.enabled && (
          <LockedFeatureCard
            compact
            title="Advanced Analytics"
            description="Channel breakdown, agent SLA leaderboards, and campaign conversion reports are available on higher plans."
            requiredPlan={advancedAnalytics.requiredPlan}
          />
        )}
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Reports &amp; Analytics
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Monitor customer engagement, messaging activity, and campaign performance.
            {overview?.dateRange && (
              <span className="ml-2 font-medium text-slate-700 dark:text-slate-300">
                ({formatDateRange(overview.dateRange.from, overview.dateRange.to)})
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DateRangePicker
            value={datePreset}
            onChange={setDatePreset}
            dateFrom={customFrom}
            dateTo={customTo}
            onCustomDateChange={(f, t) => {
              setCustomFrom(f);
              setCustomTo(t);
            }}
          />

          <SelectFilter
            value={channelFilter}
            onChange={setChannelFilter}
            ariaLabel="Channel filter"
            options={[
              { value: "all", label: "All Channels" },
              { value: "whatsapp", label: "WhatsApp" },
              { value: "instagram", label: "Instagram" },
              { value: "messenger", label: "Messenger" },
              { value: "telegram", label: "Telegram" },
            ]}
          />

          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshAll}
            disabled={isAnyLoading}
            className="gap-1.5 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isAnyLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            className="gap-1.5 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {!isCustomValid && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Please select a valid custom date range where start date is on or before end date.</span>
        </div>
      )}

      {/* KPI Summary Grid */}
      {overviewLoading ? (
        <ReportKpiSkeletonGrid />
      ) : overviewError ? (
        <ReportErrorState message={overviewError} onRetry={handleRefreshAll} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Messages"
            value={formatNumber(m?.totalMessages.value ?? 0)}
            {...formatDelta(m?.totalMessages.changePct ?? null)}
            subtitle="vs previous period"
            icon={<MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
            iconBg="bg-blue-50 dark:bg-blue-950/40"
          />

          <StatCard
            title="Incoming Messages"
            value={formatNumber(m?.incomingMessages.value ?? 0)}
            {...formatDelta(m?.incomingMessages.changePct ?? null)}
            subtitle="Customer replies"
            icon={<ArrowDownLeft className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
            iconBg="bg-indigo-50 dark:bg-indigo-950/40"
          />

          <StatCard
            title="Outgoing Messages"
            value={formatNumber(m?.outgoingMessages.value ?? 0)}
            {...formatDelta(m?.outgoingMessages.changePct ?? null)}
            subtitle="Agent & team replies"
            icon={<ArrowUpRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
            iconBg="bg-emerald-50 dark:bg-emerald-950/40"
          />

          <StatCard
            title="Total Conversations"
            value={formatNumber(m?.totalConversations.value ?? 0)}
            {...formatDelta(m?.totalConversations.changePct ?? null)}
            subtitle="Active threads in range"
            icon={<MessagesSquare className="w-4 h-4 text-slate-700 dark:text-slate-300" />}
            iconBg="bg-slate-100 dark:bg-slate-800"
          />

          <StatCard
            title="Resolved Conversations"
            value={formatNumber(m?.resolvedConversations.value ?? 0)}
            {...formatDelta(m?.resolvedConversations.changePct ?? null)}
            subtitle={
              (m?.totalConversations.value ?? 0) > 0
                ? `${Math.round(((m?.resolvedConversations.value ?? 0) / (m?.totalConversations.value || 1)) * 100)}% resolution rate`
                : "No conversations in range"
            }
            icon={<CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
            iconBg="bg-emerald-50 dark:bg-emerald-950/40"
          />

          <StatCard
            title="Average Response Time"
            value={formatDuration(m?.avgResponseSeconds.value ?? null)}
            {...formatDelta(m?.avgResponseSeconds.changePct ?? null, true)}
            subtitle={m?.avgResponseSeconds.value !== null ? "Customer to agent reply" : "No reply pairs in range"}
            icon={<Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
            iconBg="bg-amber-50 dark:bg-amber-950/40"
          />

          <StatCard
            title="Total Contacts"
            value={formatNumber(m?.totalContacts.value ?? 0)}
            {...formatDelta(m?.totalContacts.changePct ?? null)}
            subtitle={`+${formatNumber(m?.totalContacts.newInPeriod ?? 0)} new in period`}
            icon={<Users className="w-4 h-4 text-violet-600 dark:text-violet-400" />}
            iconBg="bg-violet-50 dark:bg-violet-950/40"
          />

          <StatCard
            title="Campaign Delivery Rate"
            value={m?.campaignDeliveryRate.value !== null && m?.campaignDeliveryRate.value !== undefined ? `${m.campaignDeliveryRate.value}%` : "—"}
            {...formatDelta(m?.campaignDeliveryRate.changePct ?? null)}
            subtitle={
              (m?.campaignDeliveryRate.campaignsCount ?? 0) > 0
                ? `${formatNumber(m?.campaignDeliveryRate.delivered ?? 0)} / ${formatNumber(m?.campaignDeliveryRate.totalRecipients ?? 0)} delivered`
                : "No sent campaigns in range"
            }
            icon={<Send className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
            iconBg="bg-blue-50 dark:bg-blue-950/40"
          />
        </div>
      )}

      {/* Row 1: Message Activity Trend + Conversation Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard
          className="lg:col-span-2"
          title="Message Activity Trend"
          description="Incoming customer messages vs outgoing agent responses over time"
          action={
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              {(["day", "week", "month"] as ReportGroupBy[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupBy(g)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md capitalize transition-colors ${
                    groupBy === g
                      ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          }
        >
          {activityLoading ? (
            <ReportChartSkeleton label="Preparing message activity..." />
          ) : activityError ? (
            <ReportErrorState message={activityError} onRetry={fetchActivity} />
          ) : !activityData?.series?.length ? (
            <ReportEmptyState />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activityData.series} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="incomingGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="outgoingGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Area
                    type="monotone"
                    dataKey="incoming"
                    name="Incoming"
                    stroke="#2563eb"
                    strokeWidth={2}
                    fill="url(#incomingGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="outgoing"
                    name="Outgoing"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#outgoingGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Conversation Analytics"
          description="Distribution by current resolution status"
        >
          {convLoading ? (
            <ReportChartSkeleton label="Loading report overview..." />
          ) : convError ? (
            <ReportErrorState message={convError} onRetry={fetchCoreReports} />
          ) : totalConvsInChart === 0 ? (
            <ReportEmptyState />
          ) : (
            <div className="h-72 w-full flex flex-col justify-between">
              <div className="h-52 w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={convData?.breakdown.filter((b) => b.count > 0) || []}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {(convData?.breakdown.filter((b) => b.count > 0) || []).map((entry) => (
                        <Cell key={entry.status} fill={CONVERSATION_COLORS[entry.status] || "#64748b"} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold text-slate-900 dark:text-white">
                    {formatNumber(totalConvsInChart)}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Total</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {(convData?.breakdown || []).map((b) => (
                  <div key={b.status} className="text-center">
                    <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: CONVERSATION_COLORS[b.status] || "#64748b" }}
                      />
                      <span>{b.label.split(" ")[0]}</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {formatNumber(b.count)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Row 2: Channel Performance + Campaign Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Channel Performance"
          description="Messaging volume across connected channels"
        >
          {channelsLoading ? (
            <ReportChartSkeleton label="Loading channel analytics..." />
          ) : channelsError ? (
            <ReportErrorState message={channelsError} onRetry={fetchCoreReports} />
          ) : !channelsData?.channels?.length ? (
            <ReportEmptyState title="No connected channels" description="Connect a messaging channel to view channel performance." />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={channelsData.channels} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis
                    dataKey="channelType"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    tickFormatter={(v) => String(v).toUpperCase()}
                  />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="incoming" name="Incoming" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outgoing" name="Outgoing" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Campaign Performance"
          description="Delivered vs failed recipients for dispatched campaigns"
        >
          {campaignsLoading ? (
            <ReportChartSkeleton label="Calculating campaign performance..." />
          ) : campaignsError ? (
            <ReportErrorState message={campaignsError} onRetry={fetchCampaigns} />
          ) : !campaignsData?.chart?.length ? (
            <ReportEmptyState title="No dispatched campaigns" description="No sent or completed campaigns found in the selected period." />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={campaignsData.chart} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="delivered" name="Delivered" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="failed" name="Failed" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Row 3: Customer Engagement */}
      <ChartCard
        title="Customer Engagement"
        description="New contacts added and active conversation volume over time"
        action={
          contactsData && (
            <div className="flex items-center gap-3 text-xs">
              <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium">
                Active Contacts: <strong>{formatNumber(contactsData.activeContacts)}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium">
                New in Period: <strong>{formatNumber(contactsData.newContacts)}</strong>
              </span>
            </div>
          )
        }
      >
        {contactsLoading ? (
          <ReportChartSkeleton label="Loading customer engagement..." />
        ) : contactsError ? (
          <ReportErrorState message={contactsError} onRetry={fetchCoreReports} />
        ) : !contactsData?.trend?.length ? (
          <ReportEmptyState />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={contactsData.trend} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line
                  type="monotone"
                  dataKey="conversations"
                  name="Conversations"
                  stroke="#2563eb"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="newContacts"
                  name="New Contacts"
                  stroke="#8b5cf6"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      {/* Detailed Reporting Tables */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200/80 dark:border-slate-700/50 self-start">
            {(
              [
                { id: "activity", label: "Message Activity" },
                { id: "campaigns", label: "Campaign Performance" },
                { id: "agents", label: "Agent Performance" },
              ] as { id: TableTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  activeTab === tab.id
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === "activity" && (
          <DataTable
            data={activityData?.rows || []}
            columns={activityColumns}
            searchPlaceholder="Search date or channel..."
            tableClassName="min-w-[700px]"
            pagination={activityData?.pagination || DEFAULT_PAGINATION}
            onPageChange={setTablePage}
            onPageSizeChange={(l) => {
              setTableLimit(l);
              setTablePage(1);
            }}
            searchValue={tableSearchInput}
            onSearchChange={setTableSearchInput}
            sortBy={tableSortBy}
            sortOrder={tableSortOrder}
            onSortChange={handleSortToggle}
            isLoading={activityLoading}
            loadingText="Preparing message activity..."
            error={activityError}
            onRetry={fetchActivity}
            emptyTitle="No message activity for this period"
            emptyDescription="No customer or agent messages matched your selected date range and channel."
          />
        )}

        {activeTab === "campaigns" && (
          <DataTable
            data={campaignsData?.items || []}
            columns={campaignColumns}
            searchPlaceholder="Search campaign name..."
            tableClassName="min-w-[950px]"
            pagination={campaignsData?.pagination || DEFAULT_PAGINATION}
            onPageChange={setTablePage}
            onPageSizeChange={(l) => {
              setTableLimit(l);
              setTablePage(1);
            }}
            searchValue={tableSearchInput}
            onSearchChange={setTableSearchInput}
            sortBy={tableSortBy}
            sortOrder={tableSortOrder}
            onSortChange={handleSortToggle}
            isLoading={campaignsLoading}
            loadingText="Calculating campaign performance..."
            error={campaignsError}
            onRetry={fetchCampaigns}
            emptyTitle="No campaigns found for this period"
            emptyDescription="No campaigns matched your selected date range and filters."
            filters={
              <SelectFilter
                value={campaignStatusFilter}
                onChange={(val) => {
                  setCampaignStatusFilter(val);
                  setTablePage(1);
                }}
                ariaLabel="Campaign status filter"
                options={[
                  { value: "all", label: "All Status" },
                  { value: "completed", label: "Completed" },
                  { value: "running", label: "Running" },
                  { value: "scheduled", label: "Scheduled" },
                  { value: "failed", label: "Failed" },
                  { value: "draft", label: "Draft" },
                ]}
              />
            }
          />
        )}

        {activeTab === "agents" && (
          <DataTable
            data={agentsData?.items || []}
            columns={agentColumns}
            searchPlaceholder="Search agent name or email..."
            tableClassName="min-w-[750px]"
            pagination={agentsData?.pagination || DEFAULT_PAGINATION}
            onPageChange={setTablePage}
            onPageSizeChange={(l) => {
              setTableLimit(l);
              setTablePage(1);
            }}
            searchValue={tableSearchInput}
            onSearchChange={setTableSearchInput}
            sortBy={tableSortBy}
            sortOrder={tableSortOrder}
            onSortChange={handleSortToggle}
            isLoading={agentsLoading}
            loadingText="Loading agent performance..."
            error={agentsError}
            onRetry={fetchAgents}
            emptyTitle="No agent activity found"
            emptyDescription="No team members or assigned conversations matched your selected date range."
          />
        )}
      </div>
      </>
      )}
    </ClientLayout>
  );
}
