"use client";

import React, { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useAppStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastContext";
import { billingApi } from "@/lib/billing-api";
import { getAdminSession } from "@/lib/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { BrandSettingsPanel } from "@/components/admin/BrandSettingsPanel";
import {
  Server,
  Shield,
  Palette,
  RefreshCw,
  Sun,
  Moon,
  Laptop,
  CheckCircle2,
  Radio,
  KeyRound,
  ExternalLink,
} from "lucide-react";

export default function AdminSettingsPage() {
  const { resetAllData } = useAppStore();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"brand" | "platform">("brand");

  const [platformName, setPlatformName] = useState("Noxira");
  const [supportEmail, setSupportEmail] = useState("support@noxira.io");
  const [defaultChannel, setDefaultChannel] = useState("WhatsApp Business Cloud API");
  const [graphApiVersion, setGraphApiVersion] = useState("v21.0");
  const [gstRate, setGstRate] = useState("18");
  const [webhookToken, setWebhookToken] = useState("noxira_social_gateway_prod_sec_9941");
  const [defaultTrialDays, setDefaultTrialDays] = useState("14");
  const [defaultGraceDays, setDefaultGraceDays] = useState("3");
  const [warnInfo, setWarnInfo] = useState("70");
  const [warnWarning, setWarnWarning] = useState("85");
  const [warnCritical, setWarnCritical] = useState("100");
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    billingApi.adminGetSettings().then((res) => {
      if (res.success && res.data) {
        if (res.data.general?.platformName) setPlatformName(res.data.general.platformName);
        if (res.data.general?.supportEmail) setSupportEmail(res.data.general.supportEmail);
        if (res.data.billing?.defaultTrialDays != null) setDefaultTrialDays(String(res.data.billing.defaultTrialDays));
        if (res.data.billing?.defaultGraceDays != null) setDefaultGraceDays(String(res.data.billing.defaultGraceDays));
        if (res.data.warningThresholds?.info != null) setWarnInfo(String(res.data.warningThresholds.info));
        if (res.data.warningThresholds?.warning != null) setWarnWarning(String(res.data.warningThresholds.warning));
        if (res.data.warningThresholds?.critical != null) setWarnCritical(String(res.data.warningThresholds.critical));
      }
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await billingApi.adminUpdateSettings({
        general: {
          platformName,
          supportEmail,
          defaultTimezone: "Asia/Kolkata",
          defaultCurrency: "INR",
        },
        billing: {
          defaultTrialDays: Number(defaultTrialDays) || 14,
          defaultGraceDays: Number(defaultGraceDays) || 3,
          invoicePrefix: "INV",
        },
        warningThresholds: {
          info: Number(warnInfo) || 70,
          warning: Number(warnWarning) || 85,
          critical: Number(warnCritical) || 100,
        },
      });
      if (res.success) {
        toast({
          title: "Settings Saved",
          message: "Platform & billing settings persisted to PostgreSQL.",
          type: "success",
        });
      } else {
        toast({
          title: "Save Failed",
          message: res.error || "Unable to save platform settings.",
          type: "error",
        });
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleResetData = () => {
    if (confirm("Reset all platform state back to factory demo dataset?")) {
      resetAllData();
      toast({
        title: "Demo State Reset",
        message: "All initial mock data restored.",
        type: "info",
      });
    }
  };

  return (
    <AdminLayout>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Brand &amp; Platform Configuration
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Centralized Noxira brand assets, logo background removal, Meta Cloud API parameters, and administrator preferences
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("brand")}
            className={`px-3.5 py-1.5 rounded-lg transition-all ${
              activeTab === "brand"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            Brand &amp; Logos
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("platform")}
            className={`px-3.5 py-1.5 rounded-lg transition-all ${
              activeTab === "platform"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            Platform Infrastructure
          </button>
        </div>
      </div>

      {activeTab === "brand" ? (
        <BrandSettingsPanel />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Appearance & Platform Theme */}
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-[#1e2d45] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                  <Palette className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Appearance &amp; Admin Portal Theme
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Switch between crisp light mode, high-contrast dark mode, or system default
                  </p>
                </div>
              </div>

              <ThemeToggle variant="pill" />
            </div>

            <div className="p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      localStorage.setItem("unmukt_theme", "light");
                      document.documentElement.classList.remove("dark");
                      window.dispatchEvent(new Event("storage"));
                    }
                  }}
                  className="cursor-pointer rounded-xl border-2 border-slate-200 dark:border-slate-800 p-4 hover:border-blue-500 transition-all bg-slate-50/60 dark:bg-slate-800/40 group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Sun className="w-4 h-4 text-amber-500" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">Clean Light Theme</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-slate-200/70 text-slate-700">
                      Daylight
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Subtle slate borders, clean white cards, optimized for daylight customer operations.
                  </p>
                </div>

                <div
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      localStorage.setItem("unmukt_theme", "dark");
                      document.documentElement.classList.add("dark");
                      window.dispatchEvent(new Event("storage"));
                    }
                  }}
                  className="cursor-pointer rounded-xl border-2 border-slate-200 dark:border-slate-800 p-4 hover:border-blue-500 transition-all bg-slate-900 text-white group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Moon className="w-4 h-4 text-blue-400" />
                      <span className="text-xs font-bold text-white">Midnight Dark Theme</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-blue-500/20 text-blue-300">
                      Low-Light
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Deep obsidian surfaces (`#090d16`), reduced eye fatigue, high-contrast badges for command center monitoring.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Social Cloud Messaging Platform Parameters */}
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-[#1e2d45] flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Social Cloud Gateway Parameters
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Global Meta Cloud API and Social Webhook configurations
                </p>
              </div>
            </div>

            <div className="p-5">
              <form onSubmit={handleSave} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Platform Brand
                    </label>
                    <Input
                      value={platformName}
                      onChange={(e) => setPlatformName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Support Desk Email
                    </label>
                    <Input
                      value={supportEmail}
                      onChange={(e) => setSupportEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Default Primary Channel
                    </label>
                    <Input
                      value={defaultChannel}
                      onChange={(e) => setDefaultChannel(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Meta Graph API Version
                    </label>
                    <Input
                      value={graphApiVersion}
                      onChange={(e) => setGraphApiVersion(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Applicable GST Rate (%)
                    </label>
                    <Input value={gstRate} onChange={(e) => setGstRate(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Default Trial / Grace Days
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <Input type="number" value={defaultTrialDays} onChange={(e) => setDefaultTrialDays(e.target.value)} placeholder="Trial days" />
                      <Input type="number" value={defaultGraceDays} onChange={(e) => setDefaultGraceDays(e.target.value)} placeholder="Grace days" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Info Threshold (%)
                    </label>
                    <Input type="number" value={warnInfo} onChange={(e) => setWarnInfo(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Warning Threshold (%)
                    </label>
                    <Input type="number" value={warnWarning} onChange={(e) => setWarnWarning(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Critical Threshold (%)
                    </label>
                    <Input type="number" value={warnCritical} onChange={(e) => setWarnCritical(e.target.value)} />
                  </div>
                </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Master Webhook Verification Token
                    </label>
                    <Input
                      value={webhookToken}
                      onChange={(e) => setWebhookToken(e.target.value)}
                    />
                  </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                    Update Configuration
                  </Button>
                </div>
              </form>
            </div>
          </div>

          {/* Admin Profile */}
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-[#1e2d45] flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Administrator Security Profile
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Super administrator account credentials &amp; role telemetry
                </p>
              </div>
            </div>

            <div className="p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Name:</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">{getAdminSession()?.name || "Super Administrator"}</div>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Role:</span>
                  <div className="font-bold text-blue-600 dark:text-blue-400 mt-0.5">Super Administrator (Level 1)</div>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Login ID:</span>
                  <div className="font-mono text-slate-800 dark:text-slate-200 mt-0.5">{getAdminSession()?.email || "admin@noxira.io"}</div>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">2FA Telemetry:</span>
                  <div className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Enabled (Hardware Token)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Danger Zone / Reset */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] shadow-sm p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Demo Environment Control
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Noxira stores interactive demo state (conversations, channels, campaigns, contacts, invoices)
              in your browser&apos;s localStorage.
            </p>

            <Button
              variant="outline"
              size="sm"
              onClick={handleResetData}
              className="w-full text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-rose-200 dark:border-rose-900 gap-1.5 mt-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Factory Mock Data</span>
            </Button>
          </div>
        </div>
      </div>
      )}
    </AdminLayout>
  );
}
