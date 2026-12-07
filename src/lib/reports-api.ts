import { apiRequest } from "./api-client";
import type { DateFilterOption } from "@/components/shared/DateRangePicker";
import type { ServerPaginationMeta } from "@/hooks/useServerTable";

export type ReportGroupBy = "day" | "week" | "month";

export interface ReportFilterParams {
  preset: DateFilterOption;
  dateFrom?: string;
  dateTo?: string;
  channel?: string;
  groupBy?: ReportGroupBy;
  customerId?: string;
}

export interface ReportOverviewResponse {
  dateRange: {
    preset: DateFilterOption;
    from: string;
    to: string;
    prevFrom: string;
    prevTo: string;
  };
  metrics: {
    totalMessages: { value: number; changePct: number | null };
    incomingMessages: { value: number; changePct: number | null };
    outgoingMessages: { value: number; changePct: number | null };
    totalConversations: { value: number; changePct: number | null };
    resolvedConversations: { value: number; changePct: number | null };
    avgResponseSeconds: { value: number | null; changePct: number | null };
    totalContacts: { value: number; newInPeriod: number; changePct: number | null };
    campaignDeliveryRate: {
      value: number | null;
      delivered: number;
      totalRecipients: number;
      campaignsCount: number;
      changePct: number | null;
    };
  };
}

export interface MessageActivitySeriesPoint {
  date: string;
  incoming: number;
  outgoing: number;
  total: number;
}

export interface MessageActivityRow {
  id: string;
  date: string;
  channel: string;
  incoming: number;
  outgoing: number;
  total: number;
}

export interface MessageActivityResponse {
  series: MessageActivitySeriesPoint[];
  rows: MessageActivityRow[];
  pagination: ServerPaginationMeta;
}

export interface ConversationsReportResponse {
  total: number;
  breakdown: Array<{ status: string; label: string; count: number }>;
}

export interface ChannelPerformanceItem {
  channelType: string;
  name: string;
  status: string;
  incoming: number;
  outgoing: number;
  totalMessages: number;
  conversationsCount: number;
}

export interface ChannelsReportResponse {
  channels: ChannelPerformanceItem[];
}

export interface CampaignChartPoint {
  name: string;
  totalRecipients: number;
  delivered: number;
  failed: number;
  deliveryRate: number;
}

export interface CampaignReportRow {
  id: string;
  campaignName: string;
  channel: string;
  totalRecipients: number;
  sent: number;
  delivered: number;
  failed: number;
  deliveryRate: number;
  cost: number;
  status: string;
  createdDate: string;
}

export interface CampaignsReportResponse {
  chart: CampaignChartPoint[];
  items: CampaignReportRow[];
  pagination: ServerPaginationMeta;
}

export interface AgentPerformanceRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  assignedConversations: number;
  resolvedConversations: number;
  avgResponseSeconds: number | null;
}

export interface AgentsReportResponse {
  items: AgentPerformanceRow[];
  pagination: ServerPaginationMeta;
}

export interface ContactsEngagementResponse {
  totalContacts: number;
  newContacts: number;
  activeContacts: number;
  trend: Array<{ date: string; newContacts: number; conversations: number }>;
}

function buildQueryString(params: object): string {
  const qs = new URLSearchParams();
  Object.entries(params as Record<string, string | number | undefined>).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "" && v !== "all") {
      qs.set(k, String(v));
    }
  });
  return qs.toString();
}

async function fetchReport<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await apiRequest<T>(path, { cache: "no-store", signal });
  if (!res.success || res.data === undefined) {
    throw new Error(res.error || res.message || "Failed to load report data");
  }
  return res.data;
}

export const reportsApi = {
  getOverview: (params: ReportFilterParams, signal?: AbortSignal) =>
    fetchReport<ReportOverviewResponse>(`/reports/overview?${buildQueryString(params)}`, signal),

  getMessageActivity: (
    params: ReportFilterParams & {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: "asc" | "desc";
    },
    signal?: AbortSignal,
  ) =>
    fetchReport<MessageActivityResponse>(
      `/reports/message-activity?${buildQueryString(params)}`,
      signal,
    ),

  getConversations: (params: ReportFilterParams, signal?: AbortSignal) =>
    fetchReport<ConversationsReportResponse>(
      `/reports/conversations?${buildQueryString(params)}`,
      signal,
    ),

  getChannels: (params: ReportFilterParams, signal?: AbortSignal) =>
    fetchReport<ChannelsReportResponse>(`/reports/channels?${buildQueryString(params)}`, signal),

  getCampaigns: (
    params: ReportFilterParams & {
      page?: number;
      limit?: number;
      search?: string;
      status?: string;
      sortBy?: string;
      sortOrder?: "asc" | "desc";
    },
    signal?: AbortSignal,
  ) =>
    fetchReport<CampaignsReportResponse>(`/reports/campaigns?${buildQueryString(params)}`, signal),

  getAgents: (
    params: ReportFilterParams & {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: "asc" | "desc";
    },
    signal?: AbortSignal,
  ) =>
    fetchReport<AgentsReportResponse>(`/reports/agents?${buildQueryString(params)}`, signal),

  getContactsEngagement: (params: ReportFilterParams, signal?: AbortSignal) =>
    fetchReport<ContactsEngagementResponse>(`/reports/contacts?${buildQueryString(params)}`, signal),
};
