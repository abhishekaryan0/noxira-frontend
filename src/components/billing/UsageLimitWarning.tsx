"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, AlertTriangle, Info } from "lucide-react";
import { useUsageLimit } from "@/lib/entitlement-context";
import { useAuth } from "@/lib/auth-context";
import { hasPermission } from "@/lib/rbac";
import { formatDate } from "@/lib/utils";

interface UsageLimitWarningProps {
  limitKey: string;
  resourceLabel: string;
}

export function UsageLimitWarning({ limitKey, resourceLabel }: UsageLimitWarningProps) {
  const { user } = useAuth();
  const canManageBilling = hasPermission(user, "billing.manage");
  const { limit, isUnlimited, used, pct, warningLevel, resetAt } = useUsageLimit(limitKey);

  if (isUnlimited || warningLevel === "none" || limit === null) {
    return null;
  }

  const isCritical = warningLevel === "critical";
  const isWarning = warningLevel === "warning";

  const styles = isCritical
    ? "border-red-200 dark:border-red-800/50 bg-red-50/70 dark:bg-red-950/20 text-red-800 dark:text-red-200"
    : isWarning
      ? "border-amber-200 dark:border-amber-800/50 bg-amber-50/70 dark:bg-amber-950/20 text-amber-800 dark:text-amber-200"
      : "border-blue-200 dark:border-blue-800/50 bg-blue-50/70 dark:bg-blue-950/20 text-blue-800 dark:text-blue-200";

  const Icon = isCritical ? AlertCircle : isWarning ? AlertTriangle : Info;

  return (
    <div className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${styles}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">
            {isCritical
              ? `You have reached your ${resourceLabel} limit (${used} / ${limit}).`
              : isWarning
                ? `You are approaching your ${resourceLabel} limit (${pct}% used: ${used} / ${limit}).`
                : `You have used ${pct}% of your ${resourceLabel} allowance (${used} / ${limit}).`}
          </span>
          {resetAt && (
            <span className="ml-1.5 opacity-80">Resets on {formatDate(resetAt)}.</span>
          )}
        </div>
      </div>

      {canManageBilling && (
        <Link
          href="/subscription"
          className="font-semibold underline underline-offset-2 shrink-0 hover:opacity-80"
        >
          Upgrade or Add More →
        </Link>
      )}
    </div>
  );
}
