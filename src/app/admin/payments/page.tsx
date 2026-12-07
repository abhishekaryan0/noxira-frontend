"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { billingApi } from "@/lib/billing-api";
import { formatINR, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { TableSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { RefreshCw, Download } from "lucide-react";

export default function AdminPaymentsInvoicesPage() {
  const [activeTab, setActiveTab] = useState("payments");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [data, setData] = useState<{ payments: any[]; invoices: any[]; webhooks: any[] }>({
    payments: [],
    invoices: [],
    webhooks: [],
  });
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await billingApi.adminGetPaymentsAndInvoices(statusFilter);
      if (!res.success) {
        setLoadError(res.error || "Failed to load payments and invoices");
      } else if (res.data) {
        setData(res.data);
      }
    } catch (err) {
      setLoadError((err as Error)?.message || "Network error loading payments");
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Payments, Invoices &amp; Gateway Webhooks
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Inspect verified gateway payments, immutable tax invoices with PDF downloads, and webhook processing logs.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading} className="gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        <Tabs
          tabs={[
            { id: "payments", label: `Payments (${data.payments.length})` },
            { id: "invoices", label: `Invoices (${data.invoices.length})` },
            { id: "webhooks", label: `Webhook Events (${data.webhooks.length})` },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        {!hasLoaded && loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : loadError && !hasLoaded ? (
          <ErrorRetryState message={loadError} onRetry={loadData} />
        ) : activeTab === "payments" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-[#1e2d45] bg-white dark:bg-[#161d2e] px-2.5 py-1.5 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="CAPTURED">Captured</option>
                <option value="PENDING">Pending</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>
            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Workspace</th>
                      <th className="py-3 px-4 font-semibold">Invoice #</th>
                      <th className="py-3 px-4 font-semibold">Gateway</th>
                      <th className="py-3 px-4 font-semibold">Amount</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Gateway Ref</th>
                      <th className="py-3 px-4 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                    {data.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{p.customer?.businessName || "-"}</td>
                        <td className="py-3 px-4 font-mono text-[11px]">{p.invoice?.invoiceNumber || "-"}</td>
                        <td className="py-3 px-4 uppercase">{p.gatewayProvider}</td>
                        <td className="py-3 px-4 font-bold">{formatINR(Number(p.amount), true)}</td>
                        <td className="py-3 px-4 font-semibold">{p.status}</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{p.gatewayPaymentId || p.gatewayOrderId || "-"}</td>
                        <td className="py-3 px-4 text-slate-500">{formatDate(p.createdAt)}</td>
                      </tr>
                    ))}
                    {data.payments.length === 0 && (
                      <tr><td colSpan={7} className="py-8 text-center text-slate-500">No payments recorded.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "invoices" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Invoice #</th>
                    <th className="py-3 px-4 font-semibold">Customer</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Taxable</th>
                    <th className="py-3 px-4 font-semibold">Tax</th>
                    <th className="py-3 px-4 font-semibold">Total</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {data.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{inv.invoiceNumber}</td>
                      <td className="py-3 px-4">{inv.businessName}</td>
                      <td className="py-3 px-4">{inv.invoiceType}</td>
                      <td className="py-3 px-4">{formatINR(Number(inv.amount), true)}</td>
                      <td className="py-3 px-4">{formatINR(Number(inv.gst), true)}</td>
                      <td className="py-3 px-4 font-bold">{formatINR(Number(inv.totalAmount), true)}</td>
                      <td className="py-3 px-4 uppercase font-semibold">{inv.paymentStatus}</td>
                      <td className="py-3 px-4 text-right">
                        <Button size="sm" variant="outline" onClick={() => billingApi.downloadInvoicePdf(inv.id, inv.invoiceNumber)} className="gap-1">
                          <Download className="w-3.5 h-3.5" /> PDF
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "webhooks" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Provider</th>
                    <th className="py-3 px-4 font-semibold">Event ID</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Signature</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {data.webhooks.map((w) => (
                    <tr key={w.id}>
                      <td className="py-3 px-4 uppercase font-semibold">{w.provider}</td>
                      <td className="py-3 px-4 font-mono text-[11px]">{w.eventId}</td>
                      <td className="py-3 px-4">{w.eventType}</td>
                      <td className="py-3 px-4">{w.signatureValid ? "Valid" : "Invalid"}</td>
                      <td className="py-3 px-4 font-semibold">{w.status}</td>
                      <td className="py-3 px-4 text-slate-500">{formatDate(w.createdAt)}</td>
                    </tr>
                  ))}
                  {data.webhooks.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-500">No webhook events received yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
