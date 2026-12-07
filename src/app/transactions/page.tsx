"use client";

import React, { useMemo } from "react";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { useServerTable } from "@/hooks/useServerTable";
import { formatINR, formatDate, exportToCSV } from "@/lib/utils";
import { DataTable, Column, ActiveFilterChip } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { Button } from "@/components/ui/Button";
import { Transaction } from "@/types";
import { Download, ArrowUpRight, ArrowDownRight } from "lucide-react";

export default function TransactionsPage() {
  const { activeCustomer } = useAppStore();

  const txTable = useServerTable<Transaction>({
    endpoint: "/wallet/transactions",
    defaultSortBy: "date",
    defaultSortOrder: "desc",
    defaultLimit: 10,
    initialFilters: { type: "all" },
    enabled: Boolean(activeCustomer?.id),
  });

  const activeFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (txTable.search.trim()) {
      chips.push({
        key: "search",
        label: `Search: ${txTable.search.trim()}`,
        onRemove: () => txTable.setSearch(""),
      });
    }
    if (txTable.filters.type && txTable.filters.type !== "all") {
      chips.push({
        key: "type",
        label: `Type: ${txTable.filters.type.replace(/_/g, " ")}`,
        onRemove: () => txTable.setFilter("type", "all"),
      });
    }
    return chips;
  }, [txTable]);

  const handleExport = () => {
    const data = txTable.data.map((t) => ({
      Type: t.type,
      Reference: t.reference,
      Amount_INR: t.amount,
      Previous_Balance: t.previousBalance,
      New_Balance: t.newBalance,
      Payment_Method: t.paymentMethod || "N/A",
      Date: t.date,
    }));
    exportToCSV(data, `wallet_statement_${new Date().toISOString().split("T")[0]}`);
  };

  const columns: Column<Transaction>[] = [
    {
      header: "S.No.",
      cell: (_row, idx) => (
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {(txTable.pagination.page - 1) * txTable.pagination.limit + idx + 1}
        </span>
      ),
    },
    {
      header: "Description / Type",
      sortable: true,
      sortKey: "type",
      cell: (row) => {
        const isCredit = row.type === "recharge" || row.type === "refund" || row.type === "manual_credit";
        return (
          <div className="flex items-center gap-2">
            <div
              className={`w-6 h-6 rounded flex items-center justify-center shrink-0 ${
                isCredit ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
              }`}
            >
              {isCredit ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
            </div>
            <div>
              <div className="font-semibold text-slate-900 dark:text-white capitalize">
                {(row.type || "transaction").replace(/_/g, " ")}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{row.reference}</div>
            </div>
          </div>
        );
      },
    },
    {
      header: "Amount",
      accessorKey: "amount",
      sortable: true,
      sortKey: "amount",
      cell: (row) => {
        const isCredit = row.type === "recharge" || row.type === "refund" || row.type === "manual_credit";
        return (
          <span className={`font-bold ${isCredit ? "text-emerald-700 dark:text-emerald-400" : "text-slate-900 dark:text-white"}`}>
            {isCredit ? "+" : "-"}
            {formatINR(row.amount)}
          </span>
        );
      },
    },
    {
      header: "Previous Bal",
      accessorKey: "previousBalance",
      sortable: true,
      sortKey: "previousBalance",
      cell: (row) => <span className="text-slate-500 dark:text-slate-400">{formatINR(row.previousBalance)}</span>,
    },
    {
      header: "New Balance",
      accessorKey: "newBalance",
      sortable: true,
      sortKey: "newBalance",
      cell: (row) => <span className="font-semibold text-slate-900 dark:text-white">{formatINR(row.newBalance)}</span>,
    },
    {
      header: "Payment Method",
      accessorKey: "paymentMethod",
      cell: (row) => (
        <span className="text-slate-600 dark:text-slate-300 text-[11px]">
          {row.paymentMethod || "Wallet Debit"}
        </span>
      ),
    },
    {
      header: "Timestamp",
      accessorKey: "date",
      sortable: true,
      sortKey: "date",
      cell: (row) => <span className="text-slate-500 dark:text-slate-400 text-[11px]">{formatDate(row.date)}</span>,
    },
  ];

  return (
    <ClientLayout>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Wallet Transactions
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Complete transaction ledger of top-ups, campaign broadcast fees, and adjustments
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={handleExport} className="gap-1.5">
          <Download className="w-3.5 h-3.5" />
          <span>Export Statement</span>
        </Button>
      </div>

      <DataTable
        data={txTable.data}
        columns={columns}
        searchPlaceholder="Search reference, tx ID..."
        tableClassName="min-w-[950px]"
        pagination={txTable.pagination}
        onPageChange={txTable.setPage}
        onPageSizeChange={txTable.setLimit}
        searchValue={txTable.search}
        onSearchChange={txTable.setSearch}
        sortBy={txTable.sortBy}
        sortOrder={txTable.sortOrder}
        onSortChange={txTable.toggleSort}
        isLoading={txTable.isLoading}
        loadingText="Loading wallet transactions..."
        error={txTable.error}
        onRetry={txTable.refetch}
        activeFilterChips={activeFilterChips}
        onClearAllFilters={txTable.clearFilters}
        filters={
          <SelectFilter
            value={txTable.filters.type || "all"}
            onChange={(val) => txTable.setFilter("type", val)}
            ariaLabel="Transaction type filter"
            options={[
              { value: "all", label: "All Transaction Types" },
              { value: "recharge", label: "Recharges Only" },
              { value: "sms_deduction", label: "SMS Debits" },
              { value: "whatsapp_deduction", label: "WhatsApp Debits" },
              { value: "manual_credit", label: "Manual Credits" },
              { value: "manual_debit", label: "Manual Debits" },
              { value: "refund", label: "Refunds" },
            ]}
          />
        }
      />
    </ClientLayout>
  );
}
