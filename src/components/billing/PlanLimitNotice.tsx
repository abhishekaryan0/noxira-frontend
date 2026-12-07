"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { hasPermission } from "@/lib/rbac";

interface PlanLimitNoticeProps {
  title?: string;
  message: string;
  limitKey?: string;
  currentUsage?: number;
  limit?: number | null;
  onUpgradeClick?: () => void;
}

export function PlanLimitNotice({
  title = "Plan Limit Reached",
  message,
  currentUsage,
  limit,
  onUpgradeClick,
}: PlanLimitNoticeProps) {
  const { user } = useAuth();
  const canManageBilling = hasPermission(user, "billing.manage");

  return (
    <div className="rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50/70 dark:bg-amber-950/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 shrink-0">
          <AlertTriangle className="w-4 h-4" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h4>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{message}</p>
          {typeof currentUsage === "number" && typeof limit === "number" && (
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 mt-1">
              Usage: {currentUsage} / {limit}
            </p>
          )}
        </div>
      </div>

      {canManageBilling && (
        <div className="flex items-center gap-2 shrink-0">
          {onUpgradeClick ? (
            <button
              type="button"
              onClick={onUpgradeClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              Upgrade Plan
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Link
              href="/subscription"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              View Plans &amp; Add-ons
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
