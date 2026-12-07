"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { billingApi } from "@/lib/billing-api";
import { formatINR, formatNumber } from "@/lib/utils";
import { StatCard } from "@/components/shared/StatCard";
import { ChartCard } from "@/components/shared/ChartCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatCardSkeletonGrid, ChartSkeleton, CardGridSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import {
  Users,
  TrendingUp,
  Radio,
  MessageSquare,
  DollarSign,
  RefreshCw,
  CreditCard,
  AlertTriangle,
  ArrowRight,
  Globe,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const PLAN_COLORS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#64748b"];

const tooltipStyle = {
  backgroundColor: "#0f172a",
  border: "1px solid #1e293b",
  borderRadius: "8px",
  fontSize: "11px",
  color: "#f8fafc",
};

function resolvePresetDates(preset: string): { from?: string; to?: string } {
  const now = new Date();
  const to = now.toISOString();
  if (preset === "all") return {};
  const d = new Date(now);
  if (preset === "today") d.setHours(0, 0, 0, 0);
  else if (preset === "7d") d.setDate(d.getDate() - 7);
  else if (preset === "30d") d.setDate(d.getDate() - 30);
  else if (preset === "90d") d.setDate(d.getDate() - 90);
  else if (preset === "month") {
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
  }
  return { from: d.toISOString(), to };
}

export default function AdminDashboardPage() {
  const [preset, setPreset] = useState("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const range =
        preset === "custom"
          ? { from: customFrom || undefined, to: customTo || undefined }
          : resolvePresetDates(preset);
      const res = await billingApi.adminGetDashboardMetrics(range.from, range.to);
      if (res.success && res.data) {
        setMetrics(res.data);
      } else if (!res.success) {
        setLoadError(res.error || "Failed to load platform metrics");
      }
    } catch (err) {
      setLoadError((err as Error)?.message || "Network error loading metrics");
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [preset, customFrom, customTo]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  const biz = metrics?.businessOverview || {};
  const act = metrics?.platformActivity || {};
  const fin = metrics?.financialOverview || {};
  const charts = metrics?.charts || {};

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header & Date Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Platform Operations &amp; Executive Overview
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live PostgreSQL aggregations for workspaces, SaaS recurring revenue, channel connections, and financial margin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-[#1e2d45] bg-white dark:bg-[#161d2e] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="month">This month</option>
              <option value="all">All time</option>
              <option value="custom">Custom range</option>
            </select>
            {preset === "custom" && (
              <div className="flex items-center gap-1.5">
                <Input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="w-32" />
                <Input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="w-32" />
              </div>
            )}
            <Button variant="outline" size="sm" onClick={loadMetrics} disabled={loading} className="gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* 1. Business & Revenue KPIs */}
        {!hasLoaded && loading ? (
          <div className="space-y-5">
            <StatCardSkeletonGrid count={4} />
            <CardGridSkeleton count={2} />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <ChartSkeleton />
              <ChartSkeleton />
              <ChartSkeleton />
            </div>
          </div>
        ) : loadError && !metrics ? (
          <ErrorRetryState message={loadError} onRetry={loadMetrics} />
        ) : (
        <>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Monthly Recurring Revenue"
            value={formatINR(biz.mrr || 0, false)}
            subtitle={`ARR: ${formatINR(biz.arr || 0, false)}`}
            icon={<DollarSign className="w-4 h-4 text-emerald-600" />}
          />
          <StatCard
            title="Active / Trial Subscriptions"
            value={`${formatNumber(biz.ACTIVE || 0)} / ${formatNumber(biz.TRIAL || 0)}`}
            subtitle={`Past due: ${biz.PAST_DUE || 0} · Cancelled: ${biz.CANCELLED || 0}`}
            icon={<CreditCard className="w-4 h-4 text-blue-600" />}
          />
          <StatCard
            title="Workspaces (Active / Total)"
            value={`${formatNumber(biz.activeWorkspaces || 0)} / ${formatNumber(biz.totalWorkspaces || 0)}`}
            subtitle={`New in period: ${formatNumber(biz.newWorkspaces || 0)}`}
            icon={<Users className="w-4 h-4 text-indigo-600" />}
          />
          <StatCard
            title="Outstanding Invoices"
            value={formatINR(biz.outstandingAmount || 0, true)}
            subtitle={`${formatNumber(biz.outstandingCount || 0)} unpaid invoices`}
            icon={<AlertTriangle className="w-4 h-4 text-amber-600" />}
          />
        </div>

        {/* 2. Platform Activity & Financial Separation */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-blue-600" />
                Platform Activity &amp; Connected Footprint
              </h3>
              <Link href="/admin/channels" className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
                Channels <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-100 dark:border-[#1e2d45]">
                <div className="text-slate-500">WhatsApp</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{formatNumber(act.whatsappAccounts || 0)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-100 dark:border-[#1e2d45]">
                <div className="text-slate-500">Facebook Pages</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{formatNumber(act.facebookPages || 0)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-100 dark:border-[#1e2d45]">
                <div className="text-slate-500">Instagram</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{formatNumber(act.instagramAccounts || 0)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-100 dark:border-[#1e2d45]">
                <div className="text-slate-500">Telegram Bots</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{formatNumber(act.telegramBots || 0)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-100 dark:border-[#1e2d45]">
                <div className="text-slate-500 flex items-center gap-1"><Globe className="w-3 h-3" /> Widgets</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{formatNumber(act.websiteWidgets || 0)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-100 dark:border-[#1e2d45]">
                <div className="text-slate-500 flex items-center gap-1"><MessageSquare className="w-3 h-3" /> Messages</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{formatNumber(act.totalMessages || 0)}</div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                Financial Overview (Pass-Through &amp; Tax Separated)
              </h3>
              <Link href="/admin/billing" className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
                Billing <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
              <div className="py-2 flex justify-between">
                <span className="text-slate-500">Subscription Collections (Net)</span>
                <span className="font-bold text-slate-900 dark:text-white">{formatINR(fin.subscriptionRevenue || 0, true)}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-slate-500">Add-on Collections (Net)</span>
                <span className="font-bold text-slate-900 dark:text-white">{formatINR(fin.addOnRevenue || 0, true)}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-slate-500">Communication Billings / Provider Costs</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {formatINR(fin.grossCommunicationBillings || 0, true)} / <span className="text-red-500">-{formatINR(fin.providerPassThroughCosts || 0, true)}</span>
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-slate-500">Net Communication Margin</span>
                <span className="font-bold text-emerald-600">{formatINR(fin.netCommunicationMargin || 0, true)}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-slate-500">Taxes Collected (Not Revenue) / Refunds</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {formatINR(fin.totalTaxesCollected || 0, true)} / {formatINR(fin.totalRefunds || 0, true)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Database-Backed Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <ChartCard title="Revenue Trend (Paid Invoices)" description="Subscription, add-on, and wallet collections">
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.monthlyRevenueTrend || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.3} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="subscription" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} name="Subscriptions" />
                  <Area type="monotone" dataKey="wallet" stroke="#10b981" fill="#10b981" fillOpacity={0.2} name="Wallet" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard title="Plan Distribution" description="Active workspaces by subscription plan">
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={charts.planDistribution || []} dataKey="count" nameKey="planName" cx="50%" cy="50%" innerRadius={45} outerRadius={75}>
                    {(charts.planDistribution || []).map((_: any, idx: number) => (
                      <Cell key={idx} fill={PLAN_COLORS[idx % PLAN_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard title="Channel Distribution" description="Connected accounts & live chat widgets">
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.channelDistribution || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.3} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Connected" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
        </>
        )}
      </div>
    </AdminLayout>
  );
}
