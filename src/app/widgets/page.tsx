"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useFeatureAccess } from "@/lib/entitlement-context";
import { LockedFeaturePage } from "@/components/billing/LockedFeaturePage";
import { UsageLimitWarning } from "@/components/billing/UsageLimitWarning";
import { useAppStore } from "@/lib/store";
import { useServerTable } from "@/hooks/useServerTable";
import { useToast } from "@/components/ui/ToastContext";
import { DataTable, Column, ActiveFilterChip } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { widgetsApi, type WebsiteWidgetListItem } from "@/lib/widgets-api";
import { formatDate, formatNumber, formatRelativeTime } from "@/lib/utils";
import {
  CheckCircle2,
  Code2,
  Copy,
  Edit3,
  Globe,
  PauseCircle,
  PlayCircle,
  Plus,
  Trash2,
} from "lucide-react";

export default function WebsiteWidgetsPage() {
  const router = useRouter();
  const { activeCustomer } = useAppStore();
  const { toast } = useToast();

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [snippetModal, setSnippetModal] = useState<{ name: string; snippet: string } | null>(null);

  const widgetsTable = useServerTable<WebsiteWidgetListItem>({
    endpoint: "/client/website-widgets",
    defaultSortBy: "createdAt",
    defaultSortOrder: "desc",
    defaultLimit: 10,
    initialFilters: { status: "all" },
    enabled: Boolean(activeCustomer?.id),
  });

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

  const handleOpenSnippet = async (row: WebsiteWidgetListItem) => {
    try {
      const info = await widgetsApi.getInstallation(row.id);
      setSnippetModal({ name: row.name, snippet: info.snippet });
    } catch (err: any) {
      toast({ title: "Error", message: err.message, type: "error" });
    }
  };

  const handleTogglePause = async (row: WebsiteWidgetListItem) => {
    try {
      const paused = row.status !== "paused";
      await widgetsApi.togglePause(row.id, paused);
      toast({
        title: paused ? "Widget Paused" : "Widget Activated",
        message: `${row.name} has been ${paused ? "paused" : "activated"}.`,
        type: "success",
      });
      widgetsTable.refetch();
    } catch (err: any) {
      toast({ title: "Action Failed", message: err.message, type: "error" });
    }
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      await widgetsApi.remove(deletingId);
      toast({ title: "Widget Deleted", message: "Website widget removed.", type: "success" });
      setDeletingId(null);
      widgetsTable.refetch();
    } catch (err: any) {
      toast({ title: "Delete Failed", message: err.message, type: "error" });
    }
  };

  const columns: Column<WebsiteWidgetListItem>[] = [
    {
      header: "Widget Name",
      accessorKey: "name",
      sortable: true,
      sortKey: "name",
      cell: (row) => (
        <Link href={`/widgets/${row.id}`} className="group block">
          <div className="font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
            {row.name}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {row.publishedVersion > 0 ? `Published v${row.publishedVersion}` : "Not yet published"}
          </div>
        </Link>
      ),
    },
    {
      header: "Website / Domain",
      cell: (row) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
          <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-medium">{row.primaryDomain}</span>
          {row.domains.length > 1 && (
            <span className="text-[10px] text-slate-400">+{row.domains.length - 1}</span>
          )}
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
        <span
          className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${
            row.installationStatus === "installed"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
              : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
          }`}
        >
          {row.installationStatus === "installed" && <CheckCircle2 className="w-3 h-3" />}
          {row.installationStatus === "installed" ? "Installed" : "Pending Setup"}
        </span>
      ),
    },
    {
      header: "Conversations",
      accessorKey: "totalConversations",
      cell: (row) => (
        <span className="font-semibold text-slate-900 dark:text-white">
          {formatNumber(row.totalConversations)}
        </span>
      ),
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
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {formatDate(row.createdAt, false)}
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
            onClick={() => router.push(`/widgets/${row.id}`)}
            className="h-7 px-2 text-xs gap-1"
            title="Edit Widget"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleOpenSnippet(row)}
            className="h-7 px-2 text-xs"
            title="Copy Installation Code"
          >
            <Code2 className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleTogglePause(row)}
            className="h-7 px-2 text-xs"
            title={row.status === "paused" ? "Activate Widget" : "Pause Widget"}
          >
            {row.status === "paused" ? (
              <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDeletingId(row.id)}
            className="h-7 px-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            title="Delete Widget"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const widgetAccess = useFeatureAccess("channels.website_widget", "widgets.max");

  return (
    <ClientLayout>
      {!widgetAccess.enabled ? (
        <LockedFeaturePage
          title="Website Chat Widgets"
          description="Embed live chat widgets on your websites and route visitor conversations into Unified Inbox."
          requiredPlan={widgetAccess.requiredPlan}
        />
      ) : (
      <>
      <UsageLimitWarning limitKey="widgets.max" resourceLabel="website widgets" />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Website Chat Widgets
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Build, customize, and install live chat widgets on your websites. All visitor chats route directly into Unified Inbox.
          </p>
        </div>

        <Link href="/widgets/new">
          <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5">
            <Plus className="w-4 h-4" />
            <span>Create Widget</span>
          </Button>
        </Link>
      </div>

      <DataTable
        data={widgetsTable.data}
        columns={columns}
        searchPlaceholder="Search widget name or domain..."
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
        loadingText="Loading website chat widgets..."
        error={widgetsTable.error}
        onRetry={widgetsTable.refetch}
        activeFilterChips={activeFilterChips}
        onClearAllFilters={widgetsTable.clearFilters}
        emptyTitle="No website chat widgets yet"
        emptyDescription="Create your first website chat widget to start capturing visitor conversations in your Unified Inbox."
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
        isOpen={!!snippetModal}
        onClose={() => setSnippetModal(null)}
        size="lg"
        title={`Install "${snippetModal?.name}"`}
        description="Paste this script before </body> or in your website root layout."
      >
        {snippetModal && (
          <div className="space-y-3">
            <pre className="p-3.5 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
              {snippetModal.snippet}
            </pre>
            <div className="flex justify-end">
              <Button
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(snippetModal.snippet);
                  toast({ title: "Copied", message: "Installation snippet copied.", type: "success" });
                }}
                className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Snippet</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!deletingId}
        onClose={() => setDeletingId(null)}
        onConfirm={handleDelete}
        title="Delete Website Chat Widget"
        description="This will disable the live widget on your website. Existing conversations in Inbox will remain preserved."
        confirmText="Delete Widget"
        variant="destructive"
      />
      </>
      )}
    </ClientLayout>
  );
}
