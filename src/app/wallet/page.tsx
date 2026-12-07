"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/ToastContext";
import { billingApi } from "@/lib/billing-api";
import { runRazorpayCheckout } from "@/lib/razorpay-checkout";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { CardGridSkeleton, TableSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { Wallet, Plus, RefreshCw, ShieldCheck, Bell, ArrowUpRight, ArrowDownRight } from "lucide-react";

const PRESET_AMOUNTS = [500, 1000, 2500, 5000, 10000];

export default function WalletPage() {
  const { transactions, refreshFromDatabase, activeCustomerId } = useAppStore();
  const { user, isAuthLoading: authLoading } = useAuth();
  const { toast } = useToast();

  const [wallet, setWallet] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const prevCustomerIdRef = useRef<string | undefined>(activeCustomerId);
  const [showRecharge, setShowRecharge] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState("1000");
  const [recharging, setRecharging] = useState(false);

  const [settingsForm, setSettingsForm] = useState({
    minBalanceAlert: "500",
    dailySpendLimit: "",
    monthlySpendLimit: "",
    autoRechargeEnabled: false,
    autoRechargeAmount: "",
    autoRechargeThreshold: "",
  });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (prevCustomerIdRef.current !== activeCustomerId) {
      prevCustomerIdRef.current = activeCustomerId;
      requestIdRef.current += 1;
      setWallet(null);
      setHasLoaded(false);
      setLoading(true);
      setLoadError(null);
    }
  }, [activeCustomerId]);

  const loadWallet = useCallback(async () => {
    if (authLoading || !user) return;
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await billingApi.getWallet();
      if (requestIdRef.current !== requestId) return;
      if (!res.success) {
        setLoadError(res.error || "Failed to load wallet");
      } else if (res.data) {
        setWallet(res.data);
        setSettingsForm({
          minBalanceAlert: String(res.data.minBalanceAlert ?? 500),
          dailySpendLimit: res.data.dailySpendLimit != null ? String(res.data.dailySpendLimit) : "",
          monthlySpendLimit: res.data.monthlySpendLimit != null ? String(res.data.monthlySpendLimit) : "",
          autoRechargeEnabled: Boolean(res.data.autoRechargeEnabled),
          autoRechargeAmount: res.data.autoRechargeAmount != null ? String(res.data.autoRechargeAmount) : "",
          autoRechargeThreshold: res.data.autoRechargeThreshold != null ? String(res.data.autoRechargeThreshold) : "",
        });
      }
    } catch (err) {
      if (requestIdRef.current !== requestId) return;
      setLoadError((err as Error)?.message || "Network error loading wallet");
    } finally {
      if (requestIdRef.current === requestId) {
        setLoading(false);
        setHasLoaded(true);
      }
    }
  }, [authLoading, user, activeCustomerId]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  const handleRecharge = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(rechargeAmount);
    if (!Number.isFinite(amount) || amount < 100) {
      toast({ title: "Invalid Amount", message: "Minimum recharge amount is ₹100.", type: "error" });
      return;
    }
    setRecharging(true);
    try {
      const res = await billingApi.createPaymentOrder({
        purpose: "WALLET_RECHARGE",
        amount,
      });
      if (!res.success || !res.data) {
        toast({ title: "Recharge Error", message: res.error || "Failed to initiate recharge.", type: "error" });
        return;
      }
      const outcome = await runRazorpayCheckout(res.data, {
        description: `Messaging Wallet Recharge (${formatINR(amount, false)})`,
      });
      if (outcome.status === "verified") {
        toast({
          title: "Wallet Recharged",
          message: `${formatINR(amount, false)} credited to your Messaging Wallet.`,
          type: "success",
        });
        setShowRecharge(false);
        await loadWallet();
        void refreshFromDatabase();
      } else if (outcome.status === "dismissed") {
        toast({ title: "Checkout Closed", message: "Wallet recharge was cancelled.", type: "info" });
      } else {
        toast({ title: "Payment Failed", message: outcome.error || "Wallet recharge could not be verified.", type: "error" });
      }
    } finally {
      setRecharging(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await billingApi.updateWalletSettings({
        minBalanceAlert: Number(settingsForm.minBalanceAlert) || 0,
        dailySpendLimit: settingsForm.dailySpendLimit ? Number(settingsForm.dailySpendLimit) : null,
        monthlySpendLimit: settingsForm.monthlySpendLimit ? Number(settingsForm.monthlySpendLimit) : null,
        autoRechargeEnabled: settingsForm.autoRechargeEnabled,
        autoRechargeAmount: settingsForm.autoRechargeAmount ? Number(settingsForm.autoRechargeAmount) : null,
        autoRechargeThreshold: settingsForm.autoRechargeThreshold ? Number(settingsForm.autoRechargeThreshold) : null,
      });
      if (res.success) {
        toast({ title: "Settings Saved", message: "Wallet alert and spend limits updated.", type: "success" });
        await loadWallet();
      } else {
        toast({ title: "Error", message: res.error || "Failed to update settings.", type: "error" });
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const balance = Number(wallet?.balance ?? 0);
  const reserved = Number(wallet?.reservedBalance ?? 0);
  const available = Math.max(0, balance - reserved);

  return (
    <ClientLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Messaging Wallet
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Separate prepaid balance for WhatsApp Business &amp; SMS provider charges. Does not affect your Noxira platform subscription.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadWallet} disabled={loading} className="gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setShowRecharge(true)} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
              <Plus className="w-3.5 h-3.5" />
              Recharge Wallet
            </Button>
          </div>
        </div>

        {/* Balance & Settings Grid */}
        {!hasLoaded && loading ? (
          <div className="space-y-5">
            <CardGridSkeleton count={2} />
            <TableSkeleton rows={5} cols={6} />
          </div>
        ) : loadError && !wallet ? (
          <ErrorRetryState message={loadError} onRetry={loadWallet} />
        ) : (
        <>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Balance Card */}
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Available Balance
                </span>
                <Wallet className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {formatINR(available, true)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 pt-2 border-t border-slate-100 dark:border-[#1e2d45]">
                <div className="flex justify-between">
                  <span>Ledger Balance</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{formatINR(balance, true)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Reserved (In-flight)</span>
                  <span className="font-semibold text-amber-600">{formatINR(reserved, true)}</span>
                </div>
                {wallet?.isPostpaidApproved && (
                  <div className="flex justify-between text-blue-600">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Postpaid Credit Limit
                    </span>
                    <span className="font-semibold">{formatINR(Number(wallet.postpaidCreditLimit || 0), true)}</span>
                  </div>
                )}
              </div>
            </div>

            <Button onClick={() => setShowRecharge(true)} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white" size="sm">
              Add Funds to Wallet
            </Button>
          </div>

          {/* Alerts & Spend Limits */}
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-2 bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Low-Balance Alerts &amp; Spending Limits
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Low-Balance Alert (₹)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={settingsForm.minBalanceAlert}
                  onChange={(e) => setSettingsForm({ ...settingsForm, minBalanceAlert: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Daily Spend Limit (₹)
                </label>
                <Input
                  type="number"
                  min={0}
                  placeholder="No limit"
                  value={settingsForm.dailySpendLimit}
                  onChange={(e) => setSettingsForm({ ...settingsForm, dailySpendLimit: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Monthly Spend Limit (₹)
                </label>
                <Input
                  type="number"
                  min={0}
                  placeholder="No limit"
                  value={settingsForm.monthlySpendLimit}
                  onChange={(e) => setSettingsForm({ ...settingsForm, monthlySpendLimit: e.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#1e2d45]">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={settingsForm.autoRechargeEnabled}
                  onChange={(e) => setSettingsForm({ ...settingsForm, autoRechargeEnabled: e.target.checked })}
                />
                <span>Enable auto-recharge when gateway mandate is active</span>
              </label>
              <Button type="submit" size="sm" disabled={savingSettings}>
                {savingSettings ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </form>
        </div>

        {/* Transaction History */}
        <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45]">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Wallet Transaction Ledger</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                <tr>
                  <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Date</th>
                  <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Type</th>
                  <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Reference</th>
                  <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">Channel / Method</th>
                  <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 text-right">Amount</th>
                  <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 text-right">New Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                {transactions.map((t) => {
                  const isCredit = t.type === "recharge" || t.type === "refund" || t.type === "manual_credit";
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-3 px-4 text-slate-500">{t.date}</td>
                      <td className="py-3 px-4 font-semibold uppercase text-slate-800 dark:text-slate-200">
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
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{t.channel || t.paymentMethod || "-"}</td>
                      <td className={`py-3 px-4 text-right font-bold ${isCredit ? "text-emerald-600" : "text-slate-900 dark:text-white"}`}>
                        {isCredit ? "+" : "-"}
                        {formatINR(t.amount, true)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-900 dark:text-white">
                        {formatINR(t.newBalance, true)}
                      </td>
                    </tr>
                  );
                })}
                {transactions.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No wallet transactions recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        </>
        )}
      </div>

      {/* Recharge Modal */}
      <Modal isOpen={showRecharge} onClose={() => setShowRecharge(false)} title="Recharge Messaging Wallet">
        <form onSubmit={handleRecharge} className="space-y-4 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            Select or enter an amount to add to your WhatsApp &amp; SMS communication wallet. Applicable GST will be calculated on the invoice.
          </p>
          <div className="flex flex-wrap gap-2">
            {PRESET_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setRechargeAmount(String(amt))}
                className={`px-3 py-1.5 rounded-lg border font-semibold transition-colors ${
                  rechargeAmount === String(amt)
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                {formatINR(amt, false)}
              </button>
            ))}
          </div>
          <div>
            <label className="block font-semibold mb-1">Custom Amount (₹, min ₹100)</label>
            <Input
              type="number"
              min={100}
              max={1000000}
              value={rechargeAmount}
              onChange={(e) => setRechargeAmount(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowRecharge(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={recharging} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {recharging ? "Initiating..." : "Proceed to Payment"}
            </Button>
          </div>
        </form>
      </Modal>
    </ClientLayout>
  );
}
