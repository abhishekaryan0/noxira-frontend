"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { billingApi } from "@/lib/billing-api";
import { formatINR, formatNumber, exportToCSV } from "@/lib/utils";
import { StatCard } from "@/components/shared/StatCard";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { StatCardSkeletonGrid, TableSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { SubscriptionStatusBadge } from "@/components/billing/SubscriptionStatusBadge";
import { Download, RefreshCw, DollarSign, Users, TrendingUp, ShieldCheck } from "lucide-react";

export default function AdminReportsPage() {
  const [activeTab, setActiveTab] = useState("revenue");
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [providerCosts, setProviderCosts] = useState<any[]>([]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [mRes, cRes, pRes] = await Promise.all([
        billingApi.adminGetDashboardMetrics(),
        billingApi.adminGetCustomers(),
        billingApi.adminGetProviderCosts(),
      ]);
      if (!mRes.success) {
        setLoadError(mRes.error || "Failed to load business reports");
      } else {
        setMetrics(mRes.data);
      }
      if (cRes.success && Array.isArray(cRes.data)) setCustomers(cRes.data);
      if (pRes.success && Array.isArray(pRes.data)) setProviderCosts(pRes.data);
    } catch (err) {
      setLoadError((err as Error)?.message || "Network error loading reports");
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleExport = () => {
    if (activeTab === "subscriptions" || activeTab === "customers") {
      exportToCSV(customers, `noxira_${activeTab}_report`);
    } else if (activeTab === "provider-costs") {
      exportToCSV(providerCosts, "noxira_provider_cost_report");
    } else {
      exportToCSV(metrics?.charts?.monthlyRevenueTrend || [], "noxira_revenue_report");
    }
  };

  const biz = metrics?.businessOverview || {};
  const fin = metrics?.financialOverview || {};

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Business &amp; Executive Reports
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Server-aggregated revenue, subscription, customer, usage, and provider cost reports with CSV export.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadReports} disabled={loading} className="gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport} className="gap-1.5">
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>
          </div>
        </div>

        <Tabs
          tabs={[
            { id: "revenue", label: "Revenue & Financial" },
            { id: "subscriptions", label: "Subscription Report" },
            { id: "customers", label: "Customer Report" },
            { id: "provider-costs", label: "Provider Cost & Margin" },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        {!hasLoaded && loading ? (
          <div className="space-y-4">
            <StatCardSkeletonGrid count={4} />
            <TableSkeleton rows={5} cols={6} />
          </div>
        ) : loadError && !metrics ? (
          <ErrorRetryState message={loadError} onRetry={loadReports} />
        ) : activeTab === "revenue" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="MRR" value={formatINR(biz.mrr || 0, false)} icon={<DollarSign className="w-4 h-4 text-emerald-600" />} />
              <StatCard title="ARR" value={formatINR(biz.arr || 0, false)} icon={<TrendingUp className="w-4 h-4 text-blue-600" />} />
              <StatCard title="Net Comm Margin" value={formatINR(fin.netCommunicationMargin || 0, true)} icon={<ShieldCheck className="w-4 h-4 text-emerald-600" />} />
              <StatCard title="Taxes Collected (GST)" value={formatINR(fin.totalTaxesCollected || 0, true)} icon={<Users className="w-4 h-4 text-slate-500" />} />
            </div>

            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 text-xs space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Financial Statement Summary</h3>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-[#1e2d45]">
                <span className="text-slate-500">Subscription Revenue (Net)</span>
                <span className="font-bold">{formatINR(fin.subscriptionRevenue || 0, true)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-[#1e2d45]">
                <span className="text-slate-500">Add-on Revenue (Net)</span>
                <span className="font-bold">{formatINR(fin.addOnRevenue || 0, true)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-[#1e2d45]">
                <span className="text-slate-500">Gross Communication Billings</span>
                <span className="font-semibold">{formatINR(fin.grossCommunicationBillings || 0, true)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-[#1e2d45]">
                <span className="text-slate-500">Provider Pass-Through Costs (Not Profit)</span>
                <span className="font-semibold text-red-600">-{formatINR(fin.providerPassThroughCosts || 0, true)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Refunds &amp; Credit Notes</span>
                <span className="font-semibold text-amber-600">{formatINR(fin.totalRefunds || 0, true)}</span>
              </div>
            </div>
          </div>
        )}

        {(activeTab === "subscriptions" || activeTab === "customers") && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Workspace</th>
                    <th className="py-3 px-4 font-semibold">Plan</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Cycle</th>
                    <th className="py-3 px-4 font-semibold text-right">MRR</th>
                    <th className="py-3 px-4 font-semibold text-right">Wallet Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {customers.map((c) => (
                    <tr key={c.customerId}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{c.businessName}</div>
                        <div className="text-[11px] text-slate-400">{c.email}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold">{c.planName}</td>
                      <td className="py-3 px-4"><SubscriptionStatusBadge status={c.subscriptionStatus} /></td>
                      <td className="py-3 px-4">{c.billingInterval || "-"}</td>
                      <td className="py-3 px-4 text-right font-semibold">{formatINR(c.mrrContribution, false)}</td>
                      <td className="py-3 px-4 text-right">{formatINR(c.walletBalance, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "provider-costs" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Workspace</th>
                    <th className="py-3 px-4 font-semibold">Channel</th>
                    <th className="py-3 px-4 font-semibold">Provider Cost</th>
                    <th className="py-3 px-4 font-semibold">Customer Charge</th>
                    <th className="py-3 px-4 font-semibold">Noxira Markup</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {providerCosts.map((pc) => (
                    <tr key={pc.id}>
                      <td className="py-3 px-4 font-semibold">{pc.businessName}</td>
                      <td className="py-3 px-4 uppercase">{pc.channel} ({pc.provider})</td>
                      <td className="py-3 px-4">{formatINR(pc.providerCost, true)}</td>
                      <td className="py-3 px-4">{formatINR(pc.customerCharge, true)}</td>
                      <td className="py-3 px-4 text-emerald-600 font-semibold">{formatINR(pc.markupAmount, true)}</td>
                      <td className="py-3 px-4 font-semibold">{pc.reconciliationStatus}</td>
                    </tr>
                  ))}
                  {providerCosts.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No provider cost records yet.
                      </td>
                    </tr>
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
