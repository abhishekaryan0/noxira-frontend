import { apiRequest } from "./api-client";
import type { ServerPaginationMeta } from "@/hooks/useServerTable";

export type FieldMode = "required" | "optional" | "hidden";

export interface CustomPreChatField {
  key: string;
  label: string;
  type: "text" | "email" | "phone" | "select";
  mode: FieldMode;
  options?: string[];
}

export interface DaySchedule {
  enabled: boolean;
  intervals: Array<{ start: string; end: string }>;
}

export interface WidgetConfig {
  general: {
    internalName: string;
    visitorTitle: string;
    welcomeMessage: string;
    subtitle: string;
    defaultLanguage: string;
  };
  appearance: {
    primaryColor: string;
    launcherBgColor: string;
    headerBgColor: string;
    agentBubbleColor: string;
    visitorBubbleColor: string;
    textColor: string;
    linkColor: string;
    launcherPosition: "bottom-right" | "bottom-left";
    launcherSize: "sm" | "md" | "lg";
    launcherIcon: "chat" | "message" | "sparkles" | "headset";
    showUnreadBadge: boolean;
    desktopWidth: number;
    desktopHeight: number;
    edgeOffsetX: number;
    edgeOffsetY: number;
    borderRadius: number;
    logoUrl?: string;
    avatarUrl?: string;
    showTeamAvatar: boolean;
    showPoweredBy: boolean;
  };
  preChat: {
    enabled: boolean;
    nameMode: FieldMode;
    emailMode: FieldMode;
    phoneMode: FieldMode;
    customFields: CustomPreChatField[];
  };
  businessHours: {
    enabled: boolean;
    timezone: string;
    manualOverride: "auto" | "online" | "offline";
    schedule: {
      mon: DaySchedule;
      tue: DaySchedule;
      wed: DaySchedule;
      thu: DaySchedule;
      fri: DaySchedule;
      sat: DaySchedule;
      sun: DaySchedule;
    };
    holidays: Array<{ date: string; label: string }>;
  };
  offline: {
    message: string;
    allowStartConversation: boolean;
    createConversation: boolean;
    requireContactForFollowUp: boolean;
  };
  behavior: {
    autoOpen: boolean;
    autoOpenDelaySeconds: number;
    showOnMobile: boolean;
    includePages: string[];
    excludePages: string[];
    allowReopen: boolean;
    allowAttachments: boolean;
    allowLinks: boolean;
    showOnlineIndicator: boolean;
    allowNewConversation: boolean;
    showHistoryForReturning: boolean;
  };
  routing: {
    defaultTeam: string;
    defaultAgentId?: string;
    autoAssign: boolean;
    roundRobin: boolean;
    fallbackTeam: string;
    unassignedBehavior: "keep_unassigned" | "assign_fallback_team";
  };
}

export interface WebsiteWidgetListItem {
  id: string;
  name: string;
  publicKey: string;
  status: "draft" | "published" | "paused";
  domainRestricted: boolean;
  domains: Array<{ domain: string; verificationStatus: string }>;
  primaryDomain: string;
  installationStatus: "not_installed" | "installed" | "error";
  lastHeartbeatAt: string | null;
  totalConversations: number;
  totalVisitors: number;
  publishedVersion: number;
  policyPausedReason: string | null;
  lastActivityAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WebsiteWidgetDetail extends WebsiteWidgetListItem {
  draftConfig: WidgetConfig;
  publishedConfig: WidgetConfig | null;
  hasUnpublishedChanges: boolean;
  installationDomain: string | null;
  firstDetectedAt: string | null;
}

export interface WidgetInstallationInfo {
  publicKey: string;
  status: string;
  installationStatus: string;
  installationDomain: string | null;
  lastHeartbeatAt: string | null;
  firstDetectedAt: string | null;
  domains: Array<{ domain: string; verificationStatus: string }>;
  domainRestricted: boolean;
  snippet: string;
}

export interface WidgetAnalyticsResponse {
  dateRange: { from: string; to: string };
  metrics: {
    widgetLoads: number;
    uniqueVisitors: number;
    totalConversations: number;
    messagesReceived: number;
    messagesSent: number;
    offlineConversations: number;
    activeDomains: number;
    installationStatus: string;
  };
}

export interface AdminWidgetListItem {
  id: string;
  name: string;
  organizationName: string;
  organizationEmail: string;
  status: string;
  policyPausedReason: string | null;
  primaryDomain: string;
  domainsCount: number;
  installationStatus: string;
  lastHeartbeatAt: string | null;
  totalConversations: number;
  totalVisitors: number;
  publishedVersion: number;
  lastActivityAt: string | null;
  createdAt: string;
}

export interface PlatformWidgetSettings {
  maxWidgetsPerOrg: number;
  allowPoweredByRemoval: boolean;
  defaultPoweredByText: string;
  enableAttachments: boolean;
}

export function createDefaultWidgetConfig(internalName = "Website Chat"): WidgetConfig {
  return {
    general: {
      internalName,
      visitorTitle: "Chat with us",
      welcomeMessage: "Hi! How can we help you today?",
      subtitle: "Typically replies within a few minutes",
      defaultLanguage: "en",
    },
    appearance: {
      primaryColor: "#2563EB",
      launcherBgColor: "#2563EB",
      headerBgColor: "#0F172A",
      agentBubbleColor: "#F1F5F9",
      visitorBubbleColor: "#2563EB",
      textColor: "#0F172A",
      linkColor: "#2563EB",
      launcherPosition: "bottom-right",
      launcherSize: "md",
      launcherIcon: "chat",
      showUnreadBadge: true,
      desktopWidth: 380,
      desktopHeight: 580,
      edgeOffsetX: 20,
      edgeOffsetY: 20,
      borderRadius: 16,
      logoUrl: "",
      avatarUrl: "",
      showTeamAvatar: true,
      showPoweredBy: true,
    },
    preChat: {
      enabled: true,
      nameMode: "required",
      emailMode: "required",
      phoneMode: "optional",
      customFields: [],
    },
    businessHours: {
      enabled: true,
      timezone: "Asia/Kolkata",
      manualOverride: "auto",
      schedule: {
        mon: { enabled: true, intervals: [{ start: "09:00", end: "18:00" }] },
        tue: { enabled: true, intervals: [{ start: "09:00", end: "18:00" }] },
        wed: { enabled: true, intervals: [{ start: "09:00", end: "18:00" }] },
        thu: { enabled: true, intervals: [{ start: "09:00", end: "18:00" }] },
        fri: { enabled: true, intervals: [{ start: "09:00", end: "18:00" }] },
        sat: { enabled: true, intervals: [{ start: "09:00", end: "14:00" }] },
        sun: { enabled: false, intervals: [] },
      },
      holidays: [],
    },
    offline: {
      message: "We're away right now. Leave a message and we'll reply as soon as we're back.",
      allowStartConversation: true,
      createConversation: true,
      requireContactForFollowUp: true,
    },
    behavior: {
      autoOpen: false,
      autoOpenDelaySeconds: 0,
      showOnMobile: true,
      includePages: [],
      excludePages: [],
      allowReopen: true,
      allowAttachments: true,
      allowLinks: true,
      showOnlineIndicator: true,
      allowNewConversation: true,
      showHistoryForReturning: true,
    },
    routing: {
      defaultTeam: "Support",
      defaultAgentId: "",
      autoAssign: true,
      roundRobin: true,
      fallbackTeam: "Support",
      unassignedBehavior: "keep_unassigned",
    },
  };
}

async function unwrap<T>(p: Promise<{ success: boolean; data?: T; error?: string; message?: string }>): Promise<T> {
  const res = await p;
  if (!res.success || res.data === undefined) {
    throw new Error(res.error || res.message || "Request failed");
  }
  return res.data;
}

export const widgetsApi = {
  create: (payload: {
    name: string;
    domains?: string[];
    domainRestricted?: boolean;
    config?: Partial<WidgetConfig>;
  }) =>
    unwrap(
      apiRequest<WebsiteWidgetDetail>("/client/website-widgets", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    ),

  getById: (id: string) =>
    unwrap(apiRequest<WebsiteWidgetDetail>(`/client/website-widgets/${id}`, { cache: "no-store" })),

  saveDraft: (id: string, config: Partial<WidgetConfig>) =>
    unwrap(
      apiRequest<WebsiteWidgetDetail>(`/client/website-widgets/${id}/config`, {
        method: "PATCH",
        body: JSON.stringify(config),
      }),
    ),

  publish: (id: string) =>
    unwrap(
      apiRequest<WebsiteWidgetDetail>(`/client/website-widgets/${id}/publish`, {
        method: "POST",
      }),
    ),

  discard: (id: string) =>
    unwrap(
      apiRequest<WebsiteWidgetDetail>(`/client/website-widgets/${id}/discard`, {
        method: "POST",
      }),
    ),

  togglePause: (id: string, paused: boolean) =>
    unwrap(
      apiRequest<WebsiteWidgetDetail>(`/client/website-widgets/${id}/pause`, {
        method: "POST",
        body: JSON.stringify({ paused }),
      }),
    ),

  remove: (id: string) =>
    unwrap(
      apiRequest<{ deleted: boolean }>(`/client/website-widgets/${id}`, {
        method: "DELETE",
      }),
    ),

  updateDomains: (id: string, domains: string[], domainRestricted?: boolean) =>
    unwrap(
      apiRequest<WebsiteWidgetDetail>(`/client/website-widgets/${id}/domains`, {
        method: "PUT",
        body: JSON.stringify({ domains, domainRestricted }),
      }),
    ),

  getInstallation: (id: string) =>
    unwrap(
      apiRequest<WidgetInstallationInfo>(`/client/website-widgets/${id}/installation`, {
        cache: "no-store",
      }),
    ),

  testInstallation: (id: string) =>
    unwrap(
      apiRequest<{
        published: boolean;
        hasDomains: boolean;
        isInstalled: boolean;
        installationStatus: string;
        domain: string | null;
        lastHeartbeatAt: string | null;
        message: string;
      }>(`/client/website-widgets/${id}/test`, { method: "POST" }),
    ),

  getAnalytics: (id: string, preset = "30d") =>
    unwrap(
      apiRequest<WidgetAnalyticsResponse>(
        `/client/website-widgets/${id}/analytics?preset=${encodeURIComponent(preset)}`,
        { cache: "no-store" },
      ),
    ),

  adminGetSettings: () =>
    unwrap(
      apiRequest<PlatformWidgetSettings>("/admin/website-widgets/settings", {
        cache: "no-store",
      }),
    ),

  adminUpdateSettings: (patch: Partial<PlatformWidgetSettings>) =>
    unwrap(
      apiRequest<PlatformWidgetSettings>("/admin/website-widgets/settings", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    ),

  adminTogglePolicyPause: (id: string, paused: boolean, reason?: string) =>
    unwrap(
      apiRequest<{ id: string; status: string; policyPausedReason: string | null }>(
        `/admin/website-widgets/${id}/pause`,
        {
          method: "POST",
          body: JSON.stringify({ paused, reason }),
        },
      ),
    ),

  adminGetSecurityEvents: (id: string) =>
    unwrap(
      apiRequest<Array<{ eventType: string; metadata: unknown; occurredAt: string }>>(
        `/admin/website-widgets/${id}/events`,
        { cache: "no-store" },
      ),
    ),
};

export type { ServerPaginationMeta };
