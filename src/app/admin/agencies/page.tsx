"use client";

import React, { useMemo, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useAppStore } from "@/lib/store";
import { useServerTable } from "@/hooks/useServerTable";
import { formatINR, formatDate, formatIndianMobile } from "@/lib/utils";
import { DataTable, Column, ActiveFilterChip } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Agency } from "@/types";
import { Users } from "lucide-react";

export default function AdminAgenciesPage() {
  const { customers } = useAppStore();
  const [selectedAgency, setSelectedAgency] = useState<Agency | null>(null);

  const agenciesTable = useServerTable<Agency>({
    endpoint: "/customers/agencies",
    defaultSortBy: "joinedDate",
    defaultSortOrder: "desc",
    defaultLimit: 10,
    initialFilters: { status: "all" },
  });

  const activeFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (agenciesTable.search.trim()) {
      chips.push({
        key: "search",
        label: `Search: ${agenciesTable.search.trim()}`,
        onRemove: () => agenciesTable.setSearch(""),
      });
    }
    if (agenciesTable.filters.status && agenciesTable.filters.status !== "all") {
      chips.push({
        key: "status",
        label: `Status: ${agenciesTable.filters.status}`,
        onRemove: () => agenciesTable.setFilter("status", "all"),
      });
    }
    return chips;
  }, [agenciesTable]);

  const columns: Column<Agency>[] = [
    {
      header: "Agency Name",
      accessorKey: "agencyName",
      sortable: true,
      sortKey: "agencyName",
      cell: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">{row.agencyName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.ownerName} • {row.email}</div>
        </div>
      ),
    },
    {
      header: "Mobile",
      accessorKey: "mobile",
      className: "whitespace-nowrap",
      cell: (row) => (
        <span className="font-mono text-xs text-slate-800 dark:text-slate-200 font-medium">
          {formatIndianMobile(row.mobile || (row as any).phone)}
        </span>
      ),
    },
    {
      header: "Clients Managed",
      accessorKey: "clientsManaged",
      sortable: true,
      sortKey: "clientsManaged",
      className: "whitespace-nowrap",
      cell: (row) => (
        <span className="inline-flex items-center gap-1 font-bold text-xs text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800/80 px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
          <Users className="w-3 h-3 text-slate-600 dark:text-slate-400" />
          {row.clientsManaged ?? (row as any).clientCount ?? 0} Sub-accounts
        </span>
      ),
    },
    {
      header: "Agency Wallet",
      accessorKey: "walletBalance",
      sortable: true,
      sortKey: "walletBalance",
      className: "whitespace-nowrap",
      cell: (row) => <span className="font-bold text-slate-900 dark:text-white">{formatINR(row.walletBalance ?? 0)}</span>,
    },
    {
      header: "Custom Pricing Tier",
      className: "min-w-[140px] whitespace-nowrap",
      cell: (row) => (
        <div className="text-[11px] space-y-0.5 text-slate-600 dark:text-slate-400">
          <div>SMS: <span className="font-semibold text-slate-900 dark:text-slate-200">{formatINR(row.customPricing?.smsPromo ?? 0.18)}</span></div>
          <div>WA: <span className="font-semibold text-slate-900 dark:text-slate-200">{formatINR(row.customPricing?.whatsappMarketing ?? 0.95)}</span></div>
        </div>
      ),
    },
    {
      header: "Account Status",
      accessorKey: "accountStatus",
      sortable: true,
      sortKey: "accountStatus",
      className: "whitespace-nowrap",
      cell: (row) => <StatusBadge status={row.accountStatus} />,
    },
    {
      header: "Actions",
      className: "whitespace-nowrap text-right pr-4",
      cell: (row) => (
        <div className="flex items-center justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedAgency(row)}
            className="h-7.5 px-3 text-xs font-semibold whitespace-nowrap shadow-none border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Manage Agency
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Agency Partners
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            White-label digital marketing agencies reselling SMS and WhatsApp API services
          </p>
        </div>
      </div>

      <DataTable
        data={agenciesTable.data}
        columns={columns}
        searchPlaceholder="Search agency partner name..."
        tableClassName="min-w-[1050px]"
        pagination={agenciesTable.pagination}
        onPageChange={agenciesTable.setPage}
        onPageSizeChange={agenciesTable.setLimit}
        searchValue={agenciesTable.search}
        onSearchChange={agenciesTable.setSearch}
        sortBy={agenciesTable.sortBy}
        sortOrder={agenciesTable.sortOrder}
        onSortChange={agenciesTable.toggleSort}
        isLoading={agenciesTable.isLoading}
        loadingText="Loading agency partners..."
        error={agenciesTable.error}
        onRetry={agenciesTable.refetch}
        activeFilterChips={activeFilterChips}
        onClearAllFilters={agenciesTable.clearFilters}
        filters={
          <SelectFilter
            value={agenciesTable.filters.status || "all"}
            onChange={(val) => agenciesTable.setFilter("status", val)}
            ariaLabel="Agency status filter"
            options={[
              { value: "all", label: "All Status" },
              { value: "Active", label: "Active" },
              { value: "Suspended", label: "Suspended" },
            ]}
          />
        }
      />

      {/* Agency Details Modal */}
      <Modal
        isOpen={!!selectedAgency}
        onClose={() => setSelectedAgency(null)}
        size="md"
        title={selectedAgency?.agencyName}
        description={`Partner since ${formatDate(selectedAgency?.joinedDate || "", false)}`}
      >
        {selectedAgency && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-lg border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Contact Person</span>
                <div className="font-bold text-slate-900 dark:text-white">{selectedAgency.ownerName}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">{selectedAgency.email}</div>
              </div>
              <div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Agency Balance</span>
                <div className="text-base font-bold text-slate-900 dark:text-white">
                  {formatINR(selectedAgency.walletBalance)}
                </div>
              </div>
            </div>

            <div>
              <span className="font-bold text-slate-900 dark:text-white block mb-1">
                Wholesale Agency Reseller Pricing:
              </span>
              <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-lg border border-slate-200 dark:border-slate-700 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">SMS Promo</div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {formatINR(selectedAgency.customPricing?.smsPromo ?? 0.18)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">SMS Trans</div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {formatINR(selectedAgency.customPricing?.smsTrans ?? 0.20)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">WhatsApp Marketing</div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {formatINR(selectedAgency.customPricing?.whatsappMarketing ?? 0.95)}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <span className="font-bold text-slate-900 dark:text-white block mb-1.5">
                Sub-Accounts Linked ({selectedAgency.managedClientIds?.length || 0}):
              </span>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {(selectedAgency.managedClientIds || []).map((cid) => {
                  const cust = customers.find((c) => c.id === cid);
                  return (
                    <div
                      key={cid}
                      className="p-2 rounded bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex justify-between"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {cust?.businessName || cid}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">{cust?.businessCategory}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
