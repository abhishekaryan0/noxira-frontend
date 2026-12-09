export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";

const ACCESS_TOKEN_KEY = "smsunmukt_access_token";

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function setStoredAccessToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem(ACCESS_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (!res.ok) {
        return null;
      }
      const json = await res.json().catch(() => null);
      const newToken = json?.data?.accessToken as string | undefined;
      if (newToken) {
        setStoredAccessToken(newToken);
        return newToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {},
  _retried = false,
): Promise<{
  success: boolean;
  status?: number;
  data?: T;
  message?: string;
  error?: string;
  code?: string;
  details?: any;
  meta?: any;
}> {
  const token = getStoredAccessToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch (err) {
    if ((err as Error)?.name === "AbortError" || options.signal?.aborted) {
      throw err;
    }
    const method = (options.method || "GET").toUpperCase();
    if (method === "GET" && !_retried) {
      await new Promise((r) => setTimeout(r, 400));
      if (!options.signal?.aborted) {
        return apiRequest<T>(path, options, true);
      }
    }
    return {
      success: false,
      error: "Network error. Please check your connection and try again.",
    };
  }

  // Handle expired access token once (never for login/captcha/refresh endpoints)
  const isAuthEndpoint =
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/captcha") ||
    path.startsWith("/auth/refresh");

  if (res.status === 401 && !_retried && !isAuthEndpoint) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiRequest<T>(path, options, true);
    }
    setStoredAccessToken(null);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("smsunmukt_session_expired"));
    }
    return {
      success: false,
      status: 401,
      error: "Session expired. Please sign in again.",
    };
  }

  const json = await res.json().catch(() => ({
    success: false,
    error: `HTTP ${res.status}`,
  }));

  if (!res.ok) {
    return {
      success: false,
      status: res.status,
      error: json.error || json.message || `Request failed (${res.status})`,
      ...(json.code ? { code: json.code } : {}),
      ...(json.details ? { details: json.details } : {}),
    };
  }

  return { ...json, status: res.status };
}

export const apiClient = {
  getCaptcha: (oldCaptchaId?: string) =>
    apiRequest<{ captchaId: string; captchaImage: string; expiresAt: string }>(
      oldCaptchaId
        ? `/auth/captcha?oldCaptchaId=${encodeURIComponent(oldCaptchaId)}`
        : "/auth/captcha",
      { cache: "no-store" },
    ),

  login: (payload: {
    email: string;
    password: string;
    captchaId: string;
    captchaCode: string;
    rememberMe?: boolean;
  }) =>
    apiRequest<{
      user: {
        id: string;
        email: string;
        name: string;
        role: "SUPER_ADMIN" | "ADMIN" | "CLIENT" | "AGENCY";
        workspaceRole?: "SUPERADMIN" | "CLIENT_OWNER" | "MANAGER" | "AGENT";
        permissions?: string[];
        teamMemberId?: string;
        teamId?: string;
        avatar?: string;
        customerId?: string;
        businessName?: string;
        organization?: {
          name: string;
          industry?: string | null;
          status?: string | null;
          teamName?: string | null;
        };
      };
      accessToken: string;
    }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  me: () => apiRequest("/auth/me", { cache: "no-store" }),

  logout: () => apiRequest("/auth/logout", { method: "POST" }),

  forgotPassword: (email: string) =>
    apiRequest("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  bootstrap: (customerId?: string) =>
    apiRequest(
      customerId ? `/bootstrap?customerId=${encodeURIComponent(customerId)}` : "/bootstrap",
      { cache: "no-store" },
    ),

  getBrandConfig: () => apiRequest("/brand", { cache: "no-store" }),

  updateBrandText: (payload: { applicationName?: string; applicationTagline?: string; supportEmail?: string }) =>
    apiRequest("/admin/brand", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  uploadBrandAsset: (payload: { slot: string; fileName: string; mimeType: string; contentBase64: string }) =>
    apiRequest("/admin/brand/upload", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  removeBrandBackground: (assetId: string) =>
    apiRequest("/admin/brand/remove-background", {
      method: "POST",
      body: JSON.stringify({ assetId }),
    }),

  acceptBrandBackground: (payload: { slot: string; processedAssetId: string }) =>
    apiRequest("/admin/brand/accept-background", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  clearBrandSlot: (slot: string) =>
    apiRequest(`/admin/brand/slot/${encodeURIComponent(slot)}`, {
      method: "DELETE",
    }),

  resetBrandDefaults: () =>
    apiRequest("/admin/brand/reset", {
      method: "POST",
    }),

  listChannels: (params?: {
    search?: string;
    channelType?: string;
    status?: string;
    teamId?: string;
    page?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set("search", params.search);
    if (params?.channelType && params.channelType !== "all") query.set("channelType", params.channelType);
    if (params?.status && params.status !== "all") query.set("status", params.status);
    if (params?.teamId && params.teamId !== "all") query.set("teamId", params.teamId);
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    const qs = query.toString();
    return apiRequest(`/channels${qs ? `?${qs}` : ""}`, { cache: "no-store" });
  },

  listAccessibleChannels: () => apiRequest("/channels/accessible", { cache: "no-store" }),

  listBroadcastEligibleChannels: () => apiRequest("/channels/broadcast-eligible", { cache: "no-store" }),

  listSavedReplies: (params?: {
    search?: string;
    category?: string;
    sortBy?: string;
    sortDir?: "asc" | "desc";
    page?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set("search", params.search);
    if (params?.category && params.category !== "all") query.set("category", params.category);
    if (params?.sortBy) query.set("sortBy", params.sortBy);
    if (params?.sortDir) query.set("sortDir", params.sortDir);
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    const qs = query.toString();
    return apiRequest(`/saved-replies${qs ? `?${qs}` : ""}`, { cache: "no-store" });
  },

  getSavedReply: (id: string) => apiRequest(`/saved-replies/${encodeURIComponent(id)}`, { cache: "no-store" }),

  createSavedReply: (payload: {
    title: string;
    shortcut: string;
    category: string;
    content: string;
  }) =>
    apiRequest("/saved-replies", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateSavedReply: (
    id: string,
    payload: {
      title?: string;
      shortcut?: string;
      category?: string;
      content?: string;
    }
  ) =>
    apiRequest(`/saved-replies/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteSavedReply: (id: string) =>
    apiRequest(`/saved-replies/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  getConversationDetails: (id: string) =>
    apiRequest(`/conversations/${encodeURIComponent(id)}/details`, { cache: "no-store" }),

  markConversationRead: (id: string) =>
    apiRequest(`/conversations/${encodeURIComponent(id)}/read`, { method: "POST" }),

  updateConversationPriority: (id: string, priority: "LOW" | "MEDIUM" | "HIGH") =>
    apiRequest(`/conversations/${encodeURIComponent(id)}/priority`, {
      method: "PATCH",
      body: JSON.stringify({ priority }),
    }),

  updateConversationContact: (
    id: string,
    payload: { customerName?: string; customerEmail?: string | null; customerCity?: string | null }
  ) =>
    apiRequest(`/conversations/${encodeURIComponent(id)}/contact`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  assignConversation: (
    id: string,
    payload: {
      agentId?: string | null;
      agentName?: string | null;
      teamId?: string | null;
      teamName?: string | null;
    }
  ) =>
    apiRequest(`/conversations/${encodeURIComponent(id)}/assign`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  updateConversationNote: (id: string, noteId: string, content: string) =>
    apiRequest(`/conversations/${encodeURIComponent(id)}/notes/${encodeURIComponent(noteId)}`, {
      method: "PATCH",
      body: JSON.stringify({ content }),
    }),

  deleteConversationNote: (id: string, noteId: string) =>
    apiRequest(`/conversations/${encodeURIComponent(id)}/notes/${encodeURIComponent(noteId)}`, {
      method: "DELETE",
    }),

  listNotifications: (params?: {
    status?: "all" | "unread" | "read";
    type?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.status && params.status !== "all") query.set("status", params.status);
    if (params?.type && params.type !== "all") query.set("type", params.type);
    if (params?.search) query.set("search", params.search);
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    const qs = query.toString();
    return apiRequest(`/notifications${qs ? `?${qs}` : ""}`, { cache: "no-store" });
  },

  getUnreadNotificationCount: () =>
    apiRequest("/notifications/unread-count", { cache: "no-store" }),

  markNotificationRead: (id: string) =>
    apiRequest(`/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" }),

  markAllNotificationsRead: () =>
    apiRequest("/notifications/mark-all-read", { method: "POST" }),

  connectChannel: (payload: {
    channelType: string;
    name: string;
    username?: string | null;
    identifier: string;
    profileImage?: string | null;
    credentials?: Record<string, unknown>;
    routingStrategy?: string;
    teamIds?: string[];
    defaultRoutingTeamId?: string | null;
  }) =>
    apiRequest("/channels", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateChannel: (
    id: string,
    payload: {
      name?: string;
      username?: string | null;
      profileImage?: string | null;
      routingStrategy?: string;
      defaultRoutingTeamId?: string | null;
      webhookStatus?: string;
      autoReplyEnabled?: boolean;
    },
  ) =>
    apiRequest(`/channels/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  reconnectChannel: (id: string, credentials?: Record<string, unknown>) =>
    apiRequest(`/channels/${id}/reconnect`, {
      method: "POST",
      body: JSON.stringify(credentials ? { credentials } : {}),
    }),

  updateChannelStatus: (id: string, status: "CONNECTED" | "DISCONNECTED" | "RECONNECT_REQUIRED" | "SYNCING") =>
    apiRequest(`/channels/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  getChannelTeams: (id: string) => apiRequest(`/channels/${id}/teams`, { cache: "no-store" }),

  assignChannelTeams: (
    id: string,
    payload: {
      teamIds: string[];
      defaultRoutingTeamId?: string | null;
      routingStrategy?: string;
    },
  ) =>
    apiRequest(`/channels/${id}/teams`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  removeChannelTeam: (id: string, teamId: string) =>
    apiRequest(`/channels/${id}/teams/${teamId}`, {
      method: "DELETE",
    }),

  setChannelDefaultTeam: (id: string, teamId: string | null) =>
    apiRequest(`/channels/${id}/default-team`, {
      method: "PATCH",
      body: JSON.stringify({ teamId }),
    }),

  startTelegramPersonal: (phoneNumber: string) =>
    apiRequest("/channels/telegram/personal/start", {
      method: "POST",
      body: JSON.stringify({ phoneNumber }),
    }),

  verifyTelegramPersonalCode: (attemptId: string, code: string) =>
    apiRequest("/channels/telegram/personal/verify-code", {
      method: "POST",
      body: JSON.stringify({ attemptId, code }),
    }),

  verifyTelegramPersonalPassword: (attemptId: string, password: string) =>
    apiRequest("/channels/telegram/personal/verify-password", {
      method: "POST",
      body: JSON.stringify({ attemptId, password }),
    }),

  syncTelegramPersonal: (channelId: string) =>
    apiRequest(`/channels/telegram/personal/${channelId}/sync`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  listTelegramBots: () => apiRequest("/channels/telegram/bots", { cache: "no-store" }),

  inspectTelegramBotToken: (token: string) =>
    apiRequest("/channels/telegram/bots/inspect", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),

  connectTelegramBot: (payload: {
    token: string;
    internalName?: string;
    confirmReplaceWebhook?: boolean;
    teamIds?: string[];
    defaultRoutingTeamId?: string | null;
    routingStrategy?: string;
  }) =>
    apiRequest("/channels/telegram/bots/connect", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  renameTelegramBot: (channelId: string, internalName: string) =>
    apiRequest(`/channels/telegram/bots/${channelId}/rename`, {
      method: "PATCH",
      body: JSON.stringify({ internalName }),
    }),

  getTelegramBotHealth: (channelId: string) =>
    apiRequest(`/channels/telegram/bots/${channelId}/health`, { cache: "no-store" }),

  reconnectTelegramBotWebhook: (channelId: string) =>
    apiRequest(`/channels/telegram/bots/${channelId}/reconnect`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  disconnectTelegramBot: (channelId: string) =>
    apiRequest(`/channels/telegram/bots/${channelId}/disconnect`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  listAdminTelegramBots: () => apiRequest("/admin/channels/telegram-bots", { cache: "no-store" }),

  getConversationMessages: (conversationId: string, page = 1, limit = 100) =>
    apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages?page=${page}&limit=${limit}`, {
      cache: "no-store",
    }),

  sendInboxMessage: (
    conversationId: string,
    payload: {
      content: string;
      clientMessageId?: string;
      isInternalNote?: boolean;
      attachments?: unknown[];
    },
  ) =>
    apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  retryInboxMessage: (conversationId: string, messageId: string) =>
    apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/retry`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
};
