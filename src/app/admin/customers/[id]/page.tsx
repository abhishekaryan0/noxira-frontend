"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useAppStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastContext";
import { billingApi, type PlanDto } from "@/lib/billing-api";
import {
  formatINR,
  formatDate,
  formatDateTime,
  formatIndianMobile,
  formatNumber,
  formatRelativeTime,
} from "@/lib/utils";
import { Tabs } from "@/components/ui/Tabs";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SubscriptionStatusBadge } from "@/components/billing/SubscriptionStatusBadge";
import { UsageProgress } from "@/components/billing/UsageProgress";
import {
  ArrowLeft,
  LogIn,
  RefreshCw,
  ShieldAlert,
  Clock,
  Download,
  Wallet,
  Users,
  Radio,
  CreditCard,
  Building2,
  Mail,
  Phone,
  MapPin,
  Copy,
  CheckCircle2,
  XCircle,
  Globe,
  Activity,
} from "lucide-react";

export default function CustomerDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const customerId = String(params?.id || "");
  const { switchActiveCustomer, updateCustomerStatus } = useAppStore();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState("overview");
  const [detail, setDetail] = useState<any>(null);
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [showPlanModal, setShowPlanModal] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState({
    planKey: "professional",
    billingInterval: "MONTHLY",
    isComplimentary: false,
    reason: "",
  });

  const [showTrialModal, setShowTrialModal] = useState(false);
  const [trialLoading, setTrialLoading] = useState(false);
  const [trialError, setTrialError] = useState<string | null>(null);
  const [trialForm, setTrialForm] = useState({ extraDays: 7, reason: "" });

  const [showSubStatusDialog, setShowSubStatusDialog] = useState(false);
  const [subActionLoading, setSubActionLoading] = useState(false);
  const [subActionError, setSubActionError] = useState<string | null>(null);

  const [showAccountDialog, setShowAccountDialog] = useState(false);
  const [accountActionLoading, setAccountActionLoading] = useState(false);
  const [accountActionError, setAccountActionError] = useState<string | null>(null);

  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [overrideLoading, setOverrideLoading] = useState(false);
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [overrideForm, setOverrideForm] = useState({
    key: "seats.max",
    overrideType: "LIMIT" as "LIMIT" | "FEATURE",
    limitValue: 25,
    boolValue: true,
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
    if (planLoading) return;
    setPlanLoading(true);
    setPlanError(null);
    try {
      const res = await billingApi.adminAssignCustomerPlan(customerId, planForm);
      if (res.success) {
        toast({ title: "Plan Updated", message: "Customer subscription updated.", type: "success" });
        setShowPlanModal(false);
        await loadDetail();
      } else {
        const errMsg = res.error || "Failed to update plan";
        setPlanError(errMsg);
        toast({ title: "Error", message: errMsg, type: "error" });
      }
    } finally {
      setPlanLoading(false);
    }
  };

  const handleExtendTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trialLoading) return;
    setTrialLoading(true);
    setTrialError(null);
    try {
      const res = await billingApi.adminExtendTrial(
        customerId,
        Number(trialForm.extraDays),
        trialForm.reason,
      );
      if (res.success) {
        toast({
          title: "Trial Extended",
          message: `Extended by ${trialForm.extraDays} days.`,
          type: "success",
        });
        setShowTrialModal(false);
        await loadDetail();
      } else {
        const errMsg = res.error || "Failed to extend trial";
        setTrialError(errMsg);
        toast({ title: "Error", message: errMsg, type: "error" });
      }
    } finally {
      setTrialLoading(false);
    }
  };

  const handleSetOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (overrideLoading) return;
    setOverrideLoading(true);
    setOverrideError(null);
    try {
      const res = await billingApi.adminSetCustomerOverride(customerId, overrideForm);
      if (res.success) {
        toast({
          title: "Override Applied",
          message: `Saved override for ${overrideForm.key}.`,
          type: "success",
        });
        setShowOverrideModal(false);
        await loadDetail();
      } else {
        const errMsg = res.error || "Failed to save override";
        setOverrideError(errMsg);
        toast({ title: "Error", message: errMsg, type: "error" });
      }
    } finally {
      setOverrideLoading(false);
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

  const confirmToggleAccountStatus = async () => {
    if (!detail?.customer || accountActionLoading) return;
    const isCurrentlyActive = String(detail.customer.accountStatus).toUpperCase() === "ACTIVE";
    const nextStatus = isCurrentlyActive ? "suspended" : "active";
    setAccountActionLoading(true);
    setAccountActionError(null);
    try {
      const res = await updateCustomerStatus(customerId, nextStatus);
      if (res.success) {
        setShowAccountDialog(false);
        await loadDetail();
      } else {
        setAccountActionError(res.error || "Unable to update account status.");
      }
    } finally {
      setAccountActionLoading(false);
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
  const accountStatusLower = String(cust.accountStatus || "active").toLowerCase() as
    | "active"
    | "suspended"
    | "pending_verification";
  const isAccountActive = String(cust.accountStatus).toUpperCase() === "ACTIVE";

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Top Header Card */}
        <div className="bg-white dark:bg-[#161d2e] rounded-2xl border border-slate-200 dark:border-[#1e2d45] p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <Link
                href="/admin/customers"
                className="p-2 rounded-xl border border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                title="Back to Customer Directory"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 text-[#2563EB] dark:text-blue-400 flex items-center justify-center font-bold text-sm shrink-0">
                {(cust.businessName || "NX").slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white truncate">
                    {cust.businessName}
                  </h1>
                  <StatusBadge status={accountStatusLower} />
                  {sub && <SubscriptionStatusBadge status={sub.status} />}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {cust.ownerName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5" />
                    {cust.email}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="w-3.5 h-3.5" />
                    {formatIndianMobile(cust.mobile)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(cust.id);
                      toast({ title: "Copied", message: "Workspace ID copied", type: "info" });
                    }}
                    className="inline-flex items-center gap-1 font-mono text-[11px] hover:text-slate-700 dark:hover:text-slate-200"
                    title="Copy full Workspace ID"
                  >
                    ID: {cust.id.slice(0, 8)}
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setPlanError(null);
                  setShowPlanModal(true);
                }}
              >
                Change Plan
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setTrialError(null);
                  setShowTrialModal(true);
                }}
                className="gap-1"
              >
                <Clock className="w-3.5 h-3.5" />
                Extend Trial
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setOverrideError(null);
                  setShowOverrideModal(true);
                }}
                className="gap-1"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Override
              </Button>
              {sub && (
                <Button size="sm" variant="outline" onClick={handleToggleSubStatus}>
                  {sub.status === "SUSPENDED" ? "Reactivate Sub" : "Suspend Sub"}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setAccountActionError(null);
                  setShowAccountDialog(true);
                }}
                className={
                  isAccountActive
                    ? "border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 gap-1"
                    : "border-emerald-200 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 gap-1"
                }
              >
                {isAccountActive ? (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Suspend Account</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Activate Account</span>
                  </>
                )}
              </Button>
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
              <Button size="sm" variant="outline" onClick={loadDetail} title="Refresh workspace data">
                <RefreshCw className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {/* 4 KPI Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-4 flex items-start justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Current Plan
              </div>
              <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                {sub?.plan?.name || "No Plan"}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {sub ? `${sub.billingInterval} · ${sub.status}` : "Unassigned"}
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-4 flex items-start justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Communication Wallet
              </div>
              <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {formatINR(Number(detail.wallet?.balance ?? 0), true)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Currency: {detail.wallet?.currency || "INR"}
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-4 flex items-start justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Team &amp; Contacts
              </div>
              <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {formatNumber(cust.teamCount)} Members
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {formatNumber(cust.contactCount)} saved contacts
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-4 flex items-start justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Connected Channels
              </div>
              <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {formatNumber(detail.channels?.length || 0)} Channels
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {formatNumber(detail.widgets?.length || 0)} Website Live Chat widgets
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-[#0D9488] flex items-center justify-center">
              <Radio className="w-4 h-4" />
            </div>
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

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Business & Owner Identity */}
              <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Building2 className="w-4 h-4 text-[#2563EB]" />
                  <span>Business &amp; Owner Profile</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  <div className="flex justify-between py-2"><span className="text-slate-500">Business Name</span><span className="font-semibold text-slate-900 dark:text-white">{cust.businessName}</span></div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">Authorized Owner</span><span className="font-semibold text-slate-900 dark:text-white">{cust.ownerName}</span></div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">Login Email</span><span className="font-semibold text-slate-900 dark:text-white">{cust.email}</span></div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">Login Mobile</span><span className="font-mono font-semibold text-slate-900 dark:text-white">{formatIndianMobile(cust.mobile)}</span></div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">Category</span><span className="font-semibold text-slate-900 dark:text-white">{cust.businessCategory}</span></div>
                  <div className="flex justify-between py-2">
                    <span className="text-slate-500 inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> Location</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{cust.city}, {cust.state}</span>
                  </div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">GSTIN</span><span className="font-mono font-semibold text-slate-900 dark:text-white">{cust.gstin || "Not provided"}</span></div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">Registered</span><span className="font-semibold text-slate-900 dark:text-white">{formatDate(cust.createdAt)}</span></div>
                </div>
              </div>

              {/* Subscription & Billing Snapshot */}
              <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <CreditCard className="w-4 h-4 text-[#0D9488]" />
                  <span>Subscription &amp; Governance</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  <div className="flex justify-between py-2"><span className="text-slate-500">Account Status</span><StatusBadge status={accountStatusLower} /></div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">Subscription Status</span>{sub ? <SubscriptionStatusBadge status={sub.status} /> : <span className="text-slate-400">None</span>}</div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">Plan &amp; Version</span><span className="font-semibold text-slate-900 dark:text-white">{sub ? `${sub.plan?.name} (v${sub.planVersion?.version})` : "None"}</span></div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">Billing Cycle</span><span className="font-semibold text-slate-900 dark:text-white">{sub ? `${sub.billingInterval} · ${sub.isComplimentary ? "Complimentary" : formatINR(Number(sub.unitAmount), false)}` : "—"}</span></div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">Current Period</span><span className="font-semibold text-slate-900 dark:text-white">{sub ? `${formatDate(sub.currentPeriodStart, false)} → ${formatDate(sub.currentPeriodEnd, false)}` : "—"}</span></div>
                  {sub?.trialEnd && (
                    <div className="flex justify-between py-2"><span className="text-slate-500">Trial Ends</span><span className="font-semibold text-amber-600 dark:text-amber-400">{formatDate(sub.trialEnd)}</span></div>
                  )}
                  <div className="flex justify-between py-2"><span className="text-slate-500">Active Overrides</span><span className="font-semibold text-slate-900 dark:text-white">{detail.entitlementOverrides?.length || 0}</span></div>
                  <div className="flex justify-between py-2"><span className="text-slate-500">Invoices Recorded</span><span className="font-semibold text-slate-900 dark:text-white">{detail.invoices?.length || 0}</span></div>
                </div>
              </div>
            </div>

            {/* Quick Allowance Snapshot */}
            {subUsage && (
              <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Allowance Utilization</h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("usage")}
                    className="text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    View all limits →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <UsageProgress label="Team Members" used={subUsage.seats.used} limit={subUsage.seats.limit} isUnlimited={subUsage.seats.isUnlimited} />
                  <UsageProgress label="Contacts" used={subUsage.contacts.used} limit={subUsage.contacts.limit} isUnlimited={subUsage.contacts.isUnlimited} />
                  <UsageProgress label="WhatsApp Numbers" used={subUsage.whatsappAccounts.used} limit={subUsage.whatsappAccounts.limit} isUnlimited={subUsage.whatsappAccounts.isUnlimited} />
                  <UsageProgress label="Website Widgets" used={subUsage.websiteWidgets.used} limit={subUsage.websiteWidgets.limit} isUnlimited={subUsage.websiteWidgets.isUnlimited} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUBSCRIPTION TAB */}
        {activeTab === "subscription" && (
          <div className="space-y-4 text-xs">
            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Active Subscription</h3>
              {sub ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div><div className="text-slate-500">Plan</div><div className="font-bold text-slate-900 dark:text-white mt-0.5">{sub.plan?.name} (v{sub.planVersion?.version})</div></div>
                  <div><div className="text-slate-500">Interval</div><div className="font-bold text-slate-900 dark:text-white mt-0.5">{sub.billingInterval}</div></div>
                  <div><div className="text-slate-500">Amount</div><div className="font-bold text-slate-900 dark:text-white mt-0.5">{sub.isComplimentary ? "Complimentary (₹0)" : formatINR(Number(sub.unitAmount), false)}</div></div>
                  <div><div className="text-slate-500">Renewal / End</div><div className="font-bold text-slate-900 dark:text-white mt-0.5">{formatDate(sub.currentPeriodEnd)}</div></div>
                </div>
              ) : (
                <p className="text-slate-500">No subscription assigned.</p>
              )}

              {sub?.workspaceAddOns && sub.workspaceAddOns.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-[#1e2d45]">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Active Add-Ons</div>
                  <div className="flex flex-wrap gap-2">
                    {sub.workspaceAddOns.map((a: any) => (
                      <span key={a.id} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold">
                        {a.addOn?.name || a.addOnId} × {a.quantity}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Workspace Entitlement Overrides ({detail.entitlementOverrides?.length || 0})
              </h3>
              {(detail.entitlementOverrides || []).length === 0 ? (
                <p className="text-slate-500">No overrides applied.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {detail.entitlementOverrides.map((ov: any) => (
                    <div key={ov.id} className="py-2.5 flex justify-between gap-4">
                      <div>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">{ov.key}</span>{" "}
                        <span className="text-slate-400">({ov.overrideType})</span> —{" "}
                        <span className="text-slate-500">{ov.reason}</span>
                      </div>
                      <span className="font-semibold text-slate-900 dark:text-white shrink-0">
                        {ov.overrideType === "FEATURE" ? String(ov.boolValue) : ov.isUnlimited ? "Unlimited" : ov.limitValue}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Subscription History ({detail.subscriptionHistory?.length || 0})
              </h3>
              {(detail.subscriptionHistory || []).length === 0 ? (
                <p className="text-slate-500">No subscription history recorded.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {detail.subscriptionHistory.map((h: any) => (
                    <div key={h.id} className="py-2.5 flex items-center justify-between gap-4">
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-white">{h.eventType}</span>
                        {(h.fromStatus || h.toStatus) && (
                          <span className="ml-2 text-slate-500">
                            {h.fromStatus || "—"} → {h.toStatus || "—"}
                          </span>
                        )}
                        {h.reason && <span className="ml-2 text-slate-500">({h.reason})</span>}
                      </div>
                      <span className="text-slate-400 shrink-0">{formatDateTime(h.createdAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* USAGE TAB */}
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

        {/* CHANNELS & WIDGETS TAB */}
        {activeTab === "channels" && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45] flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Connected Messaging Channels ({detail.channels?.length || 0})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Platform</th>
                      <th className="py-3 px-4 font-semibold">Account Name</th>
                      <th className="py-3 px-4 font-semibold">Identifier</th>
                      <th className="py-3 px-4 font-semibold">Assigned Teams</th>
                      <th className="py-3 px-4 font-semibold">Conversations</th>
                      <th className="py-3 px-4 font-semibold">Status &amp; Webhook</th>
                      <th className="py-3 px-4 font-semibold">Last Sync</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                    {(detail.channels || []).map((ch: any) => (
                      <tr key={ch.id}>
                        <td className="py-3 px-4 font-semibold">{ch.channelType}</td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{ch.name}</td>
                        <td className="py-3 px-4 font-mono text-[11px]">{ch.username || ch.identifier}</td>
                        <td className="py-3 px-4">
                          {ch.teamAccess && ch.teamAccess.length > 0
                            ? ch.teamAccess.map((ta: any) => ta.team?.name).filter(Boolean).join(", ")
                            : "Owner / Admin only"}
                        </td>
                        <td className="py-3 px-4 tabular-nums">{formatNumber(ch.totalConversations || 0)}</td>
                        <td className="py-3 px-4">
                          <span className="font-semibold">{ch.status}</span>
                          <span className="text-slate-400"> · {ch.webhookStatus}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {ch.lastSyncAt ? formatRelativeTime(ch.lastSyncAt) : "—"}
                        </td>
                      </tr>
                    ))}
                    {(detail.channels || []).length === 0 && (
                      <tr><td colSpan={7} className="py-6 text-center text-slate-500">No channels connected yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Website Live Chat Widgets ({detail.widgets?.length || 0})
                </h3>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Widget Name</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Last Activity</th>
                    <th className="py-3 px-4 font-semibold">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {(detail.widgets || []).map((w: any) => (
                    <tr key={w.id}>
                      <td className="py-3 px-4 font-semibold">{w.name}</td>
                      <td className="py-3 px-4">{w.status}</td>
                      <td className="py-3 px-4 text-slate-500">{w.lastActivityAt ? formatRelativeTime(w.lastActivityAt) : "—"}</td>
                      <td className="py-3 px-4 text-slate-500">{formatDate(w.createdAt, false)}</td>
                    </tr>
                  ))}
                  {(detail.widgets || []).length === 0 && (
                    <tr><td colSpan={4} className="py-6 text-center text-slate-500">No website chat widgets created.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* BILLING & WALLET TAB */}
        {activeTab === "billing" && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45]">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Invoices ({detail.invoices?.length || 0})
                </h3>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Invoice #</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Total</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {(detail.invoices || []).map((inv: any) => (
                    <tr key={inv.id}>
                      <td className="py-3 px-4 font-semibold">{inv.invoiceNumber}</td>
                      <td className="py-3 px-4">{inv.invoiceType}</td>
                      <td className="py-3 px-4 font-bold tabular-nums">{formatINR(Number(inv.totalAmount), true)}</td>
                      <td className="py-3 px-4 uppercase">{inv.paymentStatus}</td>
                      <td className="py-3 px-4 text-slate-500">{formatDate(inv.createdAt, false)}</td>
                      <td className="py-3 px-4 text-right">
                        <Button size="sm" variant="outline" onClick={() => billingApi.downloadInvoicePdf(inv.id, inv.invoiceNumber)} className="gap-1">
                          <Download className="w-3.5 h-3.5" /> PDF
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {(detail.invoices || []).length === 0 && (
                    <tr><td colSpan={6} className="py-6 text-center text-slate-500">No invoices generated yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45]">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Recent Wallet Transactions ({detail.transactions?.length || 0})
                </h3>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Amount</th>
                    <th className="py-3 px-4 font-semibold">Balance After</th>
                    <th className="py-3 px-4 font-semibold">Description</th>
                    <th className="py-3 px-4 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {(detail.transactions || []).map((tx: any) => (
                    <tr key={tx.id}>
                      <td className="py-3 px-4 font-semibold">{tx.type}</td>
                      <td className="py-3 px-4 font-bold tabular-nums">{formatINR(Number(tx.amount), true)}</td>
                      <td className="py-3 px-4 tabular-nums">{formatINR(Number(tx.newBalance), true)}</td>
                      <td className="py-3 px-4 text-slate-500">{tx.description || "—"}</td>
                      <td className="py-3 px-4 text-slate-500">{formatDateTime(tx.createdAt)}</td>
                    </tr>
                  ))}
                  {(detail.transactions || []).length === 0 && (
                    <tr><td colSpan={5} className="py-6 text-center text-slate-500">No wallet transactions recorded.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ACTIVITY TAB */}
        {activeTab === "activity" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 text-xs">
            <div className="flex items-center gap-2 mb-3">
              <Activity className="w-4 h-4 text-[#2563EB]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Audit &amp; Activity History</h3>
            </div>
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
                    <span className="text-slate-400 shrink-0">{formatDateTime(log.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      <Modal
        isOpen={showPlanModal}
        onClose={() => {
          if (!planLoading) setShowPlanModal(false);
        }}
        size="md"
        title="Change Subscription Plan"
        description={`Assign a new SaaS plan and billing cycle for ${cust.businessName}.`}
      >
        <form onSubmit={handleAssignPlan} className="space-y-4 text-xs">
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-slate-50 dark:bg-slate-800/40 p-3 flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Current Subscription</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {sub ? `${sub.plan?.name || sub.planId} · ${sub.billingInterval}` : "No active plan"}
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              Target Plan *
            </label>
            <select
              className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              value={planForm.planKey}
              disabled={planLoading}
              onChange={(e) => setPlanForm({ ...planForm, planKey: e.target.value })}
            >
              {plans.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              Billing Interval
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["MONTHLY", "ANNUAL"] as const).map((interval) => (
                <button
                  key={interval}
                  type="button"
                  disabled={planLoading}
                  onClick={() => setPlanForm({ ...planForm, billingInterval: interval })}
                  className={`py-2 px-3 rounded-lg border font-semibold transition-colors ${
                    planForm.billingInterval === interval
                      ? "bg-[#2563EB] text-white border-[#2563EB]"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {interval === "MONTHLY" ? "Monthly Billing" : "Annual Billing"}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/30 p-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              checked={planForm.isComplimentary}
              disabled={planLoading}
              onChange={(e) => setPlanForm({ ...planForm, isComplimentary: e.target.checked })}
            />
            <div>
              <div className="font-semibold text-slate-900 dark:text-white">
                Grant Complimentary Access (₹0)
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Assign full plan entitlements without generating a paid charge.
              </div>
            </div>
          </label>

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              Audit Reason *
            </label>
            <Input
              placeholder="e.g. Upgraded per enterprise onboarding request"
              value={planForm.reason}
              disabled={planLoading}
              onChange={(e) => setPlanForm({ ...planForm, reason: e.target.value })}
              required
            />
          </div>

          {planError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-rose-700 dark:text-rose-300"
            >
              {planError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={planLoading}
              onClick={() => setShowPlanModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={planLoading} disabled={planLoading}>
              Apply Plan
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={showTrialModal}
        onClose={() => {
          if (!trialLoading) setShowTrialModal(false);
        }}
        size="md"
        title="Extend Workspace Trial"
        description={`Add extra trial days to ${cust.businessName} and log the extension reason.`}
      >
        <form onSubmit={handleExtendTrial} className="space-y-4 text-xs">
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-amber-800 dark:text-amber-300">
                Current Trial End
              </div>
              <div className="font-semibold text-amber-950 dark:text-amber-100">
                {sub?.trialEnd ? formatDate(sub.trialEnd) : "Starts from today"}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-amber-800 dark:text-amber-300">
                New Trial End (+{Number(trialForm.extraDays) || 0}d)
              </div>
              <div className="font-bold text-amber-950 dark:text-amber-100">
                {formatDate(
                  new Date(
                    (sub?.trialEnd && new Date(sub.trialEnd).getTime() > Date.now()
                      ? new Date(sub.trialEnd).getTime()
                      : Date.now()) +
                      Math.max(1, Number(trialForm.extraDays) || 1) * 86400_000,
                  ).toISOString(),
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              Additional Trial Days (1–90) *
            </label>
            <div className="flex flex-wrap gap-1.5 pb-1">
              {[3, 7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={trialLoading}
                  onClick={() => setTrialForm({ ...trialForm, extraDays: d })}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors ${
                    Number(trialForm.extraDays) === d
                      ? "bg-[#2563EB] text-white border-[#2563EB]"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  +{d} Days
                </button>
              ))}
            </div>
            <Input
              type="number"
              min={1}
              max={90}
              value={trialForm.extraDays}
              disabled={trialLoading}
              onChange={(e) => setTrialForm({ ...trialForm, extraDays: Number(e.target.value) })}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              Reason for Extension *
            </label>
            <Input
              placeholder="e.g. Awaiting WhatsApp Business API verification"
              value={trialForm.reason}
              disabled={trialLoading}
              onChange={(e) => setTrialForm({ ...trialForm, reason: e.target.value })}
              required
            />
          </div>

          {trialError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-rose-700 dark:text-rose-300"
            >
              {trialError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={trialLoading}
              onClick={() => setShowTrialModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={trialLoading} disabled={trialLoading}>
              Extend Trial
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={showOverrideModal}
        onClose={() => {
          if (!overrideLoading) setShowOverrideModal(false);
        }}
        size="md"
        title="Apply Entitlement Override"
        description={`Override a specific plan limit or feature flag for ${cust.businessName}.`}
      >
        <form onSubmit={handleSetOverride} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              Entitlement Key *
            </label>
            <div className="flex flex-wrap gap-1.5 pb-1">
              {[
                { key: "seats.max", type: "LIMIT" as const },
                { key: "contacts.max", type: "LIMIT" as const },
                { key: "channels.whatsapp.max", type: "LIMIT" as const },
                { key: "channels.telegram.max", type: "LIMIT" as const },
                { key: "widgets.max", type: "LIMIT" as const },
                { key: "analytics.advanced", type: "FEATURE" as const },
              ].map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  disabled={overrideLoading}
                  onClick={() =>
                    setOverrideForm({
                      ...overrideForm,
                      key: preset.key,
                      overrideType: preset.type,
                    })
                  }
                  className={`px-2 py-1 rounded-md border font-mono text-[10px] font-semibold transition-colors ${
                    overrideForm.key === preset.key
                      ? "bg-[#2563EB] text-white border-[#2563EB]"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {preset.key}
                </button>
              ))}
            </div>
            <Input
              placeholder="Key (e.g. seats.max, analytics.advanced)"
              value={overrideForm.key}
              disabled={overrideLoading}
              onChange={(e) => setOverrideForm({ ...overrideForm, key: e.target.value })}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              Override Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["LIMIT", "FEATURE"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={overrideLoading}
                  onClick={() => setOverrideForm({ ...overrideForm, overrideType: t })}
                  className={`py-2 px-3 rounded-lg border font-semibold transition-colors ${
                    overrideForm.overrideType === t
                      ? "bg-[#2563EB] text-white border-[#2563EB]"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {t === "LIMIT" ? "Numeric Limit" : "Feature Flag"}
                </button>
              ))}
            </div>
          </div>

          {overrideForm.overrideType === "LIMIT" ? (
            <div className="space-y-2.5">
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/30 p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                  checked={overrideForm.isUnlimited}
                  disabled={overrideLoading}
                  onChange={(e) =>
                    setOverrideForm({ ...overrideForm, isUnlimited: e.target.checked })
                  }
                />
                <span className="font-semibold text-slate-900 dark:text-white">
                  Set Unlimited Allowance
                </span>
              </label>
              {!overrideForm.isUnlimited && (
                <div className="space-y-1.5">
                  <label className="block font-semibold text-slate-700 dark:text-slate-200">
                    Limit Value *
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={overrideForm.limitValue}
                    disabled={overrideLoading}
                    onChange={(e) =>
                      setOverrideForm({ ...overrideForm, limitValue: Number(e.target.value) })
                    }
                    required
                  />
                </div>
              )}
            </div>
          ) : (
            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/30 p-3 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                checked={overrideForm.boolValue}
                disabled={overrideLoading}
                onChange={(e) => setOverrideForm({ ...overrideForm, boolValue: e.target.checked })}
              />
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">Feature Enabled</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Explicitly enable or disable this capability for this workspace.
                </div>
              </div>
            </label>
          )}

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              Audit Reason *
            </label>
            <Input
              placeholder="e.g. Custom seat allowance approved by account team"
              value={overrideForm.reason}
              disabled={overrideLoading}
              onChange={(e) => setOverrideForm({ ...overrideForm, reason: e.target.value })}
              required
            />
          </div>

          {overrideError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-rose-700 dark:text-rose-300"
            >
              {overrideError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={overrideLoading}
              onClick={() => setShowOverrideModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={overrideLoading} disabled={overrideLoading}>
              Save Override
            </Button>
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

      <ConfirmDialog
        isOpen={showAccountDialog}
        onClose={() => setShowAccountDialog(false)}
        onConfirm={confirmToggleAccountStatus}
        isLoading={accountActionLoading}
        error={accountActionError}
        variant={isAccountActive ? "destructive" : "warning"}
        title={isAccountActive ? "Suspend Customer Account?" : "Activate Customer Account?"}
        description={
          isAccountActive
            ? `Are you sure you want to suspend ${cust.businessName} (${cust.email})?`
            : `Are you sure you want to reactivate ${cust.businessName} (${cust.email})?`
        }
        consequence={
          isAccountActive
            ? "The customer owner and workspace team members will be blocked from logging in and active sessions will be revoked immediately."
            : "The customer owner and workspace team members will regain login access."
        }
        confirmText={isAccountActive ? "Suspend Account" : "Activate Account"}
      />
    </AdminLayout>
  );
}
