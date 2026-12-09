"use client";

import React, { useEffect, useState, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useToast } from "@/components/ui/ToastContext";
import { formatINR, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { TableSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { billingApi, type AddOnDto, type PlanDto } from "@/lib/billing-api";
import { getEntitlementLabel } from "@/lib/entitlement-display";
import { Plus, Edit2, Copy, Archive, CheckCircle2, Layers } from "lucide-react";

const ALL_FEATURE_KEYS = [
  "inbox.enabled",
  "contacts.enabled",
  "broadcasts.enabled",
  "analytics.basic",
  "analytics.advanced",
  "team.assignment",
  "team.custom_roles",
  "channels.facebook",
  "channels.instagram",
  "channels.whatsapp",
  "channels.telegram.bot",
  "channels.telegram.personal",
  "channels.website_widget",
  "audit_logs.advanced",
  "support.priority",
];

const ALL_LIMIT_KEYS = [
  "seats.max",
  "channels.facebook.max",
  "channels.instagram.max",
  "channels.whatsapp.max",
  "channels.telegram.bot.max",
  "channels.telegram.personal.max",
  "widgets.max",
  "contacts.max",
  "broadcasts.monthly",
  "broadcast_recipients.monthly",
];

export default function AdminPlansPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("plans");
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [addOns, setAddOns] = useState<AddOnDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanDto | null>(null);
  const [planForm, setPlanForm] = useState({
    key: "",
    name: "",
    description: "",
    status: "ACTIVE" as "DRAFT" | "ACTIVE" | "ARCHIVED",
    visibility: "PUBLIC" as "PUBLIC" | "PRIVATE",
    isFeatured: false,
    isEnterprise: false,
    displayOrder: 10,
    trialDays: 14,
    gracePeriodDays: 3,
    monthlyPrice: 0,
    annualPrice: 0,
    overagePolicy: "BLOCK" as "BLOCK" | "ALLOW_WITH_OVERAGE" | "NOTIFY_ONLY",
    additionalSeatPrice: "",
    additionalChannelPrice: "",
    features: Object.fromEntries(ALL_FEATURE_KEYS.map((k) => [k, true])) as Record<string, boolean>,
    limits: Object.fromEntries(
      ALL_LIMIT_KEYS.map((k) => [k, { value: 10, isUnlimited: false }]),
    ) as Record<string, { value: number; isUnlimited: boolean }>,
  });

  const [showAddOnModal, setShowAddOnModal] = useState(false);
  const [addOnForm, setAddOnForm] = useState({
    key: "",
    name: "",
    description: "",
    price: 299,
    pricingModel: "PER_UNIT" as "FLAT" | "PER_UNIT",
    billingInterval: "MONTHLY" as "MONTHLY" | "ANNUAL",
    supportsQuantity: true,
    entitlementType: "LIMIT" as "FEATURE" | "LIMIT",
    entitlementKey: "seats.max",
    entitlementValue: 1,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [pRes, aRes] = await Promise.all([billingApi.adminListPlans(), billingApi.adminListAddOns()]);
      if (!pRes.success) {
        setLoadError(pRes.error || "Failed to load plans");
      } else if (Array.isArray(pRes.data)) {
        setPlans(pRes.data);
      }
      if (aRes.success && Array.isArray(aRes.data)) setAddOns(aRes.data);
    } catch (err) {
      setLoadError((err as Error)?.message || "Network error loading plans");
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreatePlan = () => {
    setEditingPlan(null);
    setPlanForm({
      key: "",
      name: "",
      description: "",
      status: "DRAFT",
      visibility: "PUBLIC",
      isFeatured: false,
      isEnterprise: false,
      displayOrder: plans.length + 1,
      trialDays: 14,
      gracePeriodDays: 3,
      monthlyPrice: 1999,
      annualPrice: 19990,
      overagePolicy: "BLOCK",
      additionalSeatPrice: "249",
      additionalChannelPrice: "349",
      features: Object.fromEntries(ALL_FEATURE_KEYS.map((k) => [k, k === "inbox.enabled" || k === "contacts.enabled"])),
      limits: Object.fromEntries(ALL_LIMIT_KEYS.map((k) => [k, { value: 5, isUnlimited: false }])),
    });
    setShowPlanModal(true);
  };

  const openEditPlan = (p: PlanDto) => {
    setEditingPlan(p);
    const v = p.currentVersion;
    const featMap = Object.fromEntries(ALL_FEATURE_KEYS.map((k) => [k, false]));
    for (const f of v?.features || []) featMap[f.featureKey] = f.enabled;

    const limMap = Object.fromEntries(ALL_LIMIT_KEYS.map((k) => [k, { value: 0, isUnlimited: false }]));
    for (const l of v?.limits || []) {
      limMap[l.limitKey] = { value: l.limitValue ?? 0, isUnlimited: l.isUnlimited };
    }
    const legacyTg = (v?.limits || []).find((l) => l.limitKey === "channels.telegram.max");
    if (legacyTg) {
      if (!limMap["channels.telegram.bot.max"]?.value && !limMap["channels.telegram.bot.max"]?.isUnlimited) {
        limMap["channels.telegram.bot.max"] = { value: legacyTg.limitValue ?? 0, isUnlimited: legacyTg.isUnlimited };
      }
      if (!limMap["channels.telegram.personal.max"]?.value && !limMap["channels.telegram.personal.max"]?.isUnlimited) {
        limMap["channels.telegram.personal.max"] = { value: legacyTg.limitValue ?? 0, isUnlimited: legacyTg.isUnlimited };
      }
    }

    setPlanForm({
      key: p.key,
      name: p.name,
      description: p.description || "",
      status: p.status,
      visibility: p.visibility,
      isFeatured: p.isFeatured,
      isEnterprise: p.isEnterprise,
      displayOrder: p.displayOrder,
      trialDays: p.trialDays,
      gracePeriodDays: p.gracePeriodDays ?? 3,
      monthlyPrice: v?.monthlyPrice ?? 0,
      annualPrice: v?.annualPrice ?? 0,
      overagePolicy: v?.overagePolicy || "BLOCK",
      additionalSeatPrice: v?.additionalSeatPrice ? String(v.additionalSeatPrice) : "",
      additionalChannelPrice: v?.additionalChannelPrice ? String(v.additionalChannelPrice) : "",
      features: featMap,
      limits: limMap,
    });
    setShowPlanModal(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const versionData = {
      monthlyPrice: Number(planForm.monthlyPrice),
      annualPrice: Number(planForm.annualPrice),
      overagePolicy: planForm.overagePolicy,
      additionalSeatPrice: planForm.additionalSeatPrice ? Number(planForm.additionalSeatPrice) : null,
      additionalChannelPrice: planForm.additionalChannelPrice ? Number(planForm.additionalChannelPrice) : null,
      features: Object.entries(planForm.features).map(([featureKey, enabled]) => ({ featureKey, enabled })),
      limits: Object.entries(planForm.limits).map(([limitKey, l]) => ({
        limitKey,
        limitValue: l.isUnlimited ? null : Number(l.value),
        isUnlimited: l.isUnlimited,
        resetPeriod: limitKey.endsWith(".monthly") ? "MONTHLY" : null,
      })),
    };

    const res = editingPlan
      ? await billingApi.adminUpdatePlan(editingPlan.id, {
          name: planForm.name,
          description: planForm.description,
          status: planForm.status,
          visibility: planForm.visibility,
          isFeatured: planForm.isFeatured,
          isEnterprise: planForm.isEnterprise,
          displayOrder: Number(planForm.displayOrder),
          trialDays: Number(planForm.trialDays),
          gracePeriodDays: Number(planForm.gracePeriodDays),
          versionData,
        })
      : await billingApi.adminCreatePlan({
          key: planForm.key,
          name: planForm.name,
          description: planForm.description,
          status: planForm.status,
          visibility: planForm.visibility,
          isFeatured: planForm.isFeatured,
          isEnterprise: planForm.isEnterprise,
          displayOrder: Number(planForm.displayOrder),
          trialDays: Number(planForm.trialDays),
          gracePeriodDays: Number(planForm.gracePeriodDays),
          versionData,
        });

    if (res.success) {
      toast({
        title: editingPlan ? "Plan Updated (New Version Created)" : "Plan Created",
        message: editingPlan
          ? "Existing subscribers remain protected on their contracted version."
          : "New plan is ready.",
        type: "success",
      });
      setShowPlanModal(false);
      await loadData();
    } else {
      toast({ title: "Error", message: res.error || "Failed to save plan", type: "error" });
    }
  };

  const handleDuplicate = async (p: PlanDto) => {
    const newKey = `${p.key}_copy_${Date.now().toString().slice(-4)}`;
    const res = await billingApi.adminDuplicatePlan(p.id, newKey, `${p.name} (Copy)`);
    if (res.success) {
      toast({ title: "Plan Duplicated", message: `Created draft "${p.name} (Copy)".`, type: "success" });
      await loadData();
    } else {
      toast({ title: "Error", message: res.error || "Failed to duplicate plan", type: "error" });
    }
  };

  const handleStatusChange = async (p: PlanDto, status: "ACTIVE" | "ARCHIVED") => {
    const res = await billingApi.adminSetPlanStatus(p.id, status);
    if (res.success) {
      toast({ title: "Status Updated", message: `${p.name} is now ${status}.`, type: "success" });
      await loadData();
    }
  };

  const handleCreateAddOn = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await billingApi.adminCreateAddOn({
      ...addOnForm,
      price: Number(addOnForm.price),
      entitlementValue: Number(addOnForm.entitlementValue),
    });
    if (res.success) {
      toast({ title: "Add-on Created", message: `${addOnForm.name} added.`, type: "success" });
      setShowAddOnModal(false);
      await loadData();
    } else {
      toast({ title: "Error", message: res.error || "Failed to create add-on", type: "error" });
    }
  };

  const handleToggleAddOn = async (ao: AddOnDto) => {
    const res = await billingApi.adminUpdateAddOn(ao.id, { isActive: !ao.isActive });
    if (res.success) {
      toast({ title: "Add-on Updated", message: `${ao.name} is now ${!ao.isActive ? "Active" : "Inactive"}.`, type: "success" });
      await loadData();
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Subscription Plans &amp; Add-ons
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Configure plans, immutable plan versions, feature entitlements, resource limits, and add-ons.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeTab === "plans" ? (
              <Button size="sm" onClick={openCreatePlan} className="gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                Create Plan
              </Button>
            ) : (
              <Button size="sm" onClick={() => setShowAddOnModal(true)} className="gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                Create Add-on
              </Button>
            )}
          </div>
        </div>

        <Tabs
          tabs={[
            { id: "plans", label: "Plans & Versioning" },
            { id: "addons", label: "Add-ons Management" },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        {!hasLoaded && loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : loadError && plans.length === 0 ? (
          <ErrorRetryState message={loadError} onRetry={loadData} />
        ) : activeTab === "plans" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Plan</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Key</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Monthly / Annual</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Version</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Subscribers</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Status</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Visibility</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Created</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {plans.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{p.name}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{p.key}</td>
                      <td className="py-3 px-4 font-semibold">
                        {p.isEnterprise
                          ? "Custom"
                          : `${formatINR(p.currentVersion?.monthlyPrice ?? 0, false)} / ${formatINR(p.currentVersion?.annualPrice ?? 0, false)}`}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
                          <Layers className="w-3 h-3" />v{p.currentVersion?.version || 1} ({p.totalVersions || 1})
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold">{p.activeSubscribers ?? 0}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.status === "ACTIVE"
                              ? "bg-emerald-100 text-emerald-700"
                              : p.status === "DRAFT"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500">{p.visibility}</td>
                      <td className="py-3 px-4 text-slate-500">{p.createdAt ? formatDate(p.createdAt) : "-"}</td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <Button variant="outline" size="sm" onClick={() => openEditPlan(p)} title="Edit / New Version">
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => handleDuplicate(p)} title="Duplicate">
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                        {p.status !== "ACTIVE" ? (
                          <Button variant="outline" size="sm" onClick={() => handleStatusChange(p, "ACTIVE")} title="Activate">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => handleStatusChange(p, "ARCHIVED")} title="Archive">
                            <Archive className="w-3.5 h-3.5 text-slate-500" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!loading && plans.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500">
                        No plans configured.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "addons" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Add-on</th>
                    <th className="py-3 px-4 font-semibold">Key</th>
                    <th className="py-3 px-4 font-semibold">Price</th>
                    <th className="py-3 px-4 font-semibold">Entitlement</th>
                    <th className="py-3 px-4 font-semibold">Quantity Support</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {addOns.map((ao) => (
                    <tr key={ao.id}>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{ao.name}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{ao.key}</td>
                      <td className="py-3 px-4 font-semibold">{formatINR(Number(ao.price), false)}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {ao.entitlementType}: {ao.entitlementKey} (+{ao.entitlementValue ?? 1})
                      </td>
                      <td className="py-3 px-4">{ao.supportsQuantity ? "Yes" : "Single"}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ao.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                          {ao.isActive ? "ACTIVE" : "INACTIVE"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button variant="outline" size="sm" onClick={() => handleToggleAddOn(ao)}>
                          {ao.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Plan Modal */}
      <Modal
        isOpen={showPlanModal}
        onClose={() => setShowPlanModal(false)}
        title={editingPlan ? `Edit Plan: ${editingPlan.name} (Creates New Version)` : "Create Subscription Plan"}
      >
        <form onSubmit={handleSavePlan} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Plan Name</label>
              <Input value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} required />
            </div>
            <div>
              <label className="block font-semibold mb-1">Unique Plan Key</label>
              <Input
                value={planForm.key}
                disabled={Boolean(editingPlan)}
                onChange={(e) => setPlanForm({ ...planForm, key: e.target.value })}
                required
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Description</label>
            <Input value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold mb-1">Monthly (₹)</label>
              <Input type="number" min={0} value={planForm.monthlyPrice} onChange={(e) => setPlanForm({ ...planForm, monthlyPrice: Number(e.target.value) })} />
            </div>
            <div>
              <label className="block font-semibold mb-1">Annual (₹)</label>
              <Input type="number" min={0} value={planForm.annualPrice} onChange={(e) => setPlanForm({ ...planForm, annualPrice: Number(e.target.value) })} />
            </div>
            <div>
              <label className="block font-semibold mb-1">Trial Days</label>
              <Input type="number" min={0} value={planForm.trialDays} onChange={(e) => setPlanForm({ ...planForm, trialDays: Number(e.target.value) })} />
            </div>
            <div>
              <label className="block font-semibold mb-1">Grace Days</label>
              <Input type="number" min={0} value={planForm.gracePeriodDays} onChange={(e) => setPlanForm({ ...planForm, gracePeriodDays: Number(e.target.value) })} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">Status</label>
              <select
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-2"
                value={planForm.status}
                onChange={(e) => setPlanForm({ ...planForm, status: e.target.value as any })}
              >
                <option value="DRAFT">DRAFT</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Visibility</label>
              <select
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-2"
                value={planForm.visibility}
                onChange={(e) => setPlanForm({ ...planForm, visibility: e.target.value as any })}
              >
                <option value="PUBLIC">PUBLIC</option>
                <option value="PRIVATE">PRIVATE</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Overage Policy</label>
              <select
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-2"
                value={planForm.overagePolicy}
                onChange={(e) => setPlanForm({ ...planForm, overagePolicy: e.target.value as any })}
              >
                <option value="BLOCK">BLOCK</option>
                <option value="NOTIFY_ONLY">NOTIFY_ONLY</option>
                <option value="ALLOW_WITH_OVERAGE">ALLOW_WITH_OVERAGE</option>
              </select>
            </div>
          </div>

          <div>
            <div className="font-bold text-slate-900 dark:text-white mb-2">Feature Access</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_FEATURE_KEYS.map((fk) => (
                <label key={fk} className="flex items-center gap-2 p-1.5 rounded border border-slate-200 dark:border-[#1e2d45]">
                  <input
                    type="checkbox"
                    checked={Boolean(planForm.features[fk])}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, features: { ...planForm.features, [fk]: e.target.checked } })
                    }
                  />
                  <span className="truncate" title={fk}>{getEntitlementLabel(fk)}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="font-bold text-slate-900 dark:text-white mb-2">Resource Limits</div>
            <div className="space-y-2">
              {ALL_LIMIT_KEYS.map((lk) => {
                const entry = planForm.limits[lk] || { value: 0, isUnlimited: false };
                return (
                  <div key={lk} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{getEntitlementLabel(lk)}</span>
                      <span className="ml-1.5 font-mono text-[10px] text-slate-400">({lk})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-[11px]">
                        <input
                          type="checkbox"
                          checked={entry.isUnlimited}
                          onChange={(e) =>
                            setPlanForm({
                              ...planForm,
                              limits: { ...planForm.limits, [lk]: { ...entry, isUnlimited: e.target.checked } },
                            })
                          }
                        />
                        Unlimited
                      </label>
                      <Input
                        type="number"
                        min={0}
                        disabled={entry.isUnlimited}
                        value={entry.value}
                        onChange={(e) =>
                          setPlanForm({
                            ...planForm,
                            limits: { ...planForm.limits, [lk]: { ...entry, value: Number(e.target.value) } },
                          })
                        }
                        className="w-24 text-right"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#1e2d45]">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowPlanModal(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              {editingPlan ? "Save as New Version" : "Create Plan"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Add-on Modal */}
      <Modal isOpen={showAddOnModal} onClose={() => setShowAddOnModal(false)} title="Create Add-on">
        <form onSubmit={handleCreateAddOn} className="space-y-3 text-xs">
          <Input placeholder="Unique Key (e.g. extra_seat)" value={addOnForm.key} onChange={(e) => setAddOnForm({ ...addOnForm, key: e.target.value })} required />
          <Input placeholder="Display Name" value={addOnForm.name} onChange={(e) => setAddOnForm({ ...addOnForm, name: e.target.value })} required />
          <Input placeholder="Description" value={addOnForm.description} onChange={(e) => setAddOnForm({ ...addOnForm, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input type="number" placeholder="Price (₹)" value={addOnForm.price} onChange={(e) => setAddOnForm({ ...addOnForm, price: Number(e.target.value) })} required />
            <Input placeholder="Entitlement Key (e.g. seats.max)" value={addOnForm.entitlementKey} onChange={(e) => setAddOnForm({ ...addOnForm, entitlementKey: e.target.value })} required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAddOnModal(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Create Add-on
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
