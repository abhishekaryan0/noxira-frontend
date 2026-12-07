import React, { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  trend?: "up" | "down" | "neutral";
  subtitle?: string;
  icon?: ReactNode;
  iconBg?: string;
  className?: string;
}

export function StatCard({
  title,
  value,
  change,
  trend = "up",
  subtitle,
  icon,
  iconBg = "bg-slate-100 text-slate-700",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "bg-white dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-5 shadow-card hover:shadow-elevated transition-shadow flex flex-col justify-between",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">{title}</span>
        {icon && (
          <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0", iconBg)}>
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3">
        <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{value}</div>

        {(change || subtitle) && (
          <div className="mt-2 flex items-center gap-2 text-xs flex-wrap">
            {change && (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 font-medium px-1.5 py-0.5 rounded",
                  trend === "up" && "text-emerald-700 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-900/30",
                  trend === "down" && "text-rose-700 bg-rose-50 dark:text-rose-400 dark:bg-rose-900/30",
                  trend === "neutral" && "text-slate-600 bg-slate-100 dark:text-slate-300 dark:bg-slate-800/60"
                )}
              >
                {trend === "up" && <ArrowUpRight className="w-3 h-3" />}
                {trend === "down" && <ArrowDownRight className="w-3 h-3" />}
                {trend === "neutral" && <Minus className="w-3 h-3" />}
                {change}
              </span>
            )}
            {subtitle && <span className="text-slate-500 dark:text-slate-400">{subtitle}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
