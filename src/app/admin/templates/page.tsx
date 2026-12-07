"use client";

import React, { useMemo } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useAppStore } from "@/lib/store";
import { useServerTable } from "@/hooks/useServerTable";
import { useToast } from "@/components/ui/ToastContext";
import { formatDate } from "@/lib/utils";
import { DataTable, Column, ActiveFilterChip } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Template } from "@/types";
import { Check, X, Send, MessageCircle } from "lucide-react";

export default function AdminTemplatesPage() {
  const { updateTemplateStatus } = useAppStore();
  const { toast } = useToast();

  const templatesTable = useServerTable<Template>({
    endpoint: "/campaigns/templates",
    defaultSortBy: "createdDate",
    defaultSortOrder: "desc",
    defaultLimit: 10,
    initialFilters: { channel: "all", status: "all", category: "all" },
  });

  const activeFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (templatesTable.search.trim()) {
      chips.push({
        key: "search",
        label: `Search: ${templatesTable.search.trim()}`,
        onRemove: () => templatesTable.setSearch(""),
      });
    }
    if (templatesTable.filters.channel && templatesTable.filters.channel !== "all") {
      chips.push({
        key: "channel",
        label: `Channel: ${templatesTable.filters.channel.toUpperCase()}`,
        onRemove: () => templatesTable.setFilter("channel", "all"),
      });
    }
    if (templatesTable.filters.status && templatesTable.filters.status !== "all") {
      chips.push({
        key: "status",
        label: `Status: ${templatesTable.filters.status}`,
        onRemove: () => templatesTable.setFilter("status", "all"),
      });
    }
    if (templatesTable.filters.category && templatesTable.filters.category !== "all") {
      chips.push({
        key: "category",
        label: `Category: ${templatesTable.filters.category}`,
        onRemove: () => templatesTable.setFilter("category", "all"),
      });
    }
    return chips;
  }, [templatesTable]);

  const handleApprove = (id: string, name: string) => {
    updateTemplateStatus(id, "approved");
    toast({ title: "Template Approved", message: `${name} approved for broadcast.`, type: "success" });
    setTimeout(() => templatesTable.refetch(), 300);
  };

  const handleReject = (id: string, name: string) => {
    updateTemplateStatus(id, "rejected");
    toast({ title: "Template Rejected", message: `${name} rejected for compliance.`, type: "error" });
    setTimeout(() => templatesTable.refetch(), 300);
  };

  const columns: Column<Template>[] = [
    {
      header: "Template Name",
      accessorKey: "name",
      sortable: true,
      sortKey: "name",
      cell: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-slate-100">{row.name}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-sm">{row.content}</div>
        </div>
      ),
    },
    {
      header: "Channel",
      accessorKey: "channel",
      sortable: true,
      sortKey: "channel",
      cell: (row) => (
        <span
          className={`inline-flex items-center gap-1 font-bold text-xs uppercase ${
            row.channel === "whatsapp" ? "text-[#075E54] dark:text-emerald-400" : "text-blue-600 dark:text-blue-400"
          }`}
        >
          {row.channel === "whatsapp" ? (
            <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
          ) : (
            <Send className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          )}
          {row.channel}
        </span>
      ),
    },
    {
      header: "Category",
      accessorKey: "category",
      sortable: true,
      sortKey: "category",
      cell: (row) => (
        <span className="text-xs uppercase font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700/60">
          {row.category}
        </span>
      ),
    },
    {
      header: "Language",
      accessorKey: "language",
      cell: (row) => <span className="text-slate-600 dark:text-slate-400 text-xs">{row.language}</span>,
    },
    {
      header: "Status",
      accessorKey: "approvalStatus",
      sortable: true,
      sortKey: "approvalStatus",
      cell: (row) => <StatusBadge status={row.approvalStatus} />,
    },
    {
      header: "Created",
      accessorKey: "createdDate",
      sortable: true,
      sortKey: "createdDate",
      cell: (row) => <span className="text-slate-500 dark:text-slate-400 text-[11px]">{formatDate(row.createdDate, false)}</span>,
    },
    {
      header: "Review Actions",
      className: "whitespace-nowrap text-right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
          {row.approvalStatus === "pending" && (
            <>
              <button
                onClick={() => handleApprove(row.id, row.name)}
                className="p-1 rounded text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                title="Approve Template"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleReject(row.id, row.name)}
                className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                title="Reject Template"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          )}
          {row.approvalStatus === "approved" && (
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Verified Active</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Platform Template Registry
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage TRAI DLT template mappings and Meta WhatsApp review statuses
          </p>
        </div>
      </div>

      <DataTable
        data={templatesTable.data}
        columns={columns}
        searchPlaceholder="Search template name, content..."
        tableClassName="min-w-[1050px]"
        pagination={templatesTable.pagination}
        onPageChange={templatesTable.setPage}
        onPageSizeChange={templatesTable.setLimit}
        searchValue={templatesTable.search}
        onSearchChange={templatesTable.setSearch}
        sortBy={templatesTable.sortBy}
        sortOrder={templatesTable.sortOrder}
        onSortChange={templatesTable.toggleSort}
        isLoading={templatesTable.isLoading}
        loadingText="Loading platform templates..."
        error={templatesTable.error}
        onRetry={templatesTable.refetch}
        activeFilterChips={activeFilterChips}
        onClearAllFilters={templatesTable.clearFilters}
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <SelectFilter
              value={templatesTable.filters.channel || "all"}
              onChange={(val) => templatesTable.setFilter("channel", val)}
              ariaLabel="Template channel filter"
              options={[
                { value: "all", label: "All Channels" },
                { value: "sms", label: "SMS" },
                { value: "whatsapp", label: "WhatsApp" },
              ]}
            />
            <SelectFilter
              value={templatesTable.filters.status || "all"}
              onChange={(val) => templatesTable.setFilter("status", val)}
              ariaLabel="Template status filter"
              options={[
                { value: "all", label: "All Status" },
                { value: "approved", label: "Approved" },
                { value: "pending", label: "Pending" },
                { value: "rejected", label: "Rejected" },
              ]}
            />
            <SelectFilter
              value={templatesTable.filters.category || "all"}
              onChange={(val) => templatesTable.setFilter("category", val)}
              ariaLabel="Template category filter"
              options={[
                { value: "all", label: "All Categories" },
                { value: "marketing", label: "Marketing" },
                { value: "utility", label: "Utility" },
                { value: "authentication", label: "Authentication" },
                { value: "transactional", label: "Transactional" },
                { value: "promotional", label: "Promotional" },
              ]}
            />
          </div>
        }
      />
    </AdminLayout>
  );
}
