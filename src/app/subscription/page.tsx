"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/ToastContext";
import { formatINR, formatDate, formatNumber } from "@/lib/utils";
import {
  formatEntitlementValue,
  getEntitlementLabel,
  isCustomerVisibleEntitlementKey,
  sanitizeCustomerPlanDescription,
} from "@/lib/entitlement-display";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { billingApi, type AddOnDto, type PlanDto } from "@/lib/billing-api";
import { runRazorpayCheckout } from "@/lib/razorpay-checkout";
import { useEntitlements } from "@/lib/entitlement-context";
import { SubscriptionStatusBadge } from "@/components/billing/SubscriptionStatusBadge";
import { UsageProgress } from "@/components/billing/UsageProgress";
import { PlanComparison } from "@/components/billing/PlanComparison";
import { AddOnPurchaseDialog } from "@/components/billing/AddOnPurchaseDialog";
import { StatCardSkeletonGrid, CardGridSkeleton, ListSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import {
  CreditCard,
  Download,
  Wallet,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Plus,
  Building2,
  RefreshCw,
} from "lucide-react";

export default function SubscriptionPage() {
  const { invoices, activeCustomerId, refreshFromDatabase } = useAppStore();
  const { user, isAuthLoading: authLoading } = useAuth();
  const { refreshEntitlements } = useEntitlements();
  const { toast } = useToast();
  const requestIdRef = useRef(0);

  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [addOns, setAddOns] = useState<AddOnDto[]>([]);
  const [usageData, setUsageData] = useState<any>(null);
  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  const [billingInterval, setBillingInterval] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [loadingPlanKey, setLoadingPlanKey] = useState<string | null>(null);
  const [selectedAddOn, setSelectedAddOn] = useState<AddOnDto | null>(null);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [downgradeWarning, setDowngradeWarning] = useState<{
    targetPlanKey: string;
    exceedingResources: Array<{ limitKey: string; currentUsage: number; newLimit: number }>;
    message: string;
  } | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [addrForm, setAddrForm] = useState({
    legalName: "",
    gstin: "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
    country: "IN",
  });

  const loadData = useCallback(async (isWorkspaceSwitch = false) => {
    if (authLoading || !user) return;
    const reqId = ++requestIdRef.current;
    if (isWorkspaceSwitch) {
      setOverview(null);
      setHasLoaded(false);
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [ovRes, plansRes, addOnsRes, pmRes] = await Promise.all([
        billingApi.getWorkspaceOverview(),
        billingApi.listPublicPlans(),
        billingApi.listPublicAddOns(),
        billingApi.listPaymentMethods(),
      ]);
      if (reqId !== requestIdRef.current) return;
      if (!ovRes.success) {
        setLoadError(ovRes.error || "Failed to load subscription overview");
      } else {
        setOverview(ovRes.data);
        setUsageData(ovRes.data.usage);
        if (ovRes.data.subscription?.billingInterval === "ANNUAL") {
          setBillingInterval("ANNUAL");
        }
      }
      if (plansRes.success && Array.isArray(plansRes.data)) setPlans(plansRes.data);
      if (addOnsRes.success && Array.isArray(addOnsRes.data)) setAddOns(addOnsRes.data);
      if (pmRes.success && Array.isArray(pmRes.data)) setPaymentMethods(pmRes.data);
      void refreshFromDatabase();
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setLoadError((err as Error)?.message || "Network error while loading subscription");
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
        setHasLoaded(true);
      }
    }
  }, [authLoading, user, refreshFromDatabase]);

  useEffect(() => {
    void loadData(true);
  }, [loadData, activeCustomerId]);

  const handleSelectPlan = async (plan: PlanDto) => {
    setLoadingPlanKey(plan.key);
    try {
      const currentSub = overview?.subscription;
      if (!currentSub) {
        const res = await billingApi.createPaymentOrder({
          purpose: "SUBSCRIPTION",
          planKey: plan.key,
          billingInterval,
          startTrial: plan.trialDays > 0,
        });
        if (!res.success || !res.data) {
          toast({ title: "Subscription Error", message: res.error || "Failed to initiate subscription", type: "error" });
          return;
        }
        if (!res.data.requiresPayment) {
          toast({ title: "Trial Activated", message: `${plan.name} trial is now active.`, type: "success" });
          await Promise.all([loadData(), refreshEntitlements(), refreshFromDatabase()]);
          return;
        }
        const outcome = await runRazorpayCheckout(res.data, {
          description: `${plan.name} (${billingInterval}) Subscription`,
        });
        if (outcome.status === "verified") {
          toast({ title: "Subscription Activated", message: `${plan.name} plan is now active.`, type: "success" });
          await Promise.all([loadData(), refreshEntitlements(), refreshFromDatabase()]);
        } else if (outcome.status === "dismissed") {
          toast({ title: "Checkout Closed", message: "Payment was not completed. Your plan remains unchanged.", type: "info" });
        } else {
          toast({ title: "Payment Failed", message: outcome.error || "Payment could not be verified.", type: "error" });
        }
        return;
      }

      const currentOrder = plans.find((p) => p.key === currentSub.plan?.key)?.displayOrder ?? 0;
      if (plan.displayOrder >= currentOrder) {
        const res = await billingApi.createPaymentOrder({
          purpose: "PLAN_UPGRADE",
          targetPlanKey: plan.key,
          billingInterval,
        });
        if (!res.success || !res.data) {
          toast({ title: "Upgrade Failed", message: res.error || "Unable to initiate upgrade", type: "error" });
          return;
        }
        if (!res.data.requiresPayment) {
          toast({ title: "Plan Upgraded", message: `Upgraded to ${plan.name}.`, type: "success" });
          await Promise.all([loadData(), refreshEntitlements(), refreshFromDatabase()]);
          return;
        }
        const outcome = await runRazorpayCheckout(res.data, {
          description: `Upgrade to ${plan.name} (${billingInterval})`,
        });
        if (outcome.status === "verified") {
          toast({ title: "Plan Upgraded", message: `Successfully upgraded to ${plan.name}.`, type: "success" });
          await Promise.all([loadData(), refreshEntitlements(), refreshFromDatabase()]);
        } else if (outcome.status === "dismissed") {
          toast({ title: "Upgrade Cancelled", message: "Checkout closed. Your current plan has been preserved.", type: "info" });
        } else {
          toast({ title: "Payment Failed", message: outcome.error || "Upgrade payment could not be verified.", type: "error" });
        }
      } else {
        const res = await billingApi.downgradeSubscription({
          targetPlanKey: plan.key,
          billingInterval,
          confirmed: false,
        });
        if (!res.success) {
          toast({ title: "Downgrade Failed", message: res.error || "Unable to schedule downgrade", type: "error" });
          return;
        }
        if (res.data?.requiresConfirmation) {
          setDowngradeWarning({
            targetPlanKey: plan.key,
            exceedingResources: res.data.exceedingResources || [],
            message: res.data.message,
          });
          return;
        }
        toast({
          title: "Downgrade Scheduled",
          message: `Your plan will switch to ${plan.name} on your next renewal date.`,
          type: "success",
        });
        await loadData();
      }
    } finally {
      setLoadingPlanKey(null);
    }
  };

  const handleConfirmDowngrade = async () => {
    if (!downgradeWarning) return;
    const res = await billingApi.downgradeSubscription({
      targetPlanKey: downgradeWarning.targetPlanKey,
      billingInterval,
      confirmed: true,
    });
    if (res.success) {
      toast({ title: "Downgrade Scheduled", message: "Your downgrade is scheduled for the next renewal date.", type: "success" });
      setDowngradeWarning(null);
      await loadData();
    } else {
      toast({ title: "Error", message: res.error || "Failed to schedule downgrade", type: "error" });
    }
  };

  const handleConfirmCancel = async () => {
    const res = await billingApi.cancelSubscription({ reason: cancelReason || undefined });
    if (res.success) {
      toast({
        title: "Cancellation Scheduled",
        message: "Your subscription will remain active until the end of the current billing period.",
        type: "success",
      });
      setShowCancelModal(false);
      setCancelReason("");
      await loadData();
    } else {
      toast({ title: "Error", message: res.error || "Failed to cancel subscription", type: "error" });
    }
  };

  const handlePurchaseAddOn = async (addOnKey: string, quantity: number) => {
    const res = await billingApi.createPaymentOrder({
      purpose: "ADDON_PURCHASE",
      addOnKey,
      quantity,
    });
    if (!res.success || !res.data) {
      toast({ title: "Add-on Error", message: res.error || "Unable to initiate add-on purchase", type: "error" });
      return;
    }
    const outcome = await runRazorpayCheckout(res.data, {
      description: `Add-on: ${addOnKey} x${quantity}`,
    });
    if (outcome.status === "verified") {
      toast({ title: "Add-on Activated", message: "Your add-on has been activated and entitlements updated.", type: "success" });
      await Promise.all([loadData(), refreshEntitlements(), refreshFromDatabase()]);
    } else if (outcome.status === "dismissed") {
      toast({ title: "Checkout Closed", message: "Add-on payment was cancelled.", type: "info" });
    } else {
      toast({ title: "Payment Failed", message: outcome.error || "Add-on payment verification failed.", type: "error" });
    }
  };

  const handleFilterUsage = async () => {
    const res = await billingApi.getUsageDashboard(dateFrom || undefined, dateTo || undefined);
    if (res.success) setUsageData(res.data);
  };

  const handleSaveBillingAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await billingApi.upsertBillingAddress(addrForm);
    if (res.success) {
      toast({ title: "Billing Address Saved", message: "Tax & invoicing details updated.", type: "success" });
    } else {
      toast({ title: "Validation Error", message: res.error || "Please check required fields.", type: "error" });
    }
  };

  const sub = overview?.subscription;
  const wallet = overview?.wallet;
  const subUsage = usageData?.subscriptionAllowanceUsage;
  const commUsage = usageData?.communicationUsage;
  const aiUsage = usageData?.aiAndAddOnUsage;

  const tabs = [
    { id: "overview", label: "Billing Overview" },
    { id: "plan", label: "My Plan & Add-ons" },
    { id: "usage", label: "Usage & Metering" },
    { id: "invoices", label: "Invoices" },
    { id: "payment-methods", label: "Payment Methods & Tax" },
  ];

  return (
    <ClientLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Subscription &amp; Billing
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manage your Noxira platform plan, add-ons, usage allowances, invoices, and separate messaging wallet.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowCompareModal(true)}>
              Compare Plans
            </Button>
            <Button variant="outline" size="sm" onClick={() => loadData(false)} disabled={loading} className="gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {!hasLoaded || (loading && !overview) ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2"><StatCardSkeletonGrid count={2} /></div>
              <CardGridSkeleton count={1} />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ListSkeleton rows={4} />
              <ListSkeleton rows={4} />
            </div>
          </div>
        ) : loadError && !overview ? (
          <ErrorRetryState message={loadError} onRetry={() => loadData(false)} />
        ) : (
        <>
        {/* A. BILLING OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Current Subscription
                      </span>
                      <SubscriptionStatusBadge status={sub?.status || "NONE"} />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                      {sub ? `${sub.plan?.name} Plan` : "No Active Plan"}
                    </h2>
                    {sub && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Billing cycle: <span className="font-semibold">{sub.billingInterval === "ANNUAL" ? "Annual" : "Monthly"}</span>
                        {sub.currentPeriodStart && (
                          <>
                            {" · "}Start date: <span className="font-semibold">{formatDate(sub.currentPeriodStart)}</span>
                          </>
                        )}
                        {sub.currentPeriodEnd && (
                          <>
                            {" · "}Next billing: <span className="font-semibold">{formatDate(sub.currentPeriodEnd)}</span>
                          </>
                        )}
                        {" · "}
                        <span className="font-semibold">
                          {sub.cancelAtPeriodEnd ? "Cancels at period end" : sub.status === "SUSPENDED" ? "Paused / Suspended" : "Auto-renews"}
                        </span>
                      </p>
                    )}
                    {sub?.status === "SUSPENDED" && (
                      <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Your subscription is currently suspended. Upgrade or contact support to restore full plan features.
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                      {sub ? formatINR(Number(sub.unitAmount), false) : "₹0"}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      per {sub?.billingInterval === "ANNUAL" ? "year" : "month"} (excl. GST)
                    </div>
                  </div>
                </div>

                {subUsage && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-[#1e2d45]">
                    <UsageProgress label="Team Members" used={subUsage.seats.used} limit={subUsage.seats.limit} isUnlimited={subUsage.seats.isUnlimited} />
                    <UsageProgress label="WhatsApp Numbers" used={subUsage.whatsappAccounts.used} limit={subUsage.whatsappAccounts.limit} isUnlimited={subUsage.whatsappAccounts.isUnlimited} />
                    <UsageProgress label="Facebook Pages" used={subUsage.facebookAccounts.used} limit={subUsage.facebookAccounts.limit} isUnlimited={subUsage.facebookAccounts.isUnlimited} />
                    <UsageProgress label="Instagram Accounts" used={subUsage.instagramAccounts.used} limit={subUsage.instagramAccounts.limit} isUnlimited={subUsage.instagramAccounts.isUnlimited} />
                    <UsageProgress label="Monthly Broadcast Campaigns" used={subUsage.broadcastsMonthly.used} limit={subUsage.broadcastsMonthly.limit} isUnlimited={subUsage.broadcastsMonthly.isUnlimited} />
                    <UsageProgress label="Monthly Broadcast Recipients" used={subUsage.broadcastRecipientsMonthly.used} limit={subUsage.broadcastRecipientsMonthly.limit} isUnlimited={subUsage.broadcastRecipientsMonthly.isUnlimited} />
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Messaging Wallet
                    </span>
                    <Wallet className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                    {formatINR(Number(wallet?.balance ?? 0), true)}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Separate from your platform subscription. Used exclusively for WhatsApp Business &amp; SMS provider charges.
                  </p>
                  {Number(wallet?.reservedBalance || 0) > 0 && (
                    <p className="text-[11px] text-amber-600 mt-1">
                      Reserved for in-flight messages: {formatINR(Number(wallet.reservedBalance), true)}
                    </p>
                  )}
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-[#1e2d45]">
                  <Link
                    href="/wallet"
                    className="inline-flex items-center justify-center w-full px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                  >
                    Manage &amp; Recharge Wallet
                  </Link>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Recent Wallet Transactions</h3>
                {(overview?.recentTransactions || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No recent wallet transactions.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                    {overview.recentTransactions.slice(0, 5).map((t: any) => (
                      <div key={t.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-medium text-slate-800 dark:text-slate-200">{t.description || t.type}</div>
                          <div className="text-[11px] text-slate-400">{t.reference}</div>
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {formatINR(Number(t.amount), true)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Outstanding Invoices</h3>
                {(overview?.outstandingInvoices || []).length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>All invoices are paid and up to date.</span>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                    {overview.outstandingInvoices.map((inv: any) => (
                      <div key={inv.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{inv.invoiceNumber}</div>
                          <div className="text-[11px] text-slate-400">{inv.description}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-amber-600">{formatINR(Number(inv.totalAmount), true)}</div>
                          <div className="text-[10px] uppercase font-semibold text-slate-400">{inv.paymentStatus}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* B. MY PLAN & ADD-ONS */}
        {activeTab === "plan" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Billing Cycle:</span>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#1e2d45] p-0.5 bg-slate-50 dark:bg-[#0b1120]">
                  {(["MONTHLY", "ANNUAL"] as const).map((interval) => (
                    <button
                      key={interval}
                      type="button"
                      onClick={() => setBillingInterval(interval)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                        billingInterval === interval
                          ? "bg-blue-600 text-white"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                      }`}
                    >
                      {interval === "MONTHLY" ? "Monthly" : "Annual (Save ~17%)"}
                    </button>
                  ))}
                </div>
              </div>
              {sub && !sub.cancelAtPeriodEnd && sub.status !== "CANCELLED" && (
                <Button variant="outline" size="sm" onClick={() => setShowCancelModal(true)}>
                  Cancel Subscription
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {plans.map((p) => {
                const isCurrent = sub?.plan?.key === p.key;
                const price =
                  billingInterval === "ANNUAL"
                    ? p.currentVersion?.annualPrice ?? 0
                    : p.currentVersion?.monthlyPrice ?? 0;

                return (
                  <div
                    key={p.id}
                    className={`bg-white dark:bg-[#161d2e] rounded-xl border p-5 flex flex-col justify-between ${
                      p.isFeatured
                        ? "border-blue-500 ring-1 ring-blue-500/20"
                        : "border-slate-200 dark:border-[#1e2d45]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">{p.name}</h3>
                        {p.isFeatured && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                            MOST POPULAR
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 min-h-[36px]">
                        {sanitizeCustomerPlanDescription(p.key, p.description)}
                      </p>
                      <div className="mt-4">
                        <span className="text-2xl font-bold text-slate-900 dark:text-white">
                          {p.isEnterprise ? "Custom" : formatINR(price, false)}
                        </span>
                        {!p.isEnterprise && (
                          <span className="text-xs text-slate-500">
                            /{billingInterval === "ANNUAL" ? "year" : "month"}
                          </span>
                        )}
                      </div>
                      <div className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-[#1e2d45] pt-3">
                        {(() => {
                          const priorityOrder = [
                            "broadcasts.monthly",
                            "broadcast_recipients.monthly",
                            "seats.max",
                            "contacts.max",
                            "channels.whatsapp.max",
                            "channels.telegram.bot.max",
                            "channels.telegram.personal.max",
                            "widgets.max",
                          ];
                          const rawLimits = p.currentVersion?.limits || [];
                          const hasSplitTelegram = rawLimits.some(
                            (l) =>
                              l.limitKey === "channels.telegram.bot.max" ||
                              l.limitKey === "channels.telegram.personal.max"
                          );
                          const visibleLimits = rawLimits
                            .filter((l) => {
                              if (!isCustomerVisibleEntitlementKey(l.limitKey)) return false;
                              if (hasSplitTelegram && l.limitKey === "channels.telegram.max") return false;
                              return true;
                            })
                            .sort((a, b) => {
                              const idxA = priorityOrder.indexOf(a.limitKey);
                              const idxB = priorityOrder.indexOf(b.limitKey);
                              const rankA = idxA === -1 ? 999 : idxA;
                              const rankB = idxB === -1 ? 999 : idxB;
                              return rankA - rankB;
                            })
                            .slice(0, 8);

                          return visibleLimits.map((l) => (
                            <div key={l.limitKey} className="flex items-center justify-between gap-2">
                              <span className="text-slate-500 dark:text-slate-400">
                                {getEntitlementLabel(l.limitKey)}
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-white tabular-nums text-right">
                                {formatEntitlementValue(l.limitKey, l)}
                              </span>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>
                    <div className="mt-5">
                      {p.isEnterprise ? (
                        <Link
                          href="/support"
                          className="inline-flex items-center justify-center w-full px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Contact Sales
                        </Link>
                      ) : (
                        <Button
                          className="w-full"
                          size="sm"
                          variant={isCurrent ? "outline" : "primary"}
                          disabled={isCurrent || loadingPlanKey === p.key}
                          onClick={() => handleSelectPlan(p)}
                        >
                          {isCurrent
                            ? "Current Plan"
                            : loadingPlanKey === p.key
                              ? "Processing..."
                              : sub
                                ? "Switch to Plan"
                                : "Subscribe"}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {plans.length > 0 && (
              <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Compare Plan Allowances &amp; Features</h3>
                <PlanComparison
                  plans={plans}
                  currentPlanKey={sub?.plan?.key}
                  billingInterval={billingInterval}
                  onSelectPlan={handleSelectPlan}
                  loadingPlanKey={loadingPlanKey}
                />
              </div>
            )}

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Available Add-ons</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {addOns.map((ao) => (
                  <div
                    key={ao.id}
                    className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">{ao.name}</div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{ao.description}</p>
                      <div className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                        {formatINR(Number(ao.price), false)}{" "}
                        <span className="text-[11px] font-normal text-slate-500">
                          / {ao.billingInterval.toLowerCase()}
                        </span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-4 w-full gap-1.5"
                      onClick={() => setSelectedAddOn(ao)}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Purchase Add-on
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* C. USAGE & METERING */}
        {activeTab === "usage" && usageData && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end gap-3 bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">From</label>
                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">To</label>
                <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </div>
              <Button size="sm" onClick={handleFilterUsage} className="gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Apply Range
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  1. Platform Subscription Allowance Usage
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <UsageProgress label="Team Members" used={subUsage.seats.used} limit={subUsage.seats.limit} isUnlimited={subUsage.seats.isUnlimited} />
                  <UsageProgress label="Contacts" used={subUsage.contacts.used} limit={subUsage.contacts.limit} isUnlimited={subUsage.contacts.isUnlimited} />
                  <UsageProgress label="Facebook Pages" used={subUsage.facebookAccounts.used} limit={subUsage.facebookAccounts.limit} isUnlimited={subUsage.facebookAccounts.isUnlimited} />
                  <UsageProgress label="Instagram Accounts" used={subUsage.instagramAccounts.used} limit={subUsage.instagramAccounts.limit} isUnlimited={subUsage.instagramAccounts.isUnlimited} />
                  <UsageProgress label="WhatsApp Numbers" used={subUsage.whatsappAccounts.used} limit={subUsage.whatsappAccounts.limit} isUnlimited={subUsage.whatsappAccounts.isUnlimited} />
                  <UsageProgress label="Telegram Bots" used={subUsage.telegramBots.used} limit={subUsage.telegramBots.limit} isUnlimited={subUsage.telegramBots.isUnlimited} />
                  {subUsage.telegramPersonal && (
                    <UsageProgress label="Telegram Personal Accounts" used={subUsage.telegramPersonal.used} limit={subUsage.telegramPersonal.limit} isUnlimited={subUsage.telegramPersonal.isUnlimited} />
                  )}
                  <UsageProgress label="Website Widgets" used={subUsage.websiteWidgets.used} limit={subUsage.websiteWidgets.limit} isUnlimited={subUsage.websiteWidgets.isUnlimited} />
                  <UsageProgress label="Monthly Broadcast Campaigns" used={subUsage.broadcastsMonthly.used} limit={subUsage.broadcastsMonthly.limit} isUnlimited={subUsage.broadcastsMonthly.isUnlimited} />
                  <UsageProgress label="Monthly Broadcast Recipients" used={subUsage.broadcastRecipientsMonthly.used} limit={subUsage.broadcastRecipientsMonthly.limit} isUnlimited={subUsage.broadcastRecipientsMonthly.isUnlimited} />
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    2. Separately Billed Communication Usage
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#1e2d45]">
                      <span className="text-slate-500">WhatsApp Messages</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatNumber(commUsage?.whatsapp?.count || 0)} ({formatINR(commUsage?.whatsapp?.totalCharge || 0, true)})
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">SMS Messages</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatNumber(commUsage?.sms?.count || 0)} ({formatINR(commUsage?.sms?.totalCharge || 0, true)})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-blue-600" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">3. Active Add-ons</h3>
                  </div>
                  {(aiUsage?.activeAddOns || []).length > 0 ? (
                    <div className="pt-1 space-y-1.5 text-xs">
                      {aiUsage.activeAddOns.map((a: any) => (
                        <div key={a.id} className="flex justify-between text-slate-800 dark:text-slate-200">
                          <span>{a.name}</span>
                          <span className="font-semibold">x{a.quantity}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No active add-ons on this workspace. You can purchase capacity add-ons from the Plans &amp; Add-ons tab.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* D. INVOICES */}
        {activeTab === "invoices" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Invoice #</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Date</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Description</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Amount</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Tax</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Total</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Status</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{inv.invoiceNumber}</td>
                      <td className="py-3 px-4 text-slate-500">{inv.invoiceDate}</td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{inv.description}</td>
                      <td className="py-3 px-4">{formatINR(inv.amount, true)}</td>
                      <td className="py-3 px-4">{formatINR(inv.gst, true)}</td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{formatINR(inv.totalAmount, true)}</td>
                      <td className="py-3 px-4 uppercase font-semibold">{inv.paymentStatus}</td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => billingApi.downloadInvoicePdf(inv.id, inv.invoiceNumber)}
                          className="gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {invoices.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        No invoices found yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* E. PAYMENT METHODS & BILLING ADDRESS */}
        {activeTab === "payment-methods" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Saved Payment Methods</h3>
              </div>
              <p className="text-xs text-slate-500">
                Payment credentials are tokenized securely by our payment gateway. Raw card numbers or CVV are never stored on Noxira servers.
              </p>
              {paymentMethods.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
                  No saved payment methods yet. Methods used during checkout can be saved here.
                </div>
              ) : (
                <div className="space-y-2">
                  {paymentMethods.map((pm) => (
                    <div key={pm.id} className="p-3 rounded-lg border border-slate-200 dark:border-[#1e2d45] flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {pm.brand || pm.methodType} {pm.last4 ? `•••• ${pm.last4}` : ""}
                        </span>
                        {pm.isDefault && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold">
                            Default
                          </span>
                        )}
                      </div>
                      <span className="text-slate-400 uppercase">{pm.gatewayProvider}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handleSaveBillingAddress}
              className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Billing Address &amp; GSTIN</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  placeholder="Legal Business Name"
                  value={addrForm.legalName}
                  onChange={(e) => setAddrForm({ ...addrForm, legalName: e.target.value })}
                  required
                />
                <Input
                  placeholder="GSTIN (Optional)"
                  value={addrForm.gstin}
                  onChange={(e) => setAddrForm({ ...addrForm, gstin: e.target.value })}
                />
              </div>
              <Input
                placeholder="Address Line 1"
                value={addrForm.addressLine1}
                onChange={(e) => setAddrForm({ ...addrForm, addressLine1: e.target.value })}
                required
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  placeholder="City"
                  value={addrForm.city}
                  onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                  required
                />
                <Input
                  placeholder="State"
                  value={addrForm.state}
                  onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                  required
                />
                <Input
                  placeholder="Postal Code"
                  value={addrForm.postalCode}
                  onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
                  required
                />
              </div>
              <div className="pt-2 flex justify-end">
                <Button type="submit" size="sm">
                  Save Billing Details
                </Button>
              </div>
            </form>
          </div>
        )}
        </>
        )}
      </div>

      <Modal isOpen={showCompareModal} onClose={() => setShowCompareModal(false)} title="Compare Noxira Plans">
        <PlanComparison
          plans={plans}
          currentPlanKey={sub?.plan?.key}
          billingInterval={billingInterval}
          onSelectPlan={handleSelectPlan}
          loadingPlanKey={loadingPlanKey}
        />
      </Modal>

      <Modal
        isOpen={Boolean(downgradeWarning)}
        onClose={() => setDowngradeWarning(null)}
        title="Confirm Plan Downgrade"
      >
        {downgradeWarning && (
          <div className="space-y-4 text-xs">
            <div className="flex items-start gap-2.5 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{downgradeWarning.message}</p>
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700 dark:text-slate-200">Resources exceeding new plan limits:</div>
              {downgradeWarning.exceedingResources.map((r) => (
                <div key={r.limitKey} className="flex justify-between py-1 border-b border-slate-100 dark:border-[#1e2d45]">
                  <span>{getEntitlementLabel(r.limitKey)}</span>
                  <span className="font-semibold">
                    Using {r.currentUsage} (New limit: {r.newLimit})
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDowngradeWarning(null)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleConfirmDowngrade}>
                Confirm Scheduled Downgrade
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={showCancelModal} onClose={() => setShowCancelModal(false)} title="Cancel Subscription">
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            Your subscription will remain active until the end of the current billing period. Your historical messages, contacts, and invoices will be preserved.
          </p>
          <Input
            placeholder="Reason for cancellation (optional)"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowCancelModal(false)}>
              Keep Subscription
            </Button>
            <Button size="sm" onClick={handleConfirmCancel} className="bg-red-600 hover:bg-red-700 text-white">
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </Modal>

      <AddOnPurchaseDialog
        isOpen={Boolean(selectedAddOn)}
        onClose={() => setSelectedAddOn(null)}
        addOn={selectedAddOn}
        onConfirm={handlePurchaseAddOn}
      />
    </ClientLayout>
  );
}
