"use client";

import React, { useMemo, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useAppStore } from "@/lib/store";
import { useServerTable } from "@/hooks/useServerTable";
import { useToast } from "@/components/ui/ToastContext";
import { formatDate } from "@/lib/utils";
import { DataTable, Column, ActiveFilterChip } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { SupportTicket } from "@/types";
import { Eye, Send } from "lucide-react";

export default function AdminSupportPage() {
  const { supportTickets, replyToTicket } = useAppStore();
  const { toast } = useToast();

  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [adminReply, setAdminReply] = useState("");

  const ticketsTable = useServerTable<SupportTicket>({
    endpoint: "/tickets",
    defaultSortBy: "createdDate",
    defaultSortOrder: "desc",
    defaultLimit: 10,
    initialFilters: { status: "all", priority: "all" },
  });

  const activeFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (ticketsTable.search.trim()) {
      chips.push({
        key: "search",
        label: `Search: ${ticketsTable.search.trim()}`,
        onRemove: () => ticketsTable.setSearch(""),
      });
    }
    if (ticketsTable.filters.status && ticketsTable.filters.status !== "all") {
      chips.push({
        key: "status",
        label: `Status: ${ticketsTable.filters.status}`,
        onRemove: () => ticketsTable.setFilter("status", "all"),
      });
    }
    if (ticketsTable.filters.priority && ticketsTable.filters.priority !== "all") {
      chips.push({
        key: "priority",
        label: `Priority: ${ticketsTable.filters.priority}`,
        onRemove: () => ticketsTable.setFilter("priority", "all"),
      });
    }
    return chips;
  }, [ticketsTable]);

  const handleSendAdminReply = () => {
    if (!adminReply.trim() || !selectedTicket) return;

    replyToTicket(
      selectedTicket.id,
      adminReply.trim(),
      "support",
      "Carrier Operations Desk"
    );

    toast({
      title: "Support Response Dispatched",
      message: "Customer notified on portal.",
      type: "success",
    });

    setAdminReply("");
    const updated = supportTickets.find((t) => t.id === selectedTicket.id);
    if (updated) setSelectedTicket(updated);
    setTimeout(() => ticketsTable.refetch(), 300);
  };

  const columns: Column<SupportTicket>[] = [
    {
      header: "S.No.",
      cell: (_row, idx) => (
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {(ticketsTable.pagination.page - 1) * ticketsTable.pagination.limit + idx + 1}
        </span>
      ),
    },
    {
      header: "Customer",
      accessorKey: "customerName",
      sortable: true,
      sortKey: "customerName",
      cell: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-slate-100">{row.customerName}</div>
        </div>
      ),
    },
    {
      header: "Subject & Category",
      sortable: true,
      sortKey: "subject",
      cell: (row) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-slate-100">{row.subject}</div>
          <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-1.5 py-0.5 rounded border border-blue-200 dark:border-blue-700/40">
            {row.category}
          </span>
        </div>
      ),
    },
    {
      header: "Priority",
      accessorKey: "priority",
      sortable: true,
      sortKey: "priority",
      cell: (row) => (
        <span
          className={`text-xs font-bold uppercase ${
            row.priority === "high" || row.priority === "critical"
              ? "text-rose-600 dark:text-rose-400"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          {row.priority}
        </span>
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
      header: "Created",
      accessorKey: "createdDate",
      sortable: true,
      sortKey: "createdDate",
      cell: (row) => <span className="text-slate-500 dark:text-slate-400 text-[11px]">{formatDate(row.createdDate)}</span>,
    },
    {
      header: "Actions",
      className: "whitespace-nowrap text-right",
      cell: (row) => (
        <div className="flex items-center justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedTicket(row)}
            className="h-7 px-2.5 text-xs gap-1 font-semibold whitespace-nowrap shadow-none"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Reply</span>
          </Button>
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
            Helpdesk &amp; Support Dispatch
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Resolve customer tickets concerning TRAI DLT verification, Meta template flags, and billing
          </p>
        </div>
      </div>

      <DataTable
        data={ticketsTable.data}
        columns={columns}
        searchPlaceholder="Search tickets, subject, customer..."
        tableClassName="min-w-[1050px]"
        pagination={ticketsTable.pagination}
        onPageChange={ticketsTable.setPage}
        onPageSizeChange={ticketsTable.setLimit}
        searchValue={ticketsTable.search}
        onSearchChange={ticketsTable.setSearch}
        sortBy={ticketsTable.sortBy}
        sortOrder={ticketsTable.sortOrder}
        onSortChange={ticketsTable.toggleSort}
        isLoading={ticketsTable.isLoading}
        loadingText="Loading support tickets..."
        error={ticketsTable.error}
        onRetry={ticketsTable.refetch}
        activeFilterChips={activeFilterChips}
        onClearAllFilters={ticketsTable.clearFilters}
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <SelectFilter
              value={ticketsTable.filters.status || "all"}
              onChange={(val) => ticketsTable.setFilter("status", val)}
              ariaLabel="Ticket status filter"
              options={[
                { value: "all", label: "All Status" },
                { value: "Open", label: "Open" },
                { value: "In Progress", label: "In Progress" },
                { value: "Resolved", label: "Resolved" },
                { value: "Closed", label: "Closed" },
              ]}
            />
            <SelectFilter
              value={ticketsTable.filters.priority || "all"}
              onChange={(val) => ticketsTable.setFilter("priority", val)}
              ariaLabel="Ticket priority filter"
              options={[
                { value: "all", label: "All Priorities" },
                { value: "low", label: "Low" },
                { value: "medium", label: "Medium" },
                { value: "high", label: "High" },
                { value: "critical", label: "Critical" },
              ]}
            />
          </div>
        }
      />

      {/* Admin Ticket Thread & Reply Modal */}
      <Modal
        isOpen={!!selectedTicket}
        onClose={() => setSelectedTicket(null)}
        size="lg"
        title={
          <div className="flex items-center gap-2">
            <span className="text-slate-900 dark:text-white font-bold">{selectedTicket?.subject}</span>
            {selectedTicket && <StatusBadge status={selectedTicket.status} />}
          </div>
        }
        description={`Customer: ${selectedTicket?.customerName} • Category: ${selectedTicket?.category}`}
      >
        {selectedTicket && (
          <div className="space-y-4">
            <div className="space-y-3 max-h-72 overflow-y-auto p-1">
              {selectedTicket.messages.map((m, idx) => {
                const isSupport = m.sender === "support";
                return (
                  <div
                    key={idx}
                    className={`flex flex-col ${isSupport ? "items-end" : "items-start"}`}
                  >
                    <div className="flex items-center gap-2 mb-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{m.senderName}</span>
                      <span>•</span>
                      <span>{formatDate(m.timestamp)}</span>
                    </div>
                    <div
                      className={`p-3 rounded-xl max-w-[85%] text-xs leading-relaxed ${
                        isSupport
                          ? "bg-blue-600 text-white rounded-tr-none"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-none border border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {m.message}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Official Admin Response
              </label>
              <div className="flex gap-2">
                <textarea
                  rows={2}
                  value={adminReply}
                  onChange={(e) => setAdminReply(e.target.value)}
                  placeholder="Type official operator response..."
                  className="block flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-sm placeholder:text-slate-400 dark:placeholder:text-slate-500 py-2 px-3.5 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                />
                <Button
                  onClick={handleSendAdminReply}
                  disabled={!adminReply.trim()}
                  className="bg-blue-600 hover:bg-blue-700 text-white self-end h-10 px-4 font-semibold"
                >
                  <Send className="w-4 h-4 mr-1" />
                  Reply
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
