"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar, Check, ChevronDown } from "lucide-react";
import { cn, formatDateRange } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export type DateFilterOption =
  | "today"
  | "yesterday"
  | "7d"
  | "30d"
  | "90d"
  | "month"
  | "prev_month"
  | "custom";

interface DateRangePickerProps {
  value: DateFilterOption;
  onChange: (val: DateFilterOption) => void;
  dateFrom?: string;
  dateTo?: string;
  onCustomDateChange?: (from: string, to: string) => void;
  className?: string;
}

const PRESET_OPTIONS: { id: DateFilterOption; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" },
  { id: "month", label: "This month" },
  { id: "prev_month", label: "Previous month" },
  { id: "custom", label: "Custom range" },
];

export function DateRangePicker({
  value,
  onChange,
  dateFrom = "",
  dateTo = "",
  onCustomDateChange,
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(dateFrom);
  const [draftTo, setDraftTo] = useState(dateTo);
  const [showCustomInputs, setShowCustomInputs] = useState(value === "custom");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftFrom(dateFrom);
    setDraftTo(dateTo);
  }, [dateFrom, dateTo]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const activeLabel =
    value === "custom" && dateFrom && dateTo
      ? formatDateRange(dateFrom, dateTo)
      : PRESET_OPTIONS.find((o) => o.id === value)?.label || "Last 30 days";

  const isCustomValid = Boolean(draftFrom && draftTo && draftFrom <= draftTo);

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      <button
        type="button"
        onClick={() => {
          setShowCustomInputs(value === "custom");
          setOpen((p) => !p);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "h-9 inline-flex items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap",
          "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200",
          "hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/70 dark:hover:bg-slate-800/90",
          "focus:outline-none focus:ring-1 focus:ring-slate-900/15 dark:focus:ring-slate-400/30",
          open && "border-slate-400 dark:border-slate-500 ring-1 ring-slate-900/10 dark:ring-slate-400/20",
        )}
      >
        <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
        <span>{activeLabel}</span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div className="absolute right-0 sm:left-0 sm:right-auto mt-1.5 w-64 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-1.5">
          <div className="space-y-0.5">
            {PRESET_OPTIONS.map((opt) => {
              const isSelected = value === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (opt.id === "custom") {
                      setShowCustomInputs(true);
                      if (!onCustomDateChange) {
                        onChange("custom");
                        setOpen(false);
                      }
                    } else {
                      setShowCustomInputs(false);
                      onChange(opt.id);
                      setOpen(false);
                    }
                  }}
                  className={cn(
                    "w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors",
                    isSelected
                      ? "bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800",
                  )}
                >
                  <span>{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                </button>
              );
            })}
          </div>

          {showCustomInputs && onCustomDateChange && (
            <div className="mt-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 px-1.5 pb-1 space-y-2.5">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  From
                </label>
                <input
                  type="date"
                  value={draftFrom}
                  max={draftTo || undefined}
                  onChange={(e) => setDraftFrom(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  To
                </label>
                <input
                  type="date"
                  value={draftTo}
                  min={draftFrom || undefined}
                  onChange={(e) => setDraftTo(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400"
                />
              </div>
              <div className="flex items-center justify-end gap-1.5 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setOpen(false)}
                  className="h-7 px-2.5 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!isCustomValid}
                  onClick={() => {
                    onCustomDateChange(draftFrom, draftTo);
                    onChange("custom");
                    setOpen(false);
                  }}
                  className="h-7 px-3 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Apply
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
