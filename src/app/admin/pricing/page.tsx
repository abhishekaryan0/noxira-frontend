"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useToast } from "@/components/ui/ToastContext";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { CardGridSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { billingApi } from "@/lib/billing-api";
import { Plus, Edit2, RefreshCw } from "lucide-react";

export default function AdminPricingPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("usage-pricing");
  const [usageRules, setUsageRules] = useState<any[]>([]);
  const [taxConfigs, setTaxConfigs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    channel: "whatsapp",
    provider: "meta_cloud",
    countryCode: "IN",
    category: "marketing",
    route: "default",
    providerCost: "0.72",
    customerPrice: "0.85",
    taxRate: "18",
  });

  const [editingRule, setEditingRule] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    providerCost: "",
    customerPrice: "",
    taxRate: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [uRes, tRes] = await Promise.all([
        billingApi.adminListUsagePricing(),
        billingApi.adminListTaxConfigs(),
      ]);
      if (!uRes.success) {
        setLoadError(uRes.error || "Failed to load usage pricing rules");
      } else if (Array.isArray(uRes.data)) {
        setUsageRules(uRes.data);
      }
      if (tRes.success && Array.isArray(tRes.data)) setTaxConfigs(tRes.data);
    } catch (err) {
      setLoadError((err as Error)?.message || "Network error loading usage pricing");
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await billingApi.adminCreateUsagePricing({
      ...createForm,
      providerCost: Number(createForm.providerCost),
      customerPrice: Number(createForm.customerPrice),
      taxRate: Number(createForm.taxRate),
    });
    if (res.success) {
      toast({ title: "Rule Created", message: "Usage pricing rule added.", type: "success" });
      setShowCreate(false);
      await loadData();
    } else {
      toast({ title: "Error", message: res.error || "Failed to create rule", type: "error" });
    }
  };

  const openEdit = (r: any) => {
    setEditingRule(r);
    setEditForm({
      providerCost: String(r.providerCost),
      customerPrice: String(r.customerPrice),
      taxRate: String(r.taxRate),
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRule) return;
    const res = await billingApi.adminUpdateUsagePricing(editingRule.id, {
      providerCost: Number(editForm.providerCost),
      customerPrice: Number(editForm.customerPrice),
      taxRate: Number(editForm.taxRate),
    });
    if (res.success) {
      toast({ title: "Tariff Updated", message: "Customer charge and margin updated.", type: "success" });
      setEditingRule(null);
      await loadData();
    } else {
      toast({ title: "Error", message: res.error || "Failed to update tariff", type: "error" });
    }
  };

  const handleToggleActive = async (r: any) => {
    const res = await billingApi.adminUpdateUsagePricing(r.id, { isActive: !r.isActive });
    if (res.success) {
      await loadData();
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Communication Usage Pricing &amp; Tax Engine
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Configure per-message WhatsApp Business &amp; SMS provider costs, Noxira markups, customer tariffs, and tax rates.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadData} disabled={loading} className="gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            {!hasLoaded && loading ? (
          <CardGridSkeleton count={4} />
        ) : loadError && usageRules.length === 0 ? (
          <ErrorRetryState message={loadError} onRetry={loadData} />
        ) : activeTab === "usage-pricing" && (
              <Button size="sm" onClick={() => setShowCreate(true)} className="gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                Add Pricing Rule
              </Button>
            )}
          </div>
        </div>

        <Tabs
          tabs={[
            { id: "usage-pricing", label: "WhatsApp & SMS Tariffs" },
            { id: "tax-configs", label: "Tax Configurations" },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        {!hasLoaded && loading ? (
          <CardGridSkeleton count={4} />
        ) : loadError && usageRules.length === 0 ? (
          <ErrorRetryState message={loadError} onRetry={loadData} />
        ) : activeTab === "usage-pricing" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {usageRules.map((r) => {
              const prov = Number(r.providerCost);
              const cust = Number(r.customerPrice);
              const markup = Number(r.markupAmount);
              const marginPct = cust > 0 ? ((markup / cust) * 100).toFixed(1) : "0.0";

              return (
                <div
                  key={r.id}
                  className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                          r.channel === "whatsapp"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                            : "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                        }`}
                      >
                        {r.channel} · {r.countryCode}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-600">
                        {marginPct}% Margin
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-2 capitalize">
                      {r.category} ({r.provider})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Route: {r.route} · Tax: {Number(r.taxRate)}%
                    </p>

                    <div className="grid grid-cols-3 gap-2 mt-4 p-3 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-100 dark:border-[#1e2d45] text-center text-xs">
                      <div>
                        <div className="text-[10px] text-slate-400">Provider</div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {formatINR(prov, true)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">Customer</div>
                        <div className="font-bold text-slate-900 dark:text-white">
                          {formatINR(cust, true)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">Markup</div>
                        <div className="font-bold text-emerald-600">+{formatINR(markup, true)}</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={() => openEdit(r)}>
                      <Edit2 className="w-3.5 h-3.5" />
                      Edit Tariff
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleToggleActive(r)}>
                      {r.isActive ? "Active" : "Paused"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "tax-configs" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Name</th>
                  <th className="py-3 px-4 font-semibold">Country</th>
                  <th className="py-3 px-4 font-semibold">Tax Type</th>
                  <th className="py-3 px-4 font-semibold">Rate</th>
                  <th className="py-3 px-4 font-semibold">Applies To</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                {taxConfigs.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{t.name}</td>
                    <td className="py-3 px-4">{t.countryCode}</td>
                    <td className="py-3 px-4">{t.taxType}</td>
                    <td className="py-3 px-4 font-semibold">{Number(t.rate)}%</td>
                    <td className="py-3 px-4">{t.appliesTo}</td>
                    <td className="py-3 px-4">{t.isActive ? "Active" : "Inactive"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Rule Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Add Communication Usage Pricing">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <select
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-2"
              value={createForm.channel}
              onChange={(e) => setCreateForm({ ...createForm, channel: e.target.value })}
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
            </select>
            <Input
              placeholder="Provider (e.g. meta_cloud)"
              value={createForm.provider}
              onChange={(e) => setCreateForm({ ...createForm, provider: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              placeholder="Country (IN)"
              value={createForm.countryCode}
              onChange={(e) => setCreateForm({ ...createForm, countryCode: e.target.value })}
              required
            />
            <Input
              placeholder="Category (marketing)"
              value={createForm.category}
              onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
              required
            />
            <Input
              placeholder="Route (default)"
              value={createForm.route}
              onChange={(e) => setCreateForm({ ...createForm, route: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              type="number"
              step="0.01"
              placeholder="Provider Cost"
              value={createForm.providerCost}
              onChange={(e) => setCreateForm({ ...createForm, providerCost: e.target.value })}
              required
            />
            <Input
              type="number"
              step="0.01"
              placeholder="Customer Price"
              value={createForm.customerPrice}
              onChange={(e) => setCreateForm({ ...createForm, customerPrice: e.target.value })}
              required
            />
            <Input
              type="number"
              step="0.01"
              placeholder="Tax %"
              value={createForm.taxRate}
              onChange={(e) => setCreateForm({ ...createForm, taxRate: e.target.value })}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Create Rule
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Rule Modal */}
      <Modal
        isOpen={Boolean(editingRule)}
        onClose={() => setEditingRule(null)}
        title={`Edit Tariff: ${editingRule?.channel?.toUpperCase()} · ${editingRule?.category}`}
      >
        <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Provider Cost (₹)</label>
            <Input
              type="number"
              step="0.01"
              value={editForm.providerCost}
              onChange={(e) => setEditForm({ ...editForm, providerCost: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Customer Selling Price (₹)</label>
            <Input
              type="number"
              step="0.01"
              value={editForm.customerPrice}
              onChange={(e) => setEditForm({ ...editForm, customerPrice: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Tax Rate (%)</label>
            <Input
              type="number"
              step="0.01"
              value={editForm.taxRate}
              onChange={(e) => setEditForm({ ...editForm, taxRate: e.target.value })}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditingRule(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save Tariff
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
