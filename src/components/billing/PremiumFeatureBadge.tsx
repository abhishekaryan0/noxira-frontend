"use client";

import React from "react";
import { Lock } from "lucide-react";

export function PremiumFeatureBadge({ requiredPlan }: { requiredPlan?: string | null }) {
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50">
      <Lock className="w-2.5 h-2.5" />
      {requiredPlan ? requiredPlan : "Upgrade"}
    </span>
  );
}
