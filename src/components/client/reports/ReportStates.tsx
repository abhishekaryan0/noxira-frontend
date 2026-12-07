"use client";

import React from "react";
import { AlertCircle, BarChart2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function ReportKpiSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 8 }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-5 animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="mt-4 h-7 w-20 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="mt-2.5 h-3 w-32 rounded bg-slate-100 dark:bg-slate-700/60" />
        </div>
      ))}
    </div>
  );
}

export function ReportChartSkeleton({ label }: { label: string }) {
  return (
    <div className="h-72 w-full flex flex-col items-center justify-center gap-3 rounded-lg bg-slate-50/70 dark:bg-slate-900/30 border border-dashed border-slate-200 dark:border-slate-700/60 animate-pulse">
      <div className="flex items-end gap-2 h-16">
        <div className="w-3 h-7 rounded-t bg-slate-200 dark:bg-slate-700" />
        <div className="w-3 h-12 rounded-t bg-slate-200 dark:bg-slate-700" />
        <div className="w-3 h-9 rounded-t bg-slate-200 dark:bg-slate-700" />
        <div className="w-3 h-14 rounded-t bg-slate-200 dark:bg-slate-700" />
        <div className="w-3 h-10 rounded-t bg-slate-200 dark:bg-slate-700" />
      </div>
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
    </div>
  );
}

export function ReportEmptyState({
  title = "No reporting data for this period",
  description = "Try selecting a wider date range or clearing your active channel filter.",
  actionLabel,
  onAction,
}: {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="h-72 w-full flex flex-col items-center justify-center text-center px-4 rounded-lg bg-slate-50/60 dark:bg-slate-900/20 border border-dashed border-slate-200 dark:border-slate-700/60">
      <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 mb-2.5">
        <BarChart2 className="w-5 h-5" />
      </div>
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">{description}</p>
      {actionLabel && onAction && (
        <Button variant="outline" size="sm" onClick={onAction} className="mt-3 text-xs">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ReportErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="h-72 w-full flex flex-col items-center justify-center text-center px-4 rounded-lg bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-800/50">
      <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/40 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-2.5">
        <AlertCircle className="w-5 h-5" />
      </div>
      <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">Unable to load analytics</p>
      <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 max-w-sm">{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry} className="mt-3 gap-1.5 text-xs">
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Retry</span>
      </Button>
    </div>
  );
}
