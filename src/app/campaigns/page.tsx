"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { useServerTable } from "@/hooks/useServerTable";
import { formatINR, formatNumber, formatDate } from "@/lib/utils";
import { DataTable, Column, ActiveFilterChip } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { CampaignDetailsModal } from "@/components/client/CampaignDetailsModal";
import { Campaign } from "@/types";
import {
  Send,
  MessageCircle,
  Eye,
} from "lucide-react";

export default function CampaignHistoryPage() {
  const { activeCustomer } = useAppStore();
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);

  const campaignsTable = useServerTable<Campaign>({
    endpoint: "/campaigns",
    defaultSortBy: "createdDate",
    defaultSortOrder: "desc",
    defaultLimit: 10,
    initialFilters: { channel: "all", status: "all" },
    enabled: Boolean(activeCustomer?.id),
  });

  const activeFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (campaignsTable.search.trim()) {
      chips.push({
        key: "search",
        label: `Search: ${campaignsTable.search.trim()}`,
        onRemove: () => campaignsTable.setSearch(""),
      });
    }
    if (campaignsTable.filters.channel && campaignsTable.filters.channel !== "all") {
      chips.push({
        key: "channel",
        label: `Channel: ${campaignsTable.filters.channel.toUpperCase()}`,
        onRemove: () => campaignsTable.setFilter("channel", "all"),
      });
    }
    if (campaignsTable.filters.status && campaignsTable.filters.status !== "all") {
      chips.push({
        key: "status",
        label: `Status: ${campaignsTable.filters.status}`,
        onRemove: () => campaignsTable.setFilter("status", "all"),
      });
    }
    return chips;
  }, [campaignsTable]);

  const columns: Column<Campaign>[] = [
    {
      header: "Campaign Name",
      accessorKey: "campaignName",
      sortable: true,
      sortKey: "campaignName",
      cell: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">{row.campaignName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">{row.messageType || "Broadcast"}</div>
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
          className={`inline-flex items-center gap-1 font-bold text-xs ${
            row.channel === "whatsapp" ? "text-[#075E54] dark:text-emerald-400" : "text-blue-600 dark:text-blue-400"
          }`}
        >
          {row.channel === "whatsapp" ? (
            <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
          ) : (
            <Send className="w-3.5 h-3.5 text-blue-600" />
          )}
          {row.channel.toUpperCase()}
        </span>
      ),
    },
    {
      header: "Recipients",
      accessorKey: "totalRecipients",
      sortable: true,
      sortKey: "totalRecipients",
      cell: (row) => (
        <span className="font-semibold text-slate-900 dark:text-white">
          {formatNumber(row.totalRecipients)}
        </span>
      ),
    },
    {
      header: "Delivered",
      accessorKey: "delivered",
      sortable: true,
      sortKey: "delivered",
      cell: (row) => (
        <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
          {formatNumber(row.delivered)}
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal ml-1">
            ({((row.delivered / (row.totalRecipients || 1)) * 100).toFixed(0)}%)
          </span>
        </div>
      ),
    },
    {
      header: "Failed",
      accessorKey: "failed",
      sortable: true,
      sortKey: "failed",
      cell: (row) => (
        <span className={row.failed > 0 ? "text-rose-600 dark:text-rose-400 font-medium" : "text-slate-400 dark:text-slate-500"}>
          {formatNumber(row.failed)}
        </span>
      ),
    },
    {
      header: "Total Cost",
      accessorKey: "cost",
      sortable: true,
      sortKey: "cost",
      cell: (row) => <span className="font-bold text-slate-900 dark:text-white">{formatINR(row.cost)}</span>,
    },
    {
      header: "Date",
      accessorKey: "createdDate",
      sortable: true,
      sortKey: "createdDate",
      cell: (row) => (
        <span className="text-slate-500 dark:text-slate-400 text-[11px]">{formatDate(row.createdDate)}</span>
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
      header: "Actions",
      cell: (row) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSelectedCampaign(row)}
          className="h-7 px-2.5 text-xs gap-1 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Report</span>
        </Button>
      ),
    },
  ];

  return (
    <ClientLayout>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Campaign History & Reports
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Full audit log of SMS and WhatsApp broadcasts, delivery funnels, and debited costs
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/inbox">
            <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5">
              <span>Open Inbox</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Main Table */}
      <DataTable
        data={campaignsTable.data}
        columns={columns}
        searchPlaceholder="Search campaigns..."
        tableClassName="min-w-[1050px]"
        pagination={campaignsTable.pagination}
        onPageChange={campaignsTable.setPage}
        onPageSizeChange={campaignsTable.setLimit}
        searchValue={campaignsTable.search}
        onSearchChange={campaignsTable.setSearch}
        sortBy={campaignsTable.sortBy}
        sortOrder={campaignsTable.sortOrder}
        onSortChange={campaignsTable.toggleSort}
        isLoading={campaignsTable.isLoading}
        loadingText="Loading campaigns..."
        error={campaignsTable.error}
        onRetry={campaignsTable.refetch}
        activeFilterChips={activeFilterChips}
        onClearAllFilters={campaignsTable.clearFilters}
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <SelectFilter
              value={campaignsTable.filters.channel || "all"}
              onChange={(val) => campaignsTable.setFilter("channel", val)}
              ariaLabel="Channel filter"
              options={[
                { value: "all", label: "All Channels" },
                { value: "sms", label: "SMS Only" },
                { value: "whatsapp", label: "WhatsApp Only" },
              ]}
            />
            <SelectFilter
              value={campaignsTable.filters.status || "all"}
              onChange={(val) => campaignsTable.setFilter("status", val)}
              ariaLabel="Status filter"
              options={[
                { value: "all", label: "All Status" },
                { value: "Completed", label: "Completed" },
                { value: "Running", label: "Running" },
                { value: "Scheduled", label: "Scheduled" },
                { value: "Paused", label: "Paused" },
                { value: "Failed", label: "Failed" },
              ]}
            />
          </div>
        }
      />

      {/* Campaign Details Report Modal */}
      <CampaignDetailsModal
        campaign={selectedCampaign}
        isOpen={!!selectedCampaign}
        onClose={() => setSelectedCampaign(null)}
      />
    </ClientLayout>
  );
}
