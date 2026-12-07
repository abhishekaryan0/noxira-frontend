import { apiRequest } from "./api-client";

export interface TeamOverviewResponse {
  dateRange: { from: string; to: string };
  totalAgents: number;
  activeAgents: number;
  assignedToTeams: number;
  onlineNow: number;
  acceptingConversations: number;
  liveActiveChats: number;
  openConversations: number;
  pendingConversations: number;
  unassignedConversations: number;
  avgFirstResponseSeconds: number | null;
  slaChangePct: number | null;
  actorPermissions: string[];
  actorRole: string;
}

export interface TeamAssignedChannel {
  id: string;
  channelType: string;
  name: string;
  username?: string | null;
  identifier: string;
  profileImage?: string | null;
  status: string;
  isDefaultRoutingTeam: boolean;
}

export interface TeamItem {
  id: string;
  name: string;
  description: string;
  status: string;
  memberCount: number;
  onlineMembersCount?: number;
  managers?: Array<{
    id: string;
    name: string;
    email: string;
    avatar?: string | null;
  }>;
  assignedChannels?: TeamAssignedChannel[];
  activeConversations?: number;
  unassignedConversations?: number;
  createdAt: string;
}

export interface TeamMemberRow {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  role: "admin" | "manager" | "agent";
  teamId: string | null;
  teamName: string;
  teamIds?: string[];
  teams?: Array<{ id: string; name: string }>;
  customPermissions?: string[];
  status: "online" | "away" | "busy" | "offline";
  accountStatus: "active" | "suspended";
  assignedActiveConversations: number;
  maxActiveConversations: number;
  remainingCapacity: number;
  capacityEnabled: boolean;
  workloadPct: number;
  channels: string[];
  lastSeenAt: string;
  createdAt: string;
}

export interface TeamMemberDetailResponse {
  member: TeamMemberRow;
  performance: {
    totalHandled: number;
    open: number;
    pending: number;
    resolved: number;
    unanswered: number;
    missedTargets: number;
    avgFirstResponseSeconds: number | null;
    avgResolutionSeconds: number | null;
  };
  assignmentHistory: Array<{
    customerName: string;
    channelType: string;
    previousAssigneeName: string;
    newAssigneeName: string;
    assignedByName: string;
    reason: string;
    createdAt: string;
  }>;
}

export interface TeamInvitationItem {
  id: string;
  name: string;
  email: string;
  invitedRole: string;
  teamName: string;
  maxActiveConversations: number;
  status: "pending" | "accepted" | "revoked" | "expired";
  deliveryStatus: "pending_delivery" | "sent" | "failed";
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

async function unwrap<T>(p: Promise<{ success: boolean; data?: T; error?: string; message?: string }>): Promise<T> {
  const res = await p;
  if (!res.success || res.data === undefined) {
    throw new Error(res.error || res.message || "Request failed");
  }
  return res.data;
}

export const teamApi = {
  getOverview: (preset = "30d", dateFrom?: string, dateTo?: string) => {
    const qs = new URLSearchParams({ preset });
    if (dateFrom) qs.set("dateFrom", dateFrom);
    if (dateTo) qs.set("dateTo", dateTo);
    return unwrap(
      apiRequest<TeamOverviewResponse>(`/client/team/overview?${qs.toString()}`, {
        cache: "no-store",
      }),
    );
  },

  listTeams: () =>
    unwrap(apiRequest<TeamItem[]>("/client/team", { cache: "no-store" })),

  createTeam: (payload: { name: string; description?: string }) =>
    unwrap(
      apiRequest<TeamItem>("/client/team", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    ),

  updateTeam: (id: string, payload: { name?: string; description?: string }) =>
    unwrap(
      apiRequest<TeamItem>(`/client/team/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    ),

  deleteTeam: (id: string) =>
    unwrap(apiRequest<{ deleted: boolean }>(`/client/team/${id}`, { method: "DELETE" })),

  getMemberDetail: (id: string, preset = "30d") =>
    unwrap(
      apiRequest<TeamMemberDetailResponse>(`/client/team/members/${id}?preset=${preset}`, {
        cache: "no-store",
      }),
    ),

  updateRole: (id: string, role: string) =>
    unwrap(
      apiRequest<{ id: string; role: string }>(`/client/team/members/${id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      }),
    ),

  updateAccountStatus: (id: string, accountStatus: "ACTIVE" | "SUSPENDED") =>
    unwrap(
      apiRequest<{ id: string; accountStatus: string }>(`/client/team/members/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ accountStatus }),
      }),
    ),

  updateCapacity: (id: string, maxActiveConversations: number, capacityEnabled = true) =>
    unwrap(
      apiRequest<{ id: string; maxActiveConversations: number }>(
        `/client/team/members/${id}/capacity`,
        {
          method: "PATCH",
          body: JSON.stringify({ maxActiveConversations, capacityEnabled }),
        },
      ),
    ),

  updateMemberTeam: (id: string, teamId: string | null) =>
    unwrap(
      apiRequest<{ id: string; teamId: string | null }>(`/client/team/members/${id}/team`, {
        method: "PATCH",
        body: JSON.stringify({ teamId }),
      }),
    ),

  updateMemberTeams: (id: string, teamIds: string[]) =>
    unwrap(
      apiRequest<{ id: string; teamId: string | null; teamIds: string[] }>(
        `/client/team/members/${id}/teams`,
        {
          method: "PATCH",
          body: JSON.stringify({ teamIds }),
        },
      ),
    ),

  updateMemberPermissions: (id: string, customPermissions: string[]) =>
    unwrap(
      apiRequest<{ id: string; customPermissions: string[] }>(
        `/client/team/members/${id}/permissions`,
        {
          method: "PATCH",
          body: JSON.stringify({ customPermissions }),
        },
      ),
    ),

  listTeamChannels: (teamId: string) =>
    unwrap(
      apiRequest<{
        team: { id: string; name: string };
        channels: Array<{
          id: string;
          channelType: string;
          name: string;
          username?: string | null;
          identifier: string;
          profileImage?: string | null;
          status: string;
          routingStrategy: string;
          defaultRoutingTeamId?: string | null;
          assigned: boolean;
          isDefaultRoutingTeam: boolean;
        }>;
      }>(`/client/team/${teamId}/channels`, { cache: "no-store" }),
    ),

  updateTeamChannels: (
    teamId: string,
    payload: { channelIds: string[]; defaultForChannelIds?: string[] },
  ) =>
    unwrap(
      apiRequest<{ teamId: string; assignedChannelIds: string[] }>(
        `/client/team/${teamId}/channels`,
        {
          method: "PUT",
          body: JSON.stringify(payload),
        },
      ),
    ),

  removeMember: (id: string, reassignToMemberId?: string) =>
    unwrap(
      apiRequest<{ removed: boolean }>(`/client/team/members/${id}`, {
        method: "DELETE",
        body: JSON.stringify({ reassignToMemberId }),
      }),
    ),

  listInvitations: () =>
    unwrap(
      apiRequest<TeamInvitationItem[]>("/client/team/invitations", { cache: "no-store" }),
    ),

  createInvitation: (payload: {
    name: string;
    email: string;
    role: string;
    teamId?: string;
    maxActiveConversations?: number;
    welcomeMessage?: string;
  }) =>
    unwrap(
      apiRequest<{ invitation: TeamInvitationItem; inviteUrl: string }>(
        "/client/team/invitations",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      ),
    ),

  resendInvitation: (id: string) =>
    unwrap(
      apiRequest<{ id: string; inviteUrl: string; deliveryStatus: string }>(
        `/client/team/invitations/${id}/resend`,
        { method: "POST" },
      ),
    ),

  revokeInvitation: (id: string) =>
    unwrap(
      apiRequest<{ revoked: boolean }>(`/client/team/invitations/${id}/revoke`, {
        method: "POST",
      }),
    ),

  updateAvailability: (memberId: string, status: "ONLINE" | "AWAY" | "BUSY" | "OFFLINE") =>
    unwrap(
      apiRequest<{ id: string; status: string }>("/client/team/availability", {
        method: "PATCH",
        body: JSON.stringify({ memberId, status }),
      }),
    ),

  heartbeat: () =>
    apiRequest<{ ok: boolean }>("/client/team/presence/heartbeat", { method: "POST" }).catch(
      () => null,
    ),

  getMyWorkspace: () =>
    unwrap(
      apiRequest<{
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
        }>;
      }>("/client/team/my-workspace", { cache: "no-store" }),
    ),

  verifyPublicInvite: (token: string) =>
    unwrap(
      apiRequest<{
        name: string;
        email: string;
        invitedRole: string;
        organizationName: string;
        teamName: string | null;
        welcomeMessage: string | null;
        expiresAt: string;
      }>(`/public/team-invitations/${encodeURIComponent(token)}`, { cache: "no-store" }),
    ),

  acceptPublicInvite: (token: string, password: string, name?: string) =>
    unwrap(
      apiRequest<{ accepted: boolean; email: string }>(
        `/public/team-invitations/${encodeURIComponent(token)}/accept`,
        {
          method: "POST",
          body: JSON.stringify({ password, name }),
        },
      ),
    ),
};
