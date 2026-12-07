"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useServerTable } from "@/hooks/useServerTable";
import { useToast } from "@/components/ui/ToastContext";
import { DataTable, Column, ActiveFilterChip } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  widgetsApi,
  type AdminWidgetListItem,
  type PlatformWidgetSettings,
} from "@/lib/widgets-api";
import { formatDate, formatNumber, formatRelativeTime } from "@/lib/utils";
import { PauseCircle, PlayCircle, Settings, ShieldAlert } from "lucide-react";

export default function AdminWidgetsPage() {
  const { toast } = useToast();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<PlatformWidgetSettings>({
    maxWidgetsPerOrg: 5,
    allowPoweredByRemoval: true,
    defaultPoweredByText: "Powered by Noxira",
    enableAttachments: true,
  });
  const [eventsModal, setEventsModal] = useState<{
    name: string;
    events: Array<{ eventType: string; metadata: unknown; occurredAt: string }>;
  } | null>(null);

  const widgetsTable = useServerTable<AdminWidgetListItem>({
    endpoint: "/admin/website-widgets",
    defaultSortBy: "createdAt",
    defaultSortOrder: "desc",
    defaultLimit: 10,
    initialFilters: { status: "all" },
  });

  useEffect(() => {
    widgetsApi.adminGetSettings().then(setSettings).catch(() => {});
  }, []);

  const activeFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (widgetsTable.search.trim()) {
      chips.push({
        key: "search",
        label: `Search: ${widgetsTable.search.trim()}`,
        onRemove: () => widgetsTable.setSearch(""),
      });
    }
    if (widgetsTable.filters.status && widgetsTable.filters.status !== "all") {
      chips.push({
        key: "status",
        label: `Status: ${widgetsTable.filters.status}`,
        onRemove: () => widgetsTable.setFilter("status", "all"),
      });
    }
    return chips;
  }, [widgetsTable]);

  const handleTogglePolicyPause = async (row: AdminWidgetListItem) => {
    const paused = !row.policyPausedReason;
    try {
      await widgetsApi.adminTogglePolicyPause(
        row.id,
        paused,
        paused ? "Paused by platform administrator for policy review" : undefined,
      );
      toast({
        title: paused ? "Widget Policy-Paused" : "Policy Pause Lifted",
        message: `${row.name} (${row.organizationName}) updated.`,
        type: "success",
      });
      widgetsTable.refetch();
    } catch (err: any) {
      toast({ title: "Error", message: err.message, type: "error" });
    }
  };

  const handleViewSecurityEvents = async (row: AdminWidgetListItem) => {
    try {
      const events = await widgetsApi.adminGetSecurityEvents(row.id);
      setEventsModal({ name: row.name, events });
    } catch (err: any) {
      toast({ title: "Error", message: err.message, type: "error" });
    }
  };

  const handleSaveSettings = async () => {
    try {
      const updated = await widgetsApi.adminUpdateSettings(settings);
      setSettings(updated);
      setSettingsOpen(false);
      toast({ title: "Settings Saved", message: "Platform widget limits updated.", type: "success" });
    } catch (err: any) {
      toast({ title: "Error", message: err.message, type: "error" });
    }
  };

  const columns: Column<AdminWidgetListItem>[] = [
    {
      header: "Widget Name",
      accessorKey: "name",
      sortable: true,
      sortKey: "name",
      cell: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">{row.name}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {row.primaryDomain} ({row.domainsCount} domains)
          </div>
        </div>
      ),
    },
    {
      header: "Organization",
      cell: (row) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-slate-100">{row.organizationName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.organizationEmail}</div>
        </div>
      ),
    },
    {
      header: "Status",
      accessorKey: "status",
      sortable: true,
      sortKey: "status",
      cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      header: "Installation",
      cell: (row) => (
        <span className="text-xs font-medium capitalize text-slate-700 dark:text-slate-300">
          {row.installationStatus.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      header: "Conversations",
      cell: (row) => <span className="font-semibold">{formatNumber(row.totalConversations)}</span>,
    },
    {
      header: "Last Activity",
      accessorKey: "lastActivityAt",
      sortable: true,
      sortKey: "lastActivityAt",
      cell: (row) => (
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {row.lastActivityAt ? formatRelativeTime(row.lastActivityAt) : "—"}
        </span>
      ),
    },
    {
      header: "Created",
      accessorKey: "createdAt",
      sortable: true,
      sortKey: "createdAt",
      cell: (row) => (
        <span className="text-xs text-slate-500 dark:text-slate-400">{formatDate(row.createdAt, false)}</span>
      ),
    },
    {
      header: "Actions",
      className: "text-right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleViewSecurityEvents(row)}
            className="h-7 px-2 text-xs gap-1"
            title="Security Events"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Events</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleTogglePolicyPause(row)}
            className="h-7 px-2.5 text-xs gap-1"
          >
            {row.policyPausedReason ? (
              <>
                <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>Resume</span>
              </>
            ) : (
              <>
                <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                <span>Policy Pause</span>
              </>
            )}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Website Chat Widgets
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Monitor organization live chat widgets, installation health, security events, and platform limits
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => setSettingsOpen(true)} className="gap-1.5">
          <Settings className="w-3.5 h-3.5" />
          <span>Platform Limits</span>
        </Button>
      </div>

      <DataTable
        data={widgetsTable.data}
        columns={columns}
        searchPlaceholder="Search widget, organization, domain..."
        tableClassName="min-w-[1000px]"
        pagination={widgetsTable.pagination}
        onPageChange={widgetsTable.setPage}
        onPageSizeChange={widgetsTable.setLimit}
        searchValue={widgetsTable.search}
        onSearchChange={widgetsTable.setSearch}
        sortBy={widgetsTable.sortBy}
        sortOrder={widgetsTable.sortOrder}
        onSortChange={widgetsTable.toggleSort}
        isLoading={widgetsTable.isLoading}
        loadingText="Loading platform website widgets..."
        error={widgetsTable.error}
        onRetry={widgetsTable.refetch}
        activeFilterChips={activeFilterChips}
        onClearAllFilters={widgetsTable.clearFilters}
        filters={
          <SelectFilter
            value={widgetsTable.filters.status || "all"}
            onChange={(val) => widgetsTable.setFilter("status", val)}
            ariaLabel="Widget status filter"
            options={[
              { value: "all", label: "All Status" },
              { value: "published", label: "Published" },
              { value: "draft", label: "Draft" },
              { value: "paused", label: "Paused" },
            ]}
          />
        }
      />

      <Modal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        size="md"
        title="Platform Widget Settings"
        description="Control widget quotas and global branding defaults across all organizations."
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Max Widgets Per Organization
            </label>
            <Input
              type="number"
              min={1}
              max={100}
              value={settings.maxWidgetsPerOrg}
              onChange={(e) =>
                setSettings((s) => ({ ...s, maxWidgetsPerOrg: Number(e.target.value) || 5 }))
              }
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Default Powered-by Text
            </label>
            <Input
              value={settings.defaultPoweredByText}
              onChange={(e) => setSettings((s) => ({ ...s, defaultPoweredByText: e.target.value }))}
            />
          </div>
          <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.allowPoweredByRemoval}
              onChange={(e) =>
                setSettings((s) => ({ ...s, allowPoweredByRemoval: e.target.checked }))
              }
            />
            Allow organizations to hide Powered-by branding
          </label>
          <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.enableAttachments}
              onChange={(e) => setSettings((s) => ({ ...s, enableAttachments: e.target.checked }))}
            />
            Enable visitor file attachments globally
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setSettingsOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSaveSettings} className="bg-blue-600 text-white">
              Save Settings
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!eventsModal}
        onClose={() => setEventsModal(null)}
        size="md"
        title={`Security Events: ${eventsModal?.name}`}
      >
        <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
          {!eventsModal?.events.length ? (
            <div className="text-slate-500 text-center py-6">No security events recorded.</div>
          ) : (
            eventsModal.events.map((e, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                  <span>{e.eventType}</span>
                  <span className="text-[11px] text-slate-400">{formatDate(e.occurredAt)}</span>
                </div>
                {Boolean(e.metadata) && (
                  <div className="text-[11px] text-slate-500 mt-1 font-mono">
                    {JSON.stringify(e.metadata)}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Modal>
    </AdminLayout>
  );
}
