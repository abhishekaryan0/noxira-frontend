"use client";

import React from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { hasPermission } from "@/lib/rbac";

interface FeatureLockedStateProps {
  title: string;
  description: string;
  featureKey?: string;
}

export function FeatureLockedState({ title, description }: FeatureLockedStateProps) {
  const { user } = useAuth();
  const canManageBilling = hasPermission(user, "billing.manage");

  return (
    <div className="bg-white dark:bg-[#161d2e] border border-slate-200 dark:border-[#1e2d45] rounded-xl p-8 text-center max-w-lg mx-auto my-6">
      <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto mb-3">
        <Lock className="w-5 h-5" />
      </div>
      <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">{description}</p>
      {canManageBilling ? (
        <div className="mt-5 flex items-center justify-center gap-2">
          <Link
            href="/subscription"
            className="inline-flex items-center px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            Upgrade Plan or Add Feature
          </Link>
        </div>
      ) : (
        <p className="text-[11px] text-slate-400 mt-4">
          Contact your workspace administrator to enable this feature.
        </p>
      )}
    </div>
  );
}
