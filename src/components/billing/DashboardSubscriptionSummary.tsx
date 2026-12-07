"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { useEntitlements, useUsageLimit, useWorkspacePlan } from "@/lib/entitlement-context";
import { SubscriptionStatusBadge } from "./SubscriptionStatusBadge";
import { UsageProgress } from "./UsageProgress";
import { formatDate } from "@/lib/utils";

export function DashboardSubscriptionSummary() {
  const { entitlements } = useEntitlements();
  const { planName, status, billingInterval, currentPeriodEnd, trialEnd, cancelAtPeriodEnd } = useWorkspacePlan();

  const seats = useUsageLimit("seats.max");
  const wa = useUsageLimit("channels.whatsapp.max");
  const ig = useUsageLimit("channels.instagram.max");
  const fb = useUsageLimit("channels.facebook.max");
  const autoExec = useUsageLimit("automation.executions.monthly");
  const aiCredits = useUsageLimit("ai.credits.monthly");
  const aiEnabled = Boolean(entitlements?.features?.["ai.assistant"]?.enabled);

  if (!entitlements) return null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {planName ? `${planName} Plan` : "No Active Plan"}
              </h3>
              <SubscriptionStatusBadge status={status} />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {billingInterval ? `${billingInterval} billing` : "Subscription"}
              {currentPeriodEnd && (
                <>
                  {" · "}
                  {status === "TRIAL" && trialEnd
                    ? `Trial ends ${formatDate(trialEnd)}`
                    : cancelAtPeriodEnd
                      ? `Expires ${formatDate(currentPeriodEnd)}`
                      : `Renews ${formatDate(currentPeriodEnd)}`}
                </>
              )}
            </p>
          </div>
        </div>

        <Link
          href="/subscription"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
        >
          View Usage &amp; Plan
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
        <UsageProgress label="Team Members" used={seats.used} limit={seats.limit} isUnlimited={seats.isUnlimited} />
        <UsageProgress label="WhatsApp Numbers" used={wa.used} limit={wa.limit} isUnlimited={wa.isUnlimited} />
        <UsageProgress label="Instagram Accounts" used={ig.used} limit={ig.limit} isUnlimited={ig.isUnlimited} />
        <UsageProgress label="Facebook Pages" used={fb.used} limit={fb.limit} isUnlimited={fb.isUnlimited} />
        <UsageProgress
          label="Automation Executions (mo)"
          used={autoExec.used}
          limit={autoExec.limit}
          isUnlimited={autoExec.isUnlimited}
        />
        {aiEnabled && (
          <UsageProgress
            label="AI Credits (mo)"
            used={aiCredits.used}
            limit={aiCredits.limit}
            isUnlimited={aiCredits.isUnlimited}
          />
        )}
      </div>
    </div>
  );
}
