"use client";

import React from "react";
import Link from "next/link";
import { Lock, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { hasPermission } from "@/lib/rbac";
import { useWorkspacePlan } from "@/lib/entitlement-context";

interface LockedFeatureCardProps {
  title: string;
  description: string;
  requiredPlan?: string | null;
  benefits?: string[];
  compact?: boolean;
}

export function LockedFeatureCard({
  title,
  description,
  requiredPlan,
  benefits = [],
  compact = false,
}: LockedFeatureCardProps) {
  const { user } = useAuth();
  const { planName } = useWorkspacePlan();
  const canManageBilling = hasPermission(user, "billing.manage");

  return (
    <div
      className={`bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] ${
        compact ? "p-4" : "p-6"
      } flex flex-col justify-between gap-4`}
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
              {requiredPlan && (
                <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                  Available from {requiredPlan} plan
                </p>
              )}
            </div>
          </div>
          {planName && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
              Current: {planName}
            </span>
          )}
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{description}</p>

        {benefits.length > 0 && (
          <ul className="space-y-1 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {benefits.map((b) => (
              <li key={b}>• {b}</li>
            ))}
          </ul>
        )}
      </div>

      {canManageBilling ? (
        <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-[#1e2d45]">
          <Link
            href="/subscription"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            Compare Plans &amp; Upgrade
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 dark:border-[#1e2d45]">
          Contact your workspace administrator to unlock this capability.
        </p>
      )}
    </div>
  );
}
