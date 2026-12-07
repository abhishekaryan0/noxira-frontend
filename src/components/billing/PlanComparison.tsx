"use client";

import React from "react";
import { Check, Minus } from "lucide-react";
import type { PlanDto } from "@/lib/billing-api";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

interface PlanComparisonProps {
  plans: PlanDto[];
  currentPlanKey?: string | null;
  billingInterval: "MONTHLY" | "ANNUAL";
  onSelectPlan?: (plan: PlanDto) => void;
  loadingPlanKey?: string | null;
}

const COMPARISON_LIMITS: Array<{ key: string; label: string }> = [
  { key: "seats.max", label: "Team members" },
  { key: "channels.facebook.max", label: "Facebook Pages" },
  { key: "channels.instagram.max", label: "Instagram accounts" },
  { key: "channels.whatsapp.max", label: "WhatsApp numbers" },
  { key: "channels.telegram.max", label: "Telegram bots" },
  { key: "widgets.max", label: "Website widgets" },
  { key: "contacts.max", label: "Contacts allowance" },
  { key: "broadcasts.monthly", label: "Monthly broadcasts" },
  { key: "automation.executions.monthly", label: "Automation executions / mo" },
  { key: "ai.credits.monthly", label: "AI credits / mo" },
];

const COMPARISON_FEATURES: Array<{ key: string; label: string }> = [
  { key: "inbox.enabled", label: "Unified Inbox" },
  { key: "team.assignment", label: "Team Assignment" },
  { key: "analytics.advanced", label: "Advanced Analytics" },
  { key: "api.access", label: "API Access" },
  { key: "team.custom_roles", label: "Custom Roles" },
  { key: "audit_logs.advanced", label: "Advanced Audit Logs" },
  { key: "support.priority", label: "Priority Support" },
];

export function PlanComparison({
  plans,
  currentPlanKey,
  billingInterval,
  onSelectPlan,
  loadingPlanKey,
}: PlanComparisonProps) {
  return (
    <div className="overflow-x-auto bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45]">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50/70 dark:bg-[#0b1120]/50">
            <th className="py-3.5 px-4 font-semibold text-slate-600 dark:text-slate-300 min-w-[180px]">
              Feature / Allowance
            </th>
            {plans.map((p) => {
              const price =
                billingInterval === "ANNUAL"
                  ? p.currentVersion?.annualPrice ?? 0
                  : p.currentVersion?.monthlyPrice ?? 0;
              const isCurrent = currentPlanKey === p.key;
              return (
                <th key={p.id} className="py-3.5 px-4 min-w-[150px] align-top">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{p.name}</span>
                    {p.isFeatured && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                        Popular
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-slate-700 dark:text-slate-200 font-bold">
                    {p.isEnterprise
                      ? "Custom"
                      : `${formatINR(price, false)} / ${billingInterval === "ANNUAL" ? "yr" : "mo"}`}
                  </div>
                  {onSelectPlan && !p.isEnterprise && (
                    <div className="mt-2.5">
                      <Button
                        size="sm"
                        variant={isCurrent ? "outline" : "primary"}
                        disabled={isCurrent || loadingPlanKey === p.key}
                        onClick={() => onSelectPlan(p)}
                        className="w-full text-[11px]"
                      >
                        {isCurrent ? "Current Plan" : loadingPlanKey === p.key ? "Processing..." : "Select"}
                      </Button>
                    </div>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
          {COMPARISON_LIMITS.map((row) => (
            <tr key={row.key} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
              <td className="py-2.5 px-4 font-medium text-slate-700 dark:text-slate-300">{row.label}</td>
              {plans.map((p) => {
                const lim = p.currentVersion?.limits.find((l) => l.limitKey === row.key);
                return (
                  <td key={p.id} className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white tabular-nums">
                    {lim?.isUnlimited ? "Unlimited" : lim?.limitValue ?? 0}
                  </td>
                );
              })}
            </tr>
          ))}
          {COMPARISON_FEATURES.map((row) => (
            <tr key={row.key} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
              <td className="py-2.5 px-4 font-medium text-slate-700 dark:text-slate-300">{row.label}</td>
              {plans.map((p) => {
                const feat = p.currentVersion?.features.find((f) => f.featureKey === row.key);
                return (
                  <td key={p.id} className="py-2.5 px-4">
                    {feat?.enabled ? (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Minus className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
