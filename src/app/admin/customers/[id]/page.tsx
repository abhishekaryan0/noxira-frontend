"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useAppStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastContext";
import { billingApi, type PlanDto } from "@/lib/billing-api";
import { formatINR, formatDate, formatNumber } from "@/lib/utils";
import { Tabs } from "@/components/ui/Tabs";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { SubscriptionStatusBadge } from "@/components/billing/SubscriptionStatusBadge";
import { UsageProgress } from "@/components/billing/UsageProgress";
import { ArrowLeft, LogIn, RefreshCw, ShieldAlert, Clock, Download } from "lucide-react";

export default function CustomerDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const customerId = String(params?.id || "");
  const { switchActiveCustomer } = useAppStore();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState("overview");
  const [detail, setDetail] = useState<any>(null);
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [showPlanModal, setShowPlanModal] = useState(false);
  const [planForm, setPlanForm] = useState({ planKey: "professional", billingInterval: "MONTHLY", isComplimentary: false, reason: "" });

  const [showTrialModal, setShowTrialModal] = useState(false);
  const [trialForm, setTrialForm] = useState({ extraDays: 7, reason: "" });
  const [showSubStatusDialog, setShowSubStatusDialog] = useState(false);
  const [subActionLoading, setSubActionLoading] = useState(false);
  const [subActionError, setSubActionError] = useState<string | null>(null);

  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [overrideForm, setOverrideForm] = useState({
    key: "seats.max",
    overrideType: "LIMIT" as "FEATURE" | "LIMIT",
    boolValue: true,
    limitValue: 20,
    isUnlimited: false,
    reason: "",
  });

  const loadDetail = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    try {
      const [dRes, pRes] = await Promise.all([
        billingApi.adminGetCustomerDetail(customerId),
        billingApi.adminListPlans(),
      ]);
      if (dRes.success) setDetail(dRes.data);
      if (pRes.success && Array.isArray(pRes.data)) setPlans(pRes.data);
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleAssignPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await billingApi.adminAssignCustomerPlan(customerId, planForm);
    if (res.success) {
      toast({ title: "Plan Updated", message: "Customer subscription updated.", type: "success" });
      setShowPlanModal(false);
      await loadDetail();
    } else {
      toast({ title: "Error", message: res.error || "Failed to update plan", type: "error" });
    }
  };

  const handleExtendTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await billingApi.adminExtendTrial(customerId, Number(trialForm.extraDays), trialForm.reason);
    if (res.success) {
      toast({ title: "Trial Extended", message: `Extended by ${trialForm.extraDays} days.`, type: "success" });
      setShowTrialModal(false);
      await loadDetail();
    } else {
      toast({ title: "Error", message: res.error || "Failed to extend trial", type: "error" });
    }
  };

  const handleSetOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await billingApi.adminSetCustomerOverride(customerId, overrideForm);
    if (res.success) {
      toast({ title: "Override Applied", message: `Saved override for ${overrideForm.key}.`, type: "success" });
      setShowOverrideModal(false);
      await loadDetail();
    } else {
      toast({ title: "Error", message: res.error || "Failed to save override", type: "error" });
    }
  };

  const handleToggleSubStatus = () => {
    const sub = detail?.currentSubscription;
    if (!sub) return;
    setSubActionError(null);
    setShowSubStatusDialog(true);
  };

  const confirmToggleSubStatus = async () => {
    const sub = detail?.currentSubscription;
    if (!sub || subActionLoading) return;
    const action = sub.status === "SUSPENDED" ? "REACTIVATE" : "SUSPEND";
    setSubActionLoading(true);
    setSubActionError(null);
    try {
      const res = await billingApi.adminSetCustomerStatus(
        customerId,
        action,
        `Superadmin ${action.toLowerCase()} from customer detail`,
      );
      if (res.success) {
        setShowSubStatusDialog(false);
        toast({
          title: action === "SUSPEND" ? "Subscription Suspended" : "Subscription Reactivated",
          message:
            action === "SUSPEND"
              ? "Subscription suspended successfully."
              : "Subscription reactivated successfully.",
          type: "success",
        });
        await loadDetail();
      } else {
        const errMsg = res.error || "Unable to update subscription status. Please try again.";
        setSubActionError(errMsg);
        toast({ title: "Action Failed", message: errMsg, type: "error" });
      }
    } catch (err: any) {
      const errMsg = err?.message || "Unable to update subscription status. Please try again.";
      setSubActionError(errMsg);
      toast({ title: "Action Failed", message: errMsg, type: "error" });
    } finally {
      setSubActionLoading(false);
    }
  };

  if (loading && !detail) {
    return (
      <AdminLayout>
        <div className="p-8 text-center text-xs text-slate-500">Loading workspace details...</div>
      </AdminLayout>
    );
  }

  if (!detail) {
    return (
      <AdminLayout>
        <div className="p-8 text-center text-xs text-slate-500">Workspace not found.</div>
      </AdminLayout>
    );
  }

  const cust = detail.customer;
  const sub = detail.currentSubscription;
  const subUsage = detail.usage?.subscriptionAllowanceUsage;

  return (
    <AdminLayout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#1e2d45]">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin/customers"
              className="p-2 rounded-lg border border-slate-200 dark:border-[#1e2d45] bg-white dark:bg-[#161d2e] text-slate-600 dark:text-slate-300"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white truncate">{cust.businessName}</h1>
                <SubscriptionStatusBadge status={sub?.status || "NONE"} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Owner: {cust.ownerName} ({cust.email}) · Workspace ID: <span className="font-mono">{cust.id.slice(0, 8)}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowPlanModal(true)}>
              Change Plan
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowTrialModal(true)} className="gap-1">
              <Clock className="w-3.5 h-3.5" />
              Extend Trial
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowOverrideModal(true)} className="gap-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              Override
            </Button>
            {sub && (
              <Button size="sm" variant="outline" onClick={handleToggleSubStatus}>
                {sub.status === "SUSPENDED" ? "Reactivate" : "Suspend"}
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => {
                switchActiveCustomer(cust.id);
                router.push("/dashboard");
              }}
              className="gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" />
              View Workspace
            </Button>
            <Button size="sm" variant="outline" onClick={loadDetail}>
              <RefreshCw className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        <Tabs
          tabs={[
            { id: "overview", label: "Overview" },
            { id: "subscription", label: "Subscription" },
            { id: "usage", label: "Usage" },
            { id: "channels", label: "Channels & Widgets" },
            { id: "billing", label: "Billing & Wallet" },
            { id: "activity", label: "Activity & Audit" },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        {activeTab === "overview" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Business &amp; Owner Details</h3>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#1e2d45]"><span className="text-slate-500">Business Name</span><span className="font-semibold">{cust.businessName}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#1e2d45]"><span className="text-slate-500">Owner</span><span className="font-semibold">{cust.ownerName}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#1e2d45]"><span className="text-slate-500">Email</span><span className="font-semibold">{cust.email}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#1e2d45]"><span className="text-slate-500">Mobile</span><span className="font-semibold">{cust.mobile}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#1e2d45]"><span className="text-slate-500">Location</span><span className="font-semibold">{cust.city}, {cust.state}</span></div>
              <div className="flex justify-between py-1.5"><span className="text-slate-500">Registered</span><span className="font-semibold">{formatDate(cust.createdAt)}</span></div>
            </div>

            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Workspace Summary</h3>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#1e2d45]"><span className="text-slate-500">Current Plan</span><span className="font-bold">{sub?.plan?.name || "None"}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#1e2d45]"><span className="text-slate-500">Messaging Wallet</span><span className="font-bold">{formatINR(Number(detail.wallet?.balance ?? 0), true)}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#1e2d45]"><span className="text-slate-500">Team Members</span><span className="font-semibold">{formatNumber(cust.teamCount)}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#1e2d45]"><span className="text-slate-500">Contacts</span><span className="font-semibold">{formatNumber(cust.contactCount)}</span></div>
              <div className="flex justify-between py-1.5"><span className="text-slate-500">Connected Channels</span><span className="font-semibold">{formatNumber(detail.channels?.length || 0)}</span></div>
            </div>
          </div>
        )}

        {activeTab === "subscription" && (
          <div className="space-y-4 text-xs">
            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Active Subscription</h3>
              {sub ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div><div className="text-slate-500">Plan</div><div className="font-bold">{sub.plan?.name} (v{sub.planVersion?.version})</div></div>
                  <div><div className="text-slate-500">Interval</div><div className="font-bold">{sub.billingInterval}</div></div>
                  <div><div className="text-slate-500">Amount</div><div className="font-bold">{formatINR(Number(sub.unitAmount), false)}</div></div>
                  <div><div className="text-slate-500">Renewal / End</div><div className="font-bold">{formatDate(sub.currentPeriodEnd)}</div></div>
                </div>
              ) : (
                <p className="text-slate-500">No subscription assigned.</p>
              )}
            </div>

            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Workspace Entitlement Overrides ({detail.entitlementOverrides?.length || 0})</h3>
              {(detail.entitlementOverrides || []).length === 0 ? (
                <p className="text-slate-500">No overrides applied.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {detail.entitlementOverrides.map((ov: any) => (
                    <div key={ov.id} className="py-2 flex justify-between">
                      <div>
                        <span className="font-mono font-bold">{ov.key}</span> ({ov.overrideType}) — <span className="text-slate-500">{ov.reason}</span>
                      </div>
                      <span className="font-semibold">
                        {ov.overrideType === "FEATURE" ? String(ov.boolValue) : ov.isUnlimited ? "Unlimited" : ov.limitValue}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "usage" && subUsage && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <UsageProgress label="Team Members" used={subUsage.seats.used} limit={subUsage.seats.limit} isUnlimited={subUsage.seats.isUnlimited} />
            <UsageProgress label="Contacts" used={subUsage.contacts.used} limit={subUsage.contacts.limit} isUnlimited={subUsage.contacts.isUnlimited} />
            <UsageProgress label="WhatsApp Numbers" used={subUsage.whatsappAccounts.used} limit={subUsage.whatsappAccounts.limit} isUnlimited={subUsage.whatsappAccounts.isUnlimited} />
            <UsageProgress label="Facebook Pages" used={subUsage.facebookAccounts.used} limit={subUsage.facebookAccounts.limit} isUnlimited={subUsage.facebookAccounts.isUnlimited} />
            <UsageProgress label="Instagram Accounts" used={subUsage.instagramAccounts.used} limit={subUsage.instagramAccounts.limit} isUnlimited={subUsage.instagramAccounts.isUnlimited} />
            <UsageProgress label="Website Widgets" used={subUsage.websiteWidgets.used} limit={subUsage.websiteWidgets.limit} isUnlimited={subUsage.websiteWidgets.isUnlimited} />
          </div>
        )}

        {activeTab === "channels" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Platform</th>
                  <th className="py-3 px-4 font-semibold">Account Name</th>
                  <th className="py-3 px-4 font-semibold">Identifier</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Webhook</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                {(detail.channels || []).map((ch: any) => (
                  <tr key={ch.id}>
                    <td className="py-3 px-4 font-semibold">{ch.channelType}</td>
                    <td className="py-3 px-4">{ch.name}</td>
                    <td className="py-3 px-4 font-mono text-[11px]">{ch.identifier}</td>
                    <td className="py-3 px-4">{ch.status}</td>
                    <td className="py-3 px-4">{ch.webhookStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "billing" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Invoice #</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Total</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                {(detail.invoices || []).map((inv: any) => (
                  <tr key={inv.id}>
                    <td className="py-3 px-4 font-semibold">{inv.invoiceNumber}</td>
                    <td className="py-3 px-4">{inv.invoiceType}</td>
                    <td className="py-3 px-4 font-bold">{formatINR(Number(inv.totalAmount), true)}</td>
                    <td className="py-3 px-4 uppercase">{inv.paymentStatus}</td>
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
        )}

        {activeTab === "activity" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 text-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Audit &amp; Activity History</h3>
            {(detail.activityLogs || []).length === 0 ? (
              <p className="text-slate-500">No administrative activity recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                {detail.activityLogs.map((log: any) => (
                  <div key={log.id} className="py-2.5 flex justify-between gap-4">
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white">{log.action}</span>
                      {log.reason && <span className="ml-2 text-slate-500">— {log.reason}</span>}
                    </div>
                    <span className="text-slate-400 shrink-0">{formatDate(log.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      <Modal isOpen={showPlanModal} onClose={() => setShowPlanModal(false)} title="Change Subscription Plan">
        <form onSubmit={handleAssignPlan} className="space-y-3 text-xs">
          <select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-2" value={planForm.planKey} onChange={(e) => setPlanForm({ ...planForm, planKey: e.target.value })}>
            {plans.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
          </select>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={planForm.isComplimentary} onChange={(e) => setPlanForm({ ...planForm, isComplimentary: e.target.checked })} />
            <span>Complimentary (₹0)</span>
          </label>
          <Input placeholder="Audit reason" value={planForm.reason} onChange={(e) => setPlanForm({ ...planForm, reason: e.target.value })} required />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowPlanModal(false)}>Cancel</Button>
            <Button type="submit" size="sm">Apply Plan</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={showTrialModal} onClose={() => setShowTrialModal(false)} title="Extend Workspace Trial">
        <form onSubmit={handleExtendTrial} className="space-y-3 text-xs">
          <Input type="number" min={1} max={90} value={trialForm.extraDays} onChange={(e) => setTrialForm({ ...trialForm, extraDays: Number(e.target.value) })} required />
          <Input placeholder="Reason for extension" value={trialForm.reason} onChange={(e) => setTrialForm({ ...trialForm, reason: e.target.value })} required />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowTrialModal(false)}>Cancel</Button>
            <Button type="submit" size="sm">Extend Trial</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={showOverrideModal} onClose={() => setShowOverrideModal(false)} title="Apply Entitlement Override">
        <form onSubmit={handleSetOverride} className="space-y-3 text-xs">
          <Input placeholder="Key (e.g. seats.max, analytics.advanced)" value={overrideForm.key} onChange={(e) => setOverrideForm({ ...overrideForm, key: e.target.value })} required />
          <select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-2" value={overrideForm.overrideType} onChange={(e) => setOverrideForm({ ...overrideForm, overrideType: e.target.value as any })}>
            <option value="LIMIT">LIMIT</option>
            <option value="FEATURE">FEATURE</option>
          </select>
          {overrideForm.overrideType === "LIMIT" ? (
            <Input type="number" value={overrideForm.limitValue} onChange={(e) => setOverrideForm({ ...overrideForm, limitValue: Number(e.target.value) })} />
          ) : (
            <label className="flex items-center gap-2"><input type="checkbox" checked={overrideForm.boolValue} onChange={(e) => setOverrideForm({ ...overrideForm, boolValue: e.target.checked })} /><span>Enabled</span></label>
          )}
          <Input placeholder="Reason (required)" value={overrideForm.reason} onChange={(e) => setOverrideForm({ ...overrideForm, reason: e.target.value })} required />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowOverrideModal(false)}>Cancel</Button>
            <Button type="submit" size="sm">Save Override</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={showSubStatusDialog}
        onClose={() => setShowSubStatusDialog(false)}
        onConfirm={confirmToggleSubStatus}
        isLoading={subActionLoading}
        error={subActionError}
        variant={sub?.status === "SUSPENDED" ? "warning" : "destructive"}
        title={sub?.status === "SUSPENDED" ? "Reactivate Subscription?" : "Suspend Subscription?"}
        description={
          sub?.status === "SUSPENDED"
            ? `Are you sure you want to reactivate the subscription for ${cust.businessName}?`
            : `Are you sure you want to suspend the subscription for ${cust.businessName}?`
        }
        consequence={
          sub?.status === "SUSPENDED"
            ? "Subscription-based workspace features will be restored according to the active plan."
            : "The customer may lose access to subscription-based features according to the suspension policy."
        }
        confirmText={sub?.status === "SUSPENDED" ? "Reactivate Subscription" : "Suspend Subscription"}
      />
    </AdminLayout>
  );
}
