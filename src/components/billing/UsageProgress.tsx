"use client";

import React from "react";
import { Infinity as InfinityIcon } from "lucide-react";
import { formatNumber } from "@/lib/utils";

interface UsageProgressProps {
  label: string;
  used: number;
  limit: number | null;
  isUnlimited?: boolean;
  unit?: string;
}

export function UsageProgress({ label, used, limit, isUnlimited = false, unit = "" }: UsageProgressProps) {
  const safeLimit = limit ?? 0;
  const pct = isUnlimited || safeLimit <= 0 ? 0 : Math.min(100, Math.round((used / safeLimit) * 100));
  const barColor =
    pct >= 95 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-blue-600 dark:bg-blue-500";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700 dark:text-slate-300">{label}</span>
        <span className="font-semibold text-slate-900 dark:text-white tabular-nums flex items-center gap-1">
          {formatNumber(used)}
          <span className="text-slate-400 font-normal">/</span>
          {isUnlimited ? (
            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
              <InfinityIcon className="w-3.5 h-3.5" />
            </span>
          ) : (
            <span>
              {formatNumber(safeLimit)}
              {unit ? ` ${unit}` : ""}
            </span>
          )}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        {isUnlimited ? (
          <div className="h-full w-full bg-emerald-500/20 rounded-full" />
        ) : (
          <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
        )}
      </div>
    </div>
  );
}
