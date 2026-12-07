"use client";

import React, { useMemo, useState } from "react";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { useServerTable } from "@/hooks/useServerTable";
import { formatINR, formatDate } from "@/lib/utils";
import { DataTable, Column, ActiveFilterChip } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { Button } from "@/components/ui/Button";
import { InvoiceModal } from "@/components/client/InvoiceModal";
import { billingApi } from "@/lib/billing-api";
import { runRazorpayCheckout } from "@/lib/razorpay-checkout";
import { useToast } from "@/components/ui/ToastContext";
import { Invoice } from "@/types";
import { Eye, ShieldCheck, CreditCard } from "lucide-react";

export default function InvoicesPage() {
  const { activeCustomer, refreshFromDatabase } = useAppStore();
  const { toast } = useToast();
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);

  const invoicesTable = useServerTable<Invoice>({
    endpoint: "/invoices",
    defaultSortBy: "invoiceDate",
    defaultSortOrder: "desc",
    defaultLimit: 10,
    initialFilters: { status: "all" },
    enabled: Boolean(activeCustomer?.id),
  });

  const activeFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (invoicesTable.search.trim()) {
      chips.push({
        key: "search",
        label: `Search: ${invoicesTable.search.trim()}`,
        onRemove: () => invoicesTable.setSearch(""),
      });
    }
    if (invoicesTable.filters.status && invoicesTable.filters.status !== "all") {
      chips.push({
        key: "status",
        label: `Status: ${invoicesTable.filters.status}`,
        onRemove: () => invoicesTable.setFilter("status", "all"),
      });
    }
    return chips;
  }, [invoicesTable]);

  const columns: Column<Invoice>[] = [
    {
      header: "Invoice Number",
      accessorKey: "invoiceNumber",
      sortable: true,
      sortKey: "invoiceNumber",
      cell: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white font-mono">{row.invoiceNumber}</div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500">SAC: 998413 (Cloud Messaging)</div>
        </div>
      ),
    },
    {
      header: "Date",
      accessorKey: "invoiceDate",
      sortable: true,
      sortKey: "invoiceDate",
      cell: (row) => <span className="text-slate-600 dark:text-slate-300">{formatDate(row.invoiceDate, false)}</span>,
    },
    {
      header: "Taxable Value",
      accessorKey: "amount",
      sortable: true,
      sortKey: "amount",
      cell: (row) => <span className="text-slate-700 dark:text-slate-300">{formatINR(row.amount)}</span>,
    },
    {
      header: "GST (18%)",
      accessorKey: "gst",
      sortable: true,
      sortKey: "gst",
      cell: (row) => (
        <span className="text-slate-700 dark:text-slate-300">
          {formatINR(row.gst)}
          <span className="text-[10px] text-slate-400 dark:text-slate-500 block">9% CGST + 9% SGST</span>
        </span>
      ),
    },
    {
      header: "Total Amount",
      accessorKey: "totalAmount",
      sortable: true,
      sortKey: "totalAmount",
      cell: (row) => <span className="font-bold text-slate-900 dark:text-white">{formatINR(row.totalAmount)}</span>,
    },
    {
      header: "GSTIN",
      accessorKey: "gstin",
      cell: (row) => <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">{row.gstin}</span>,
    },
    {
      header: "Status",
      accessorKey: "paymentStatus",
      sortable: true,
      sortKey: "paymentStatus",
      cell: (row) => {
        const isPaid = String(row.paymentStatus || "").toLowerCase() === "paid";
        return (
          <span
            className={`inline-flex items-center gap-1 font-semibold text-xs px-2.5 py-0.5 rounded-full border capitalize ${
              isPaid
                ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800"
                : "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800"
            }`}
          >
            ● {row.paymentStatus || "pending"}
          </span>
        );
      },
    },
    {
      header: "Actions",
      cell: (row) => {
        const isPaid = String(row.paymentStatus || "").toLowerCase() === "paid";
        return (
          <div className="flex items-center gap-1.5">
            {!isPaid && (
              <Button
                size="sm"
                disabled={payingInvoiceId === row.id}
                onClick={async () => {
                  setPayingInvoiceId(row.id);
                  try {
                    const res = await billingApi.createPaymentOrder({
                      purpose: "INVOICE_PAYMENT",
                      invoiceId: row.id,
                    });
                    if (!res.success || !res.data) {
                      toast({
                        title: "Payment Error",
                        message: res.error || "Unable to initiate invoice payment.",
                        type: "error",
                      });
                      return;
                    }
                    const outcome = await runRazorpayCheckout(res.data, {
                      description: `Invoice ${row.invoiceNumber}`,
                    });
                    if (outcome.status === "verified") {
                      toast({
                        title: "Invoice Paid",
                        message: `Payment verified for invoice ${row.invoiceNumber}.`,
                        type: "success",
                      });
                      invoicesTable.refetch();
                      void refreshFromDatabase();
                    } else if (outcome.status === "dismissed") {
                      toast({
                        title: "Checkout Closed",
                        message: "Invoice payment was not completed.",
                        type: "info",
                      });
                    } else {
                      toast({
                        title: "Payment Failed",
                        message: outcome.error || "Could not verify invoice payment.",
                        type: "error",
                      });
                    }
                  } finally {
                    setPayingInvoiceId(null);
                  }
                }}
                className="h-7 px-2.5 text-xs gap-1"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{payingInvoiceId === row.id ? "Opening..." : "Pay Now"}</span>
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedInvoice(row)}
              className="h-7 px-2.5 text-xs gap-1"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View</span>
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <ClientLayout>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            GST Tax Invoices
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Download compliant tax invoices with input tax credit (ITC) details for monthly GST filings
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>Verified GSTIN: 07AAAAA0000A1Z5</span>
        </div>
      </div>

      <DataTable
        data={invoicesTable.data}
        columns={columns}
        searchPlaceholder="Search invoice #, GSTIN..."
        tableClassName="min-w-[950px]"
        pagination={invoicesTable.pagination}
        onPageChange={invoicesTable.setPage}
        onPageSizeChange={invoicesTable.setLimit}
        searchValue={invoicesTable.search}
        onSearchChange={invoicesTable.setSearch}
        sortBy={invoicesTable.sortBy}
        sortOrder={invoicesTable.sortOrder}
        onSortChange={invoicesTable.toggleSort}
        isLoading={invoicesTable.isLoading}
        loadingText="Loading GST invoices..."
        error={invoicesTable.error}
        onRetry={invoicesTable.refetch}
        activeFilterChips={activeFilterChips}
        onClearAllFilters={invoicesTable.clearFilters}
        filters={
          <SelectFilter
            value={invoicesTable.filters.status || "all"}
            onChange={(val) => invoicesTable.setFilter("status", val)}
            ariaLabel="Invoice status filter"
            options={[
              { value: "all", label: "All Status" },
              { value: "Paid", label: "Paid" },
              { value: "Pending", label: "Pending" },
            ]}
          />
        }
      />

      <InvoiceModal
        invoice={selectedInvoice}
        isOpen={!!selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
      />
    </ClientLayout>
  );
}
