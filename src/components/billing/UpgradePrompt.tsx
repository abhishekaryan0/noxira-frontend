"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { hasPermission } from "@/lib/rbac";

interface UpgradePromptProps {
  heading: string;
  description: string;
  ctaLabel?: string;
  href?: string;
}

export function UpgradePrompt({
  heading,
  description,
  ctaLabel = "Upgrade Plan",
  href = "/subscription",
}: UpgradePromptProps) {
  const { user } = useAuth();
  if (!hasPermission(user, "billing.view")) {
    return null;
  }

  return (
    <div className="rounded-xl border border-blue-200 dark:border-blue-800/50 bg-blue-50/50 dark:bg-blue-950/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{heading}</h4>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{description}</p>
        </div>
      </div>
      <Link
        href={href}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors shrink-0"
      >
        {ctaLabel}
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
