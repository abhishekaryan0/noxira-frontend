"use client";

import React, { useEffect, useState, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useToast } from "@/components/ui/ToastContext";
import { formatINR, formatNumber } from "@/lib/utils";
import { StatCard } from "@/components/shared/StatCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { StatCardSkeletonGrid, TableSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { billingApi, type PlanDto } from "@/lib/billing-api";
import { SubscriptionStatusBadge } from "@/components/billing/SubscriptionStatusBadge";
import { DollarSign, TrendingUp, Users, ShieldCheck, RefreshCw, Play } from "lucide-react";

export default function AdminBillingPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [providerCosts, setProviderCosts] = useState<any[]>([]);
  const [plans, setPlans] = useState<PlanDto[]>([]);

  const [assignModal, setAssignModal] = useState<any>(null);
  const [assignForm, setAssignForm] = useState({
    planKey: "professional",
    billingInterval: "MONTHLY" as "MONTHLY" | "ANNUAL" | "CUSTOM",
    isComplimentary: false,
    reason: "",
  });

  const [overrideModal, setOverrideModal] = useState<any>(null);
  const [overrideForm, setOverrideForm] = useState({
    key: "seats.max",
    overrideType: "LIMIT" as "FEATURE" | "LIMIT",
    boolValue: true,
    limitValue: 50,
    isUnlimited: false,
    reason: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [ovRes, custRes, pcRes, plansRes] = await Promise.all([
        billingApi.adminGetOverview(),
        billingApi.adminGetCustomers(),
        billingApi.adminGetProviderCosts(),
        billingApi.adminListPlans(),
      ]);
      if (!ovRes.success) {
        setLoadError(ovRes.error || "Failed to load billing overview");
      } else {
        setOverview(ovRes.data);
      }
      if (custRes.success && Array.isArray(custRes.data)) setCustomers(custRes.data);
      if (pcRes.success && Array.isArray(pcRes.data)) setProviderCosts(pcRes.data);
      if (plansRes.success && Array.isArray(plansRes.data)) setPlans(plansRes.data);
    } catch (err) {
      setLoadError((err as Error)?.message || "Network error loading billing");
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAssignPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModal) return;
    const res = await billingApi.adminAssignCustomerPlan(assignModal.customerId, assignForm);
    if (res.success) {
      toast({ title: "Plan Assigned", message: `Updated ${assignModal.businessName}.`, type: "success" });
      setAssignModal(null);
      await loadData();
    } else {
      toast({ title: "Error", message: res.error || "Failed to assign plan", type: "error" });
    }
  };

  const handleSetOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideModal) return;
    const res = await billingApi.adminSetCustomerOverride(overrideModal.customerId, overrideForm);
    if (res.success) {
      toast({ title: "Override Saved", message: `Applied override for ${overrideModal.businessName}.`, type: "success" });
      setOverrideModal(null);
    } else {
      toast({ title: "Error", message: res.error || "Failed to save override", type: "error" });
    }
  };

  const handleToggleStatus = async (c: any) => {
    const action = c.subscriptionStatus === "SUSPENDED" ? "REACTIVATE" : "SUSPEND";
    const res = await billingApi.adminSetCustomerStatus(
      c.customerId,
      action,
      `Superadmin ${action.toLowerCase()} action`,
    );
    if (res.success) {
      toast({ title: "Status Updated", message: `${c.businessName} subscription ${action.toLowerCase()}ed.`, type: "success" });
      await loadData();
    } else {
      toast({ title: "Error", message: res.error || "Failed to update status", type: "error" });
    }
  };

  const handleRunJobs = async () => {
    const res = await billingApi.adminRunLifecycleJobs();
    if (res.success) {
      toast({ title: "Lifecycle Jobs Executed", message: JSON.stringify(res.data), type: "success" });
      await loadData();
    }
  };

  const rev = overview?.revenueBreakdown;

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Subscription Revenue &amp; Financial Analytics
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Real-time MRR, ARR, platform vs communication revenue separation, provider pass-through costs, and subscriber controls.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleRunJobs} className="gap-1.5">
              <Play className="w-3.5 h-3.5" />
              Run Lifecycle Jobs
            </Button>
            <Button variant="outline" size="sm" onClick={loadData} disabled={loading} className="gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        <Tabs
          tabs={[
            { id: "overview", label: "Revenue Overview" },
            { id: "customers", label: "Customers & Subscriptions" },
            { id: "provider-costs", label: "Usage & Provider Costs" },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        {!hasLoaded && loading ? (
          <div className="space-y-4">
            <StatCardSkeletonGrid count={4} />
            <TableSkeleton rows={5} cols={6} />
          </div>
        ) : loadError && !overview ? (
          <ErrorRetryState message={loadError} onRetry={loadData} />
        ) : activeTab === "overview" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Monthly Recurring Revenue"
                value={formatINR(overview?.mrr || 0, false)}
                subtitle="Active SaaS subscriptions"
                icon={<DollarSign className="w-4 h-4 text-emerald-600" />}
              />
              <StatCard
                title="Annual Recurring Revenue"
                value={formatINR(overview?.arr || 0, false)}
                subtitle="Annualized MRR"
                icon={<TrendingUp className="w-4 h-4 text-blue-600" />}
              />
              <StatCard
                title="Active / Trial Workspaces"
                value={`${overview?.statusCounts?.ACTIVE || 0} / ${overview?.statusCounts?.TRIAL || 0}`}
                subtitle={`Past due: ${overview?.statusCounts?.PAST_DUE || 0} · Cancelled: ${overview?.statusCounts?.CANCELLED || 0}`}
                icon={<Users className="w-4 h-4 text-indigo-600" />}
              />
              <StatCard
                title="Net Communication Margin"
                value={formatINR(rev?.netCommunicationMargin || 0, true)}
                subtitle={`Exceptions: ${overview?.reconciliationExceptions || 0}`}
                icon={<ShieldCheck className="w-4 h-4 text-emerald-600" />}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Platform Revenue vs Pass-Through Costs
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Subscription Revenue (Net of Tax)</span>
                    <span className="font-bold text-slate-900 dark:text-white">{formatINR(rev?.subscriptionRevenue || 0, true)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Add-on Revenue (Net of Tax)</span>
                    <span className="font-bold text-slate-900 dark:text-white">{formatINR(rev?.addOnRevenue || 0, true)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Gross Communication Billings</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{formatINR(rev?.grossCommunicationBillings || 0, true)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Provider Pass-Through Costs (Not Revenue)</span>
                    <span className="font-semibold text-red-600">-{formatINR(rev?.providerPassThroughCosts || 0, true)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Net Communication Margin</span>
                    <span className="font-bold text-emerald-600">{formatINR(rev?.netCommunicationMargin || 0, true)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Taxes Collected (GST - Not Revenue)</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{formatINR(rev?.totalTaxesCollected || 0, true)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Refunds &amp; Credit Notes</span>
                    <span className="font-semibold text-amber-600">{formatINR(rev?.totalRefunds || 0, true)}</span>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Subscription Lifecycle Breakdown</h3>
                <div className="grid grid-cols-2 gap-3">
                  {Object.entries(overview?.statusCounts || {}).map(([status, count]) => (
                    <div key={status} className="p-3 rounded-lg border border-slate-100 dark:border-[#1e2d45] flex items-center justify-between">
                      <SubscriptionStatusBadge status={status} />
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{formatNumber(Number(count))}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "customers" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Workspace</th>
                    <th className="py-3 px-4 font-semibold">Plan</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Cycle</th>
                    <th className="py-3 px-4 font-semibold">MRR</th>
                    <th className="py-3 px-4 font-semibold">Wallet</th>
                    <th className="py-3 px-4 font-semibold">Outstanding</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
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
                      <td className="py-3 px-4">
                        <SubscriptionStatusBadge status={c.subscriptionStatus} />
                      </td>
                      <td className="py-3 px-4">{c.billingInterval || "-"}</td>
                      <td className="py-3 px-4 font-semibold">{formatINR(c.mrrContribution, false)}</td>
                      <td className="py-3 px-4">{formatINR(c.walletBalance, true)}</td>
                      <td className="py-3 px-4">{formatINR(c.outstandingAmount, true)}</td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <Button size="sm" variant="outline" onClick={() => setAssignModal(c)}>
                          Assign Plan
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setOverrideModal(c)}>
                          Override
                        </Button>
                        {c.subscriptionStatus !== "NONE" && (
                          <Button size="sm" variant="outline" onClick={() => handleToggleStatus(c)}>
                            {c.subscriptionStatus === "SUSPENDED" ? "Reactivate" : "Suspend"}
                          </Button>
                        )}
                      </td>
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
                    <th className="py-3 px-4 font-semibold">Channel / Provider</th>
                    <th className="py-3 px-4 font-semibold">Provider Cost</th>
                    <th className="py-3 px-4 font-semibold">Noxira Markup</th>
                    <th className="py-3 px-4 font-semibold">Customer Charge</th>
                    <th className="py-3 px-4 font-semibold">Tax</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {providerCosts.map((pc) => (
                    <tr key={pc.id}>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{pc.businessName}</td>
                      <td className="py-3 px-4 uppercase">{pc.channel} ({pc.provider})</td>
                      <td className="py-3 px-4">{formatINR(pc.providerCost, true)}</td>
                      <td className="py-3 px-4 text-emerald-600 font-semibold">{formatINR(pc.markupAmount, true)}</td>
                      <td className="py-3 px-4">{formatINR(pc.customerCharge, true)}</td>
                      <td className="py-3 px-4">{formatINR(pc.taxAmount, true)}</td>
                      <td className="py-3 px-4 font-semibold">{pc.reconciliationStatus}</td>
                    </tr>
                  ))}
                  {providerCosts.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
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

      {/* Assign Plan Modal */}
      <Modal isOpen={Boolean(assignModal)} onClose={() => setAssignModal(null)} title={`Assign Plan: ${assignModal?.businessName}`}>
        <form onSubmit={handleAssignPlan} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Select Plan</label>
            <select
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-2"
              value={assignForm.planKey}
              onChange={(e) => setAssignForm({ ...assignForm, planKey: e.target.value })}
            >
              {plans.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={assignForm.isComplimentary}
              onChange={(e) => setAssignForm({ ...assignForm, isComplimentary: e.target.checked })}
            />
            <span>Grant Complimentary Access (₹0)</span>
          </label>
          <Input
            placeholder="Audit reason (required)"
            value={assignForm.reason}
            onChange={(e) => setAssignForm({ ...assignForm, reason: e.target.value })}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAssignModal(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Assign Plan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Workspace Override Modal */}
      <Modal isOpen={Boolean(overrideModal)} onClose={() => setOverrideModal(null)} title={`Entitlement Override: ${overrideModal?.businessName}`}>
        <form onSubmit={handleSetOverride} className="space-y-3 text-xs">
          <Input
            placeholder="Entitlement Key (e.g. seats.max or api.access)"
            value={overrideForm.key}
            onChange={(e) => setOverrideForm({ ...overrideForm, key: e.target.value })}
            required
          />
          <select
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-2"
            value={overrideForm.overrideType}
            onChange={(e) => setOverrideForm({ ...overrideForm, overrideType: e.target.value as any })}
          >
            <option value="LIMIT">LIMIT</option>
            <option value="FEATURE">FEATURE</option>
          </select>
          {overrideForm.overrideType === "LIMIT" ? (
            <Input
              type="number"
              placeholder="New Limit Value"
              value={overrideForm.limitValue}
              onChange={(e) => setOverrideForm({ ...overrideForm, limitValue: Number(e.target.value) })}
            />
          ) : (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={overrideForm.boolValue}
                onChange={(e) => setOverrideForm({ ...overrideForm, boolValue: e.target.checked })}
              />
              <span>Feature Enabled</span>
            </label>
          )}
          <Input
            placeholder="Reason for override (required)"
            value={overrideForm.reason}
            onChange={(e) => setOverrideForm({ ...overrideForm, reason: e.target.value })}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOverrideModal(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save Override
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
