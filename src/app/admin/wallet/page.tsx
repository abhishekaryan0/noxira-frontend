"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useAppStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastContext";
import { billingApi } from "@/lib/billing-api";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { SubscriptionStatusBadge } from "@/components/billing/SubscriptionStatusBadge";
import { TableSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { RefreshCw, ArrowUpRight, ArrowDownRight, SlidersHorizontal, Search } from "lucide-react";

export default function AdminWalletTransactionsPage() {
  const { transactions, refreshFromDatabase } = useAppStore();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState("wallets");
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [adjustModal, setAdjustModal] = useState<any>(null);
  const [adjustForm, setAdjustForm] = useState({
    type: "CREDIT" as "CREDIT" | "DEBIT" | "REFUND",
    amount: "500",
    reason: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const loadWallets = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await billingApi.adminGetCustomers();
      if (!res.success) {
        setLoadError(res.error || "Failed to load workspace wallets");
      } else if (Array.isArray(res.data)) {
        setCustomers(res.data);
      }
    } catch (err) {
      setLoadError((err as Error)?.message || "Network error loading wallets");
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadWallets();
  }, [loadWallets]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModal) return;
    const amount = Number(adjustForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast({ title: "Invalid Amount", message: "Adjustment amount must be positive.", type: "error" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await billingApi.adminWalletAdjustment(adjustModal.customerId, {
        type: adjustForm.type,
        amount,
        reason: adjustForm.reason,
      });
      if (res.success) {
        toast({
          title: "Wallet Adjusted",
          message: `${adjustModal.businessName} new balance: ${formatINR(res.data?.walletBalance ?? 0, true)}.`,
          type: "success",
        });
        setAdjustModal(null);
        setAdjustForm({ type: "CREDIT", amount: "500", reason: "" });
        await loadWallets();
        void refreshFromDatabase();
      } else {
        toast({ title: "Adjustment Failed", message: res.error || "Unable to adjust wallet", type: "error" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCustomers = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return c.businessName?.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q);
  });

  const filteredTxns = transactions.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.customerName?.toLowerCase().includes(q) ||
      t.reference?.toLowerCase().includes(q) ||
      t.type?.toLowerCase().includes(q)
    );
  });

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Communication Wallets &amp; Transactions
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Monitor workspace messaging wallet balances, perform audited credit/debit adjustments, and inspect the global transaction ledger.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadWallets} disabled={loading} className="gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        <Tabs
          tabs={[
            { id: "wallets", label: "Workspace Wallets" },
            { id: "transactions", label: "Transaction Ledger" },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        <div className="flex items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              placeholder="Search workspace, email, or reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>

        {!hasLoaded && loading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : loadError && customers.length === 0 ? (
          <ErrorRetryState message={loadError} onRetry={loadWallets} />
        ) : activeTab === "wallets" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Workspace</th>
                    <th className="py-3 px-4 font-semibold">Plan</th>
                    <th className="py-3 px-4 font-semibold">Subscription</th>
                    <th className="py-3 px-4 font-semibold text-right">Wallet Balance</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {filteredCustomers.map((c) => (
                    <tr key={c.customerId} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{c.businessName}</div>
                        <div className="text-[11px] text-slate-400">{c.email}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold">{c.planName}</td>
                      <td className="py-3 px-4">
                        <SubscriptionStatusBadge status={c.subscriptionStatus} />
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">
                        {formatINR(c.walletBalance, true)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAdjustModal(c)}
                          className="gap-1.5"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          Adjust Balance
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {!loading && filteredCustomers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        No workspaces matched your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "transactions" && (
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Workspace</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Reference</th>
                    <th className="py-3 px-4 font-semibold">Channel / Method</th>
                    <th className="py-3 px-4 font-semibold text-right">Amount</th>
                    <th className="py-3 px-4 font-semibold text-right">New Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                  {filteredTxns.map((t) => {
                    const isCredit = t.type === "recharge" || t.type === "refund" || t.type === "manual_credit";
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                        <td className="py-3 px-4 text-slate-500">{t.date}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{t.customerName}</td>
                        <td className="py-3 px-4 uppercase font-semibold">
                          <span className="inline-flex items-center gap-1">
                            {isCredit ? (
                              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5 text-red-500" />
                            )}
                            {t.type.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{t.reference}</td>
                        <td className="py-3 px-4">{t.channel || t.paymentMethod || "-"}</td>
                        <td className={`py-3 px-4 text-right font-bold ${isCredit ? "text-emerald-600" : "text-slate-900 dark:text-white"}`}>
                          {isCredit ? "+" : "-"}
                          {formatINR(t.amount, true)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold">{formatINR(t.newBalance, true)}</td>
                      </tr>
                    );
                  })}
                  {filteredTxns.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No transactions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Audited Manual Wallet Adjustment Modal */}
      <Modal
        isOpen={Boolean(adjustModal)}
        onClose={() => setAdjustModal(null)}
        title={`Adjust Wallet: ${adjustModal?.businessName}`}
      >
        <form onSubmit={handleAdjust} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Adjustment Type</label>
            <select
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-2"
              value={adjustForm.type}
              onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value as any })}
            >
              <option value="CREDIT">Manual Credit (+)</option>
              <option value="REFUND">Refund (+)</option>
              <option value="DEBIT">Manual Debit (-)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Amount (₹)</label>
            <Input
              type="number"
              min={1}
              step="0.01"
              value={adjustForm.amount}
              onChange={(e) => setAdjustForm({ ...adjustForm, amount: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Audit Reason (Required)</label>
            <Input
              placeholder="e.g. Promotional WhatsApp credits or dispute refund"
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAdjustModal(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? "Applying..." : "Apply Adjustment"}
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
