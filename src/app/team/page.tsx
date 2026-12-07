"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ClientLayout } from "@/components/client/ClientLayout";
import { UsageLimitWarning } from "@/components/billing/UsageLimitWarning";
import { useAppStore } from "@/lib/store";
import { useServerTable } from "@/hooks/useServerTable";
import { useToast } from "@/components/ui/ToastContext";
import { DataTable, Column, ActiveFilterChip } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { DateRangePicker, DateFilterOption } from "@/components/shared/DateRangePicker";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  teamApi,
  type TeamInvitationItem,
  type TeamItem,
  type TeamMemberDetailResponse,
  type TeamMemberRow,
  type TeamOverviewResponse,
} from "@/lib/team-api";
import { cn, formatDate, formatDateTime, formatNumber, formatRelativeTime } from "@/lib/utils";
import {
  Copy,
  Eye,
  FolderPlus,
  Info,
  Mail,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";

type WorkspaceTab = "roster" | "teams" | "invitations";

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return "—";
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

const PRESENCE_STYLES: Record<string, { dot: string; label: string }> = {
  online: { dot: "bg-emerald-500", label: "Online" },
  away: { dot: "bg-amber-500", label: "Away" },
  busy: { dot: "bg-rose-500", label: "Busy" },
  offline: { dot: "bg-slate-400", label: "Offline" },
};

export default function TeamMembersPage() {
  const { activeCustomer } = useAppStore();
  const { toast } = useToast();
  const customerId = activeCustomer?.id;

  const [tab, setTab] = useState<WorkspaceTab>("roster");
  const [datePreset, setDatePreset] = useState<DateFilterOption>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const [overview, setOverview] = useState<TeamOverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitationItem[]>([]);

  // Invite Modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("AGENT");
  const [inviteTeamId, setInviteTeamId] = useState("");
  const [inviteCapacity, setInviteCapacity] = useState("10");
  const [inviteMessage, setInviteMessage] = useState("");
  const [inviting, setInviting] = useState(false);
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState<string | null>(null);

  // Create Team Modal
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamDesc, setNewTeamDesc] = useState("");
  const [deletingTeamId, setDeletingTeamId] = useState<string | null>(null);

  // Member Detail Modal
  const [detailLoading, setDetailLoading] = useState(false);
  const [memberDetail, setMemberDetail] = useState<TeamMemberDetailResponse | null>(null);
  const [editCapacity, setEditCapacity] = useState("10");

  // Remove Member Modal (with reassignment option)
  const [removingMember, setRemovingMember] = useState<TeamMemberRow | null>(null);
  const [reassignToId, setReassignToId] = useState("");

  // Team Assigned Channels Modal
  const [channelModalTeam, setChannelModalTeam] = useState<TeamItem | null>(null);
  const [teamChannelsLoading, setTeamChannelsLoading] = useState(false);
  const [teamChannelsSaving, setTeamChannelsSaving] = useState(false);
  const [teamChannelItems, setTeamChannelItems] = useState<
    Array<{
      id: string;
      channelType: string;
      name: string;
      username?: string | null;
      identifier: string;
      status: string;
      assigned: boolean;
      isDefaultRoutingTeam: boolean;
    }>
  >([]);
  const [selectedTeamChannelIds, setSelectedTeamChannelIds] = useState<string[]>([]);
  const [defaultForChannelIds, setDefaultForChannelIds] = useState<string[]>([]);

  const membersTable = useServerTable<TeamMemberRow>({
    endpoint: "/client/team/members",
    defaultSortBy: "createdAt",
    defaultSortOrder: "desc",
    defaultLimit: 10,
    initialFilters: { role: "all", status: "all", accountStatus: "all", teamId: "all" },
    enabled: Boolean(customerId),
  });

  const canManageMembers =
    !overview?.actorPermissions || overview.actorPermissions.includes("team.manage_members");
  const canInvite =
    !overview?.actorPermissions || overview.actorPermissions.includes("team.invite");
  const canCreateTeam =
    !overview?.actorPermissions || overview.actorPermissions.includes("team.create");
  const canManageTeamChannels =
    !overview?.actorPermissions ||
    overview.actorPermissions.includes("team.manage_channels") ||
    overview.actorPermissions.includes("teams.manage_channels") ||
    overview.actorPermissions.includes("channels.assign_teams");

  const openTeamChannelsModal = async (team: TeamItem) => {
    setChannelModalTeam(team);
    setTeamChannelsLoading(true);
    try {
      const res = await teamApi.listTeamChannels(team.id);
      const list = res.channels || [];
      setTeamChannelItems(list);
      setSelectedTeamChannelIds(list.filter((c) => c.assigned).map((c) => c.id));
      setDefaultForChannelIds(
        list.filter((c) => c.assigned && c.isDefaultRoutingTeam).map((c) => c.id),
      );
    } catch (err: any) {
      toast({
        title: "Error",
        message: err?.message || "Failed to load team channels",
        type: "error",
      });
      setChannelModalTeam(null);
    } finally {
      setTeamChannelsLoading(false);
    }
  };

  const handleSaveTeamChannels = async () => {
    if (!channelModalTeam) return;
    setTeamChannelsSaving(true);
    try {
      await teamApi.updateTeamChannels(channelModalTeam.id, {
        channelIds: selectedTeamChannelIds,
        defaultForChannelIds,
      });
      toast({
        title: "Channels Updated",
        message: `Assigned channels saved for ${channelModalTeam.name}.`,
        type: "success",
      });
      setChannelModalTeam(null);
      loadMeta();
    } catch (err: any) {
      toast({
        title: "Error",
        message: err?.message || "Failed to save assigned channels",
        type: "error",
      });
    } finally {
      setTeamChannelsSaving(false);
    }
  };

  const loadMeta = useCallback(() => {
    if (!customerId) return;
    setOverviewLoading(true);
    teamApi
      .getOverview(
        datePreset,
        datePreset === "custom" ? customFrom : undefined,
        datePreset === "custom" ? customTo : undefined,
      )
      .then(setOverview)
      .catch(() => {})
      .finally(() => setOverviewLoading(false));

    teamApi.listTeams().then(setTeams).catch(() => {});
    teamApi.listInvitations().then(setInvitations).catch(() => {});
  }, [customerId, datePreset, customFrom, customTo]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  // Presence heartbeat every 45 seconds
  useEffect(() => {
    if (!customerId) return;
    teamApi.heartbeat();
    const timer = setInterval(() => {
      teamApi.heartbeat();
    }, 45000);
    return () => clearInterval(timer);
  }, [customerId]);

  const activeFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (membersTable.search.trim()) {
      chips.push({
        key: "search",
        label: `Search: ${membersTable.search.trim()}`,
        onRemove: () => membersTable.setSearch(""),
      });
    }
    if (membersTable.filters.role && membersTable.filters.role !== "all") {
      chips.push({
        key: "role",
        label: `Role: ${membersTable.filters.role}`,
        onRemove: () => membersTable.setFilter("role", "all"),
      });
    }
    if (membersTable.filters.status && membersTable.filters.status !== "all") {
      chips.push({
        key: "status",
        label: `Presence: ${membersTable.filters.status}`,
        onRemove: () => membersTable.setFilter("status", "all"),
      });
    }
    if (membersTable.filters.accountStatus && membersTable.filters.accountStatus !== "all") {
      chips.push({
        key: "accountStatus",
        label: `Account: ${membersTable.filters.accountStatus}`,
        onRemove: () => membersTable.setFilter("accountStatus", "all"),
      });
    }
    if (membersTable.filters.teamId && membersTable.filters.teamId !== "all") {
      const teamLabel = teams.find((t) => t.id === membersTable.filters.teamId)?.name || "Team";
      chips.push({
        key: "teamId",
        label: `Team: ${teamLabel}`,
        onRemove: () => membersTable.setFilter("teamId", "all"),
      });
    }
    return chips;
  }, [membersTable, teams]);

  const openMemberDetail = async (row: TeamMemberRow) => {
    setDetailLoading(true);
    setEditCapacity(String(row.maxActiveConversations));
    try {
      const detail = await teamApi.getMemberDetail(row.id, datePreset);
      setMemberDetail(detail);
      setEditCapacity(String(detail.member.maxActiveConversations));
    } catch (err: any) {
      toast({ title: "Error", message: err.message, type: "error" });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) return;
    setInviting(true);
    try {
      const res = await teamApi.createInvitation({
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
        teamId: inviteTeamId || undefined,
        maxActiveConversations: Number(inviteCapacity) || 10,
        welcomeMessage: inviteMessage.trim() || undefined,
      });
      setGeneratedInviteUrl(res.inviteUrl);
      toast({
        title: "Invitation Created",
        message:
          res.invitation.deliveryStatus === "sent"
            ? `Invitation emailed to ${res.invitation.email}.`
            : `Email delivery pending — copy the secure invite link to share with ${res.invitation.email}.`,
        type: "success",
      });
      setInviteName("");
      setInviteEmail("");
      setInviteMessage("");
      loadMeta();
    } catch (err: any) {
      toast({ title: "Invitation Failed", message: err.message, type: "error" });
    } finally {
      setInviting(false);
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    try {
      await teamApi.createTeam({ name: newTeamName.trim(), description: newTeamDesc.trim() });
      toast({ title: "Team Created", message: `${newTeamName.trim()} added.`, type: "success" });
      setNewTeamName("");
      setNewTeamDesc("");
      setShowTeamModal(false);
      loadMeta();
    } catch (err: any) {
      toast({ title: "Error", message: err.message, type: "error" });
    }
  };

  const handleDeleteTeam = async () => {
    if (!deletingTeamId) return;
    try {
      await teamApi.deleteTeam(deletingTeamId);
      toast({ title: "Team Deleted", message: "Members unassigned from deleted team.", type: "success" });
      setDeletingTeamId(null);
      loadMeta();
      membersTable.refetch();
    } catch (err: any) {
      toast({ title: "Error", message: err.message, type: "error" });
    }
  };

  const handleToggleSuspend = async (row: TeamMemberRow) => {
    const next = row.accountStatus === "active" ? "SUSPENDED" : "ACTIVE";
    try {
      await teamApi.updateAccountStatus(row.id, next);
      toast({
        title: next === "SUSPENDED" ? "Member Suspended" : "Member Reactivated",
        message: `${row.name} is now ${next.toLowerCase()}.`,
        type: "success",
      });
      membersTable.refetch();
      loadMeta();
    } catch (err: any) {
      toast({ title: "Action Failed", message: err.message, type: "error" });
    }
  };

  const handleConfirmRemoveMember = async () => {
    if (!removingMember) return;
    try {
      await teamApi.removeMember(removingMember.id, reassignToId || undefined);
      toast({ title: "Member Removed", message: `${removingMember.name} removed from roster.`, type: "success" });
      setRemovingMember(null);
      setReassignToId("");
      membersTable.refetch();
      loadMeta();
    } catch (err: any) {
      toast({ title: "Remove Failed", message: err.message, type: "error" });
    }
  };

  const columns: Column<TeamMemberRow>[] = [
    {
      header: "Agent",
      accessorKey: "name",
      sortable: true,
      sortKey: "name",
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-slate-800 dark:bg-slate-700 text-white flex items-center justify-center text-xs font-bold shrink-0">
            {row.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="font-bold text-slate-900 dark:text-white">{row.name}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.email}</div>
          </div>
        </div>
      ),
    },
    {
      header: "Role",
      accessorKey: "role",
      sortable: true,
      sortKey: "role",
      cell: (row) => (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          <Shield className="w-3 h-3 text-blue-600" />
          {row.role === "admin" ? "Owner" : row.role}
        </span>
      ),
    },
    {
      header: "Team",
      cell: (row) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{row.teamName}</span>
      ),
    },
    {
      header: "Presence",
      accessorKey: "status",
      sortable: true,
      sortKey: "status",
      cell: (row) => {
        const p = PRESENCE_STYLES[row.status] || PRESENCE_STYLES.offline;
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span className={cn("w-2 h-2 rounded-full", p.dot)} />
            <span>{p.label}</span>
          </span>
        );
      },
    },
    {
      header: "Account",
      accessorKey: "accountStatus",
      sortable: true,
      sortKey: "accountStatus",
      cell: (row) => <StatusBadge status={row.accountStatus} />,
    },
    {
      header: "Workload / Capacity",
      cell: (row) => (
        <div className="w-32 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {row.assignedActiveConversations} / {row.maxActiveConversations}
            </span>
            <span className="text-slate-400">{row.workloadPct}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                row.workloadPct >= 90 ? "bg-rose-500" : row.workloadPct >= 65 ? "bg-amber-500" : "bg-blue-600",
              )}
              style={{ width: `${row.workloadPct}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      header: "Last Active",
      accessorKey: "lastSeenAt",
      sortable: true,
      sortKey: "lastSeenAt",
      cell: (row) => (
        <span
          className="text-xs text-slate-500 dark:text-slate-400"
          title={formatDateTime(row.lastSeenAt)}
        >
          {formatRelativeTime(row.lastSeenAt)}
        </span>
      ),
    },
    {
      header: "Actions",
      className: "text-right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openMemberDetail(row)}
            className="h-7 px-2 text-xs gap-1"
            title="View Agent Details"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Details</span>
          </Button>
          {canManageMembers && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleToggleSuspend(row)}
                className="h-7 px-2 text-xs"
                title={row.accountStatus === "active" ? "Suspend Member" : "Reactivate Member"}
              >
                {row.accountStatus === "active" ? (
                  <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                ) : (
                  <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setRemovingMember(row);
                  setReassignToId("");
                }}
                className="h-7 px-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                title="Remove Member"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <ClientLayout>
      <div className="space-y-6">
        <UsageLimitWarning limitKey="seats.max" resourceLabel="team member seats" />
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                <UserCheck className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Support Team &amp; Agent Management
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Manage team roles, agent availability, conversation capacity, invitations, and SLA performance.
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
            {canCreateTeam && (
              <Button variant="outline" size="sm" onClick={() => setShowTeamModal(true)} className="gap-1.5">
                <FolderPlus className="w-4 h-4" />
                <span>Create Team</span>
              </Button>
            )}
            {canInvite && (
              <Button
                size="sm"
                onClick={() => {
                  setGeneratedInviteUrl(null);
                  setShowInviteModal(true);
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Invite Team Member</span>
              </Button>
            )}
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <span>Total Agents</span>
              <span title="Total active and invited members in your organization">
                <Info className="w-3.5 h-3.5 text-slate-400" />
              </span>
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {overviewLoading ? "—" : formatNumber(overview?.totalAgents ?? 0)}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {overview ? `${overview.activeAgents} active • ${overview.assignedToTeams} in teams` : "Loading..."}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <span>Online Now</span>
              <span title="Agents with an active heartbeat within the last 2 minutes">
                <Info className="w-3.5 h-3.5 text-slate-400" />
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {overviewLoading ? "—" : formatNumber(overview?.onlineNow ?? 0)}
              </span>
              <span className="text-xs text-slate-400">
                ({overview?.acceptingConversations ?? 0} accepting)
              </span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Real-time presence tracked</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <span>Live Active Chats</span>
              <span title="Open and pending conversations across all channels">
                <Info className="w-3.5 h-3.5 text-slate-400" />
              </span>
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {overviewLoading ? "—" : formatNumber(overview?.liveActiveChats ?? 0)}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {overview
                ? `${overview.openConversations} open • ${overview.pendingConversations} pending • ${overview.unassignedConversations} unassigned`
                : "Loading..."}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <span>Avg First Response</span>
              <span title="Elapsed time between first customer message and first human agent reply">
                <Info className="w-3.5 h-3.5 text-slate-400" />
              </span>
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {overviewLoading ? "—" : formatDuration(overview?.avgFirstResponseSeconds ?? null)}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {overview?.slaChangePct !== null && overview?.slaChangePct !== undefined
                ? `${overview.slaChangePct > 0 ? "+" : ""}${overview.slaChangePct}% vs previous period`
                : "Calculated from human replies"}
            </div>
          </div>
        </div>

        {/* Workspace Tabs */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200/80 dark:border-slate-700/50">
          {(
            [
              { id: "roster", label: "Team Roster" },
              { id: "teams", label: `Teams (${teams.length})` },
              { id: "invitations", label: `Invitations (${invitations.filter((i) => i.status === "pending").length})` },
            ] as { id: WorkspaceTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "px-3 py-1.5 text-xs font-semibold rounded-md transition-colors",
                tab === t.id
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "roster" && (
          <DataTable
            data={membersTable.data}
            columns={columns}
            searchPlaceholder="Search agent name or email..."
            tableClassName="min-w-[1000px]"
            pagination={membersTable.pagination}
            onPageChange={membersTable.setPage}
            onPageSizeChange={membersTable.setLimit}
            searchValue={membersTable.search}
            onSearchChange={membersTable.setSearch}
            sortBy={membersTable.sortBy}
            sortOrder={membersTable.sortOrder}
            onSortChange={membersTable.toggleSort}
            isLoading={membersTable.isLoading}
            loadingText="Loading team roster..."
            error={membersTable.error}
            onRetry={membersTable.refetch}
            activeFilterChips={activeFilterChips}
            onClearAllFilters={membersTable.clearFilters}
            filters={
              <div className="flex flex-wrap items-center gap-2">
                <SelectFilter
                  value={membersTable.filters.role || "all"}
                  onChange={(val) => membersTable.setFilter("role", val)}
                  ariaLabel="Role filter"
                  options={[
                    { value: "all", label: "All Roles" },
                    { value: "ADMIN", label: "Owner / Admin" },
                    { value: "MANAGER", label: "Manager" },
                    { value: "AGENT", label: "Agent" },
                  ]}
                />
                <SelectFilter
                  value={membersTable.filters.status || "all"}
                  onChange={(val) => membersTable.setFilter("status", val)}
                  ariaLabel="Presence filter"
                  options={[
                    { value: "all", label: "All Presence" },
                    { value: "ONLINE", label: "Online" },
                    { value: "AWAY", label: "Away" },
                    { value: "BUSY", label: "Busy" },
                    { value: "OFFLINE", label: "Offline" },
                  ]}
                />
                <SelectFilter
                  value={membersTable.filters.accountStatus || "all"}
                  onChange={(val) => membersTable.setFilter("accountStatus", val)}
                  ariaLabel="Account status filter"
                  options={[
                    { value: "all", label: "All Accounts" },
                    { value: "ACTIVE", label: "Active" },
                    { value: "SUSPENDED", label: "Suspended" },
                  ]}
                />
                <SelectFilter
                  value={membersTable.filters.teamId || "all"}
                  onChange={(val) => membersTable.setFilter("teamId", val)}
                  ariaLabel="Team filter"
                  options={[
                    { value: "all", label: "All Teams" },
                    ...teams.map((t) => ({ value: t.id, label: t.name })),
                  ]}
                />
              </div>
            }
          />
        )}

        {tab === "teams" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {teams.map((team) => {
              const assignedChannels = team.assignedChannels || [];
              const managers = team.managers || [];
              return (
                <div
                  key={team.id}
                  className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                          <Users className="w-4 h-4 text-blue-600" />
                          <span>{team.name}</span>
                        </div>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {team.memberCount} members
                          {typeof team.onlineMembersCount === "number"
                            ? ` (${team.onlineMembersCount} online)`
                            : ""}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        {team.description || "Support and conversation routing team"}
                      </p>
                    </div>

                    {/* Team Stats */}
                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 dark:bg-slate-800/50 rounded-lg p-2.5">
                      <div>
                        <span className="text-slate-400 block">Active Chats</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {team.activeConversations ?? 0}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Unassigned Queue</span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          {team.unassignedConversations ?? 0}
                        </span>
                      </div>
                    </div>

                    {/* Managers */}
                    {managers.length > 0 && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Managers:{" "}
                        </span>
                        {managers.map((m) => m.name).join(", ")}
                      </div>
                    )}

                    {/* Assigned Channels */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Assigned Channels ({assignedChannels.length})
                        </span>
                      </div>
                      {assignedChannels.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic">
                          No social channels assigned yet.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {assignedChannels.map((ch) => (
                            <span
                              key={ch.id}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                ch.isDefaultRoutingTeam
                                  ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                                  : "bg-blue-50/70 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-800"
                              }`}
                            >
                              {ch.isDefaultRoutingTeam && "★ "}
                              {ch.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
                    <span>Created {formatDate(team.createdAt, false)}</span>
                    <div className="flex items-center gap-3">
                      {canManageTeamChannels && (
                        <button
                          type="button"
                          onClick={() => openTeamChannelsModal(team)}
                          className="text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                        >
                          Manage Channels
                        </button>
                      )}
                      {canManageMembers && (
                        <button
                          type="button"
                          onClick={() => setDeletingTeamId(team.id)}
                          className="text-rose-500 hover:underline font-semibold"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === "invitations" && (
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {invitations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No invitations sent yet.</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900 dark:text-white">{inv.name}</span>
                        <span className="text-slate-500">{inv.email}</span>
                        <StatusBadge status={inv.status} />
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase font-semibold">
                          {inv.invitedRole}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Team: {inv.teamName} • Delivery:{" "}
                        <span className="font-medium">
                          {inv.deliveryStatus === "pending_delivery"
                            ? "Pending email (share link manually)"
                            : inv.deliveryStatus}
                        </span>{" "}
                        • Expires {formatDate(inv.expiresAt)}
                      </div>
                    </div>

                    {inv.status === "pending" && canInvite && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            try {
                              const res = await teamApi.resendInvitation(inv.id);
                              navigator.clipboard.writeText(res.inviteUrl);
                              toast({
                                title: "Invitation Regenerated",
                                message: "New single-use invite link copied to clipboard.",
                                type: "success",
                              });
                              loadMeta();
                            } catch (err: any) {
                              toast({ title: "Error", message: err.message, type: "error" });
                            }
                          }}
                          className="h-7 text-xs gap-1"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Resend / Copy Link</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            try {
                              await teamApi.revokeInvitation(inv.id);
                              toast({ title: "Invitation Revoked", message: `${inv.email} revoked.`, type: "info" });
                              loadMeta();
                            } catch (err: any) {
                              toast({ title: "Error", message: err.message, type: "error" });
                            }
                          }}
                          className="h-7 text-xs gap-1 text-rose-600"
                        >
                          <XCircle className="w-3 h-3" />
                          <span>Revoke</span>
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Invite Member Modal */}
      <Modal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        size="md"
        title="Invite Team Member"
        description="Send a secure, single-use invitation link to join your organization."
      >
        {generatedInviteUrl ? (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
              Invitation created. Share this single-use link with your team member to set their password and activate their account:
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] break-all">
              {generatedInviteUrl}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowInviteModal(false)}>
                Close
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(generatedInviteUrl);
                  toast({ title: "Copied", message: "Invite link copied to clipboard.", type: "success" });
                }}
                className="bg-blue-600 text-white gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Invite Link</span>
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleInviteSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
              <Input value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="e.g. Ananya Sharma" required />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
              <Input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="ananya@company.com" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Role</label>
                <SelectFilter
                  value={inviteRole}
                  onChange={setInviteRole}
                  options={[
                    { value: "AGENT", label: "Agent" },
                    { value: "MANAGER", label: "Manager" },
                    { value: "ADMIN", label: "Organization Owner" },
                  ]}
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Max Capacity</label>
                <Input type="number" min={1} max={200} value={inviteCapacity} onChange={(e) => setInviteCapacity(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Team Assignment</label>
              <SelectFilter
                value={inviteTeamId}
                onChange={setInviteTeamId}
                options={[
                  { value: "", label: "Unassigned" },
                  ...teams.map((t) => ({ value: t.id, label: t.name })),
                ]}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Welcome Message (Optional)</label>
              <textarea
                rows={2}
                value={inviteMessage}
                onChange={(e) => setInviteMessage(e.target.value)}
                placeholder="Welcome to our support desk!"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowInviteModal(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={inviting} className="bg-blue-600 text-white gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                <span>{inviting ? "Creating..." : "Create Invitation"}</span>
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Create Team Modal */}
      <Modal isOpen={showTeamModal} onClose={() => setShowTeamModal(false)} size="sm" title="Create Team">
        <form onSubmit={handleCreateTeam} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Team Name</label>
            <Input value={newTeamName} onChange={(e) => setNewTeamName(e.target.value)} placeholder="e.g. Enterprise Sales" required />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Description</label>
            <Input value={newTeamDesc} onChange={(e) => setNewTeamDesc(e.target.value)} placeholder="Handles high-priority inquiries" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowTeamModal(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" className="bg-blue-600 text-white">
              Create Team
            </Button>
          </div>
        </form>
      </Modal>

      {/* Agent Detail Modal */}
      <Modal
        isOpen={Boolean(memberDetail) || detailLoading}
        onClose={() => setMemberDetail(null)}
        size="lg"
        title={memberDetail?.member.name || "Agent Details"}
        description={memberDetail ? `${memberDetail.member.email} • Joined ${formatDate(memberDetail.member.createdAt, false)}` : ""}
      >
        {detailLoading ? (
          <div className="py-8 text-center text-xs text-slate-500">Loading agent details...</div>
        ) : (
          memberDetail && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Total Handled", val: memberDetail.performance.totalHandled },
                  { label: "Resolved", val: memberDetail.performance.resolved },
                  { label: "Avg First Response", val: formatDuration(memberDetail.performance.avgFirstResponseSeconds) },
                  { label: "Avg Resolution", val: formatDuration(memberDetail.performance.avgResolutionSeconds) },
                ].map((s) => (
                  <div key={s.label} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                    <div className="text-[11px] text-slate-500">{s.label}</div>
                    <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">{s.val}</div>
                  </div>
                ))}
              </div>

              {canManageMembers && (
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="font-bold text-slate-900 dark:text-white">Role, Team &amp; Capacity</div>
                  <div className="flex flex-wrap items-center gap-3">
                    <SelectFilter
                      label="Role"
                      value={memberDetail.member.role.toUpperCase()}
                      onChange={async (val) => {
                        try {
                          await teamApi.updateRole(memberDetail.member.id, val);
                          toast({ title: "Role Updated", message: "Member role updated.", type: "success" });
                          openMemberDetail(memberDetail.member);
                          membersTable.refetch();
                        } catch (err: any) {
                          toast({ title: "Error", message: err.message, type: "error" });
                        }
                      }}
                      options={[
                        { value: "AGENT", label: "Agent" },
                        { value: "MANAGER", label: "Manager" },
                        { value: "ADMIN", label: "Owner" },
                      ]}
                    />
                    <SelectFilter
                      label="Team"
                      value={memberDetail.member.teamId || ""}
                      onChange={async (val) => {
                        try {
                          await teamApi.updateMemberTeam(memberDetail.member.id, val || null);
                          toast({ title: "Team Updated", message: "Team assignment saved.", type: "success" });
                          openMemberDetail(memberDetail.member);
                          membersTable.refetch();
                          loadMeta();
                        } catch (err: any) {
                          toast({ title: "Error", message: err.message, type: "error" });
                        }
                      }}
                      options={[
                        { value: "", label: "Unassigned" },
                        ...teams.map((t) => ({ value: t.id, label: t.name })),
                      ]}
                    />
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        min={1}
                        max={200}
                        value={editCapacity}
                        onChange={(e) => setEditCapacity(e.target.value)}
                        className="w-20 h-9"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          try {
                            await teamApi.updateCapacity(memberDetail.member.id, Number(editCapacity) || 10);
                            toast({ title: "Capacity Updated", message: "Agent capacity saved.", type: "success" });
                            openMemberDetail(memberDetail.member);
                            membersTable.refetch();
                          } catch (err: any) {
                            toast({ title: "Error", message: err.message, type: "error" });
                          }
                        }}
                      >
                        Save Cap
                      </Button>
                    </div>
                  </div>

                  {/* Multi-Team Membership */}
                  {teams.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Multi-Team Memberships (grants channel access across all selected teams)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {teams.map((t) => {
                          const currentIds =
                            memberDetail.member.teamIds && memberDetail.member.teamIds.length > 0
                              ? memberDetail.member.teamIds
                              : memberDetail.member.teamId
                              ? [memberDetail.member.teamId]
                              : [];
                          const isChecked = currentIds.includes(t.id);
                          return (
                            <label
                              key={t.id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                                isChecked
                                  ? "bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-950/40 dark:border-blue-700 dark:text-blue-300"
                                  : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={async () => {
                                  const nextIds = isChecked
                                    ? currentIds.filter((id) => id !== t.id)
                                    : [...currentIds, t.id];
                                  try {
                                    await teamApi.updateMemberTeams(memberDetail.member.id, nextIds);
                                    toast({
                                      title: "Teams Updated",
                                      message: "Multi-team membership saved.",
                                      type: "success",
                                    });
                                    openMemberDetail(memberDetail.member);
                                    membersTable.refetch();
                                    loadMeta();
                                  } catch (err: any) {
                                    toast({ title: "Error", message: err.message, type: "error" });
                                  }
                                }}
                              />
                              <span>{t.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Manager Channel Management Permission */}
                  {memberDetail.member.role === "manager" && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          Allow Channel-Team Assignment
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Grants this Manager permission to assign/unassign channels to teams.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={(memberDetail.member.customPermissions || []).includes(
                          "teams.manage_channels",
                        )}
                        onChange={async (e) => {
                          const existing = memberDetail.member.customPermissions || [];
                          const nextPerms = e.target.checked
                            ? Array.from(new Set([...existing, "teams.manage_channels", "channels.assign_teams"]))
                            : existing.filter(
                                (p) => p !== "teams.manage_channels" && p !== "channels.assign_teams",
                              );
                          try {
                            await teamApi.updateMemberPermissions(memberDetail.member.id, nextPerms);
                            toast({
                              title: "Permissions Updated",
                              message: "Manager channel permission updated.",
                              type: "success",
                            });
                            openMemberDetail(memberDetail.member);
                            membersTable.refetch();
                          } catch (err: any) {
                            toast({ title: "Error", message: err.message, type: "error" });
                          }
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <div className="font-bold text-slate-900 dark:text-white mb-2">Recent Assignment History</div>
                {memberDetail.assignmentHistory.length === 0 ? (
                  <div className="text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                    No assignment history recorded yet.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {memberDetail.assignmentHistory.map((h, i) => (
                      <div key={i} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-white">{h.customerName}</span>{" "}
                          <span className="text-slate-500">
                            ({h.previousAssigneeName} → {h.newAssigneeName})
                          </span>
                          <div className="text-[11px] text-slate-400">
                            Assigned by {h.assignedByName}
                            {h.reason ? ` • ${h.reason}` : ""}
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatDate(h.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </Modal>

      {/* Remove Member Modal with Reassignment */}
      <Modal
        isOpen={Boolean(removingMember)}
        onClose={() => setRemovingMember(null)}
        size="sm"
        title={`Remove ${removingMember?.name}`}
        description="Optionally reassign active conversations before removing this member."
      >
        {removingMember && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 dark:text-slate-300">
              This member currently has <strong>{removingMember.assignedActiveConversations}</strong> active conversations. Historical messages and audit logs will be preserved.
            </p>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Reassign Active Conversations To
              </label>
              <SelectFilter
                value={reassignToId}
                onChange={setReassignToId}
                options={[
                  { value: "", label: "Leave Unassigned" },
                  ...membersTable.data
                    .filter((m) => m.id !== removingMember.id && m.accountStatus === "active")
                    .map((m) => ({ value: m.id, label: m.name })),
                ]}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setRemovingMember(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmRemoveMember}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                Confirm Remove
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingTeamId)}
        onClose={() => setDeletingTeamId(null)}
        onConfirm={handleDeleteTeam}
        title="Delete Team"
        description="Members in this team will be unassigned from the team, but their accounts and conversations will remain intact."
        confirmText="Delete Team"
        variant="destructive"
      />

      {/* Team Assigned Channels Modal */}
      <Modal
        isOpen={Boolean(channelModalTeam)}
        onClose={() => setChannelModalTeam(null)}
        size="md"
        title={`Assigned Channels — ${channelModalTeam?.name || ""}`}
        description="Select which social accounts members of this team can access in their Unified Inbox."
      >
        <div className="space-y-4 text-xs">
          {teamChannelsLoading ? (
            <div className="py-8 text-center text-slate-500">Loading organization channels...</div>
          ) : teamChannelItems.length === 0 ? (
            <div className="py-6 text-center text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
              No social channels connected yet. Connect channels first on the Connected Channels page.
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {teamChannelItems.map((ch) => {
                const isSelected = selectedTeamChannelIds.includes(ch.id);
                const isDefault = defaultForChannelIds.includes(ch.id);
                return (
                  <div
                    key={ch.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border ${
                      isSelected
                        ? "border-blue-400 bg-blue-50/50 dark:bg-blue-950/20"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          setSelectedTeamChannelIds((prev) =>
                            prev.includes(ch.id)
                              ? prev.filter((id) => id !== ch.id)
                              : [...prev, ch.id],
                          );
                          if (isSelected) {
                            setDefaultForChannelIds((prev) => prev.filter((id) => id !== ch.id));
                          }
                        }}
                      />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {ch.name}{" "}
                          <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {ch.channelType}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {ch.username ? `${ch.username} · ` : ""}
                          {ch.identifier}
                        </div>
                      </div>
                    </label>
                    {isSelected && (
                      <button
                        type="button"
                        onClick={() =>
                          setDefaultForChannelIds((prev) =>
                            prev.includes(ch.id)
                              ? prev.filter((id) => id !== ch.id)
                              : [...prev, ch.id],
                          )
                        }
                        className={`px-2 py-1 rounded-full text-[10px] font-medium border ${
                          isDefault
                            ? "bg-amber-50 text-amber-700 border-amber-300"
                            : "text-slate-500 border-slate-200"
                        }`}
                      >
                        {isDefault ? "★ Default Team" : "Set Default"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setChannelModalTeam(null)}
              disabled={teamChannelsSaving}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveTeamChannels}
              disabled={teamChannelsSaving || teamChannelsLoading}
            >
              {teamChannelsSaving ? "Saving..." : "Save Assigned Channels"}
            </Button>
          </div>
        </div>
      </Modal>
    </ClientLayout>
  );
}
