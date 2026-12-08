"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { billingApi } from "@/lib/billing-api";
import { formatINR, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/ToastContext";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { TableSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { RefreshCw, Download, Search, RotateCcw, CheckCircle2 } from "lucide-react";

export default function AdminPaymentsInvoicesPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("payments");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [refundTarget, setRefundTarget] = useState<any | null>(null);
  const [refundLoading, setRefundLoading] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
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
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search workspace, invoice, order or payment ID..."
                  className="pl-8 text-xs"
                />
              </div>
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
                <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
              </select>
            </div>
            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Workspace</th>
                      <th className="py-3 px-4 font-semibold">Purpose / Invoice</th>
                      <th className="py-3 px-4 font-semibold">Gateway</th>
                      <th className="py-3 px-4 font-semibold">Amount</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Razorpay Order / Payment</th>
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                    {data.payments
                      .filter((p) => {
                        if (!searchQuery.trim()) return true;
                        const q = searchQuery.toLowerCase();
                        return (
                          (p.customer?.businessName || "").toLowerCase().includes(q) ||
                          (p.invoice?.invoiceNumber || "").toLowerCase().includes(q) ||
                          (p.gatewayOrderId || "").toLowerCase().includes(q) ||
                          (p.gatewayPaymentId || "").toLowerCase().includes(q) ||
                          (p.metadata?.purpose || "").toLowerCase().includes(q)
                        );
                      })
                      .map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {p.customer?.businessName || "-"}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[11px] text-slate-700 dark:text-slate-300">
                            {p.metadata?.purpose || "BILLING"}
                          </div>
                          <div className="font-mono text-[10px] text-slate-500">
                            {p.invoice?.invoiceNumber || "-"}
                          </div>
                        </td>
                        <td className="py-3 px-4 uppercase">{p.gatewayProvider}</td>
                        <td className="py-3 px-4">
                          <div className="font-bold">{formatINR(Number(p.amount), true)}</div>
                          {Number(p.refundedAmount || 0) > 0 && (
                            <div className="text-[10px] text-rose-600">
                              Refunded: {formatINR(Number(p.refundedAmount), true)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold">{p.status}</td>
                        <td className="py-3 px-4 font-mono text-[10px] text-slate-500">
                          <div>{p.gatewayOrderId || "-"}</div>
                          <div>{p.gatewayPaymentId || "-"}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-500">{formatDate(p.createdAt)}</td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          {(p.status === "PENDING" || p.status === "FAILED") && p.gatewayOrderId && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyPaymentId === p.id}
                              onClick={async () => {
                                setBusyPaymentId(p.id);
                                try {
                                  const res = await billingApi.adminReconcilePayment(p.id);
                                  if (!res.success) {
                                    toast({ title: "Reconcile Failed", message: res.error || "Unable to reconcile", type: "error" });
                                  } else {
                                    toast({
                                      title: res.data?.reconciled ? "Payment Reconciled" : "Checked Gateway",
                                      message: res.data?.reconciled
                                        ? "Captured payment verified and applied to workspace."
                                        : `Gateway status: ${res.data?.status || "Pending"}`,
                                      type: res.data?.reconciled ? "success" : "info",
                                    });
                                    await loadData();
                                  }
                                } finally {
                                  setBusyPaymentId(null);
                                }
                              }}
                              className="h-7 px-2 text-[11px] gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Reconcile
                            </Button>
                          )}
                          {(p.status === "CAPTURED" || p.status === "PARTIALLY_REFUNDED") && p.gatewayPaymentId && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyPaymentId === p.id}
                              onClick={() => {
                                setRefundError(null);
                                setRefundTarget(p);
                              }}
                              className="h-7 px-2 text-[11px] text-rose-600 border-rose-200 hover:bg-rose-50 gap-1"
                            >
                              <RotateCcw className="w-3 h-3" /> Refund
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {data.payments.length === 0 && (
                      <tr><td colSpan={8} className="py-8 text-center text-slate-500">No payments recorded.</td></tr>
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

      <ConfirmDialog
        isOpen={!!refundTarget}
        onClose={() => setRefundTarget(null)}
        isLoading={refundLoading}
        error={refundError}
        variant="destructive"
        title="Issue Full Remaining Refund?"
        description={
          refundTarget
            ? `Are you sure you want to issue a full remaining refund of ${formatINR(
                Number(refundTarget.amount) - Number(refundTarget.refundedAmount || 0),
                true,
              )}?`
            : ""
        }
        consequence="This action initiates a payment gateway refund and updates the payment ledger."
        confirmText="Issue Refund"
        onConfirm={async () => {
          if (!refundTarget || refundLoading) return;
          setRefundLoading(true);
          setBusyPaymentId(refundTarget.id);
          setRefundError(null);
          try {
            const res = await billingApi.adminRefundPayment(refundTarget.id, {
              reason: "Admin initiated refund",
            });
            if (!res.success) {
              const errMsg = res.error || "Unable to process refund. Please try again.";
              setRefundError(errMsg);
              toast({ title: "Refund Failed", message: errMsg, type: "error" });
            } else {
              toast({
                title: "Refund Processed",
                message: `Refund ID: ${res.data?.refund?.refundId || "Completed"}`,
                type: "success",
              });
              setRefundTarget(null);
              await loadData();
            }
          } catch (err: any) {
            const errMsg = err?.message || "Unable to process refund. Please try again.";
            setRefundError(errMsg);
            toast({ title: "Refund Failed", message: errMsg, type: "error" });
          } finally {
            setRefundLoading(false);
            setBusyPaymentId(null);
          }
        }}
      />
    </AdminLayout>
  );
}
