"use client";

import React, { useState, ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  RefreshCw,
  X,
} from "lucide-react";
import { EmptyState } from "./EmptyState";
import { SearchInput, ClearFiltersButton } from "./FilterControls";
import { cn } from "@/lib/utils";
import type { ServerPaginationMeta } from "@/hooks/useServerTable";

export interface Column<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (row: T, index: number) => ReactNode;
  className?: string;
  sortable?: boolean;
  sortKey?: string;
}

export interface ActiveFilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

export interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  searchPlaceholder?: string;
  searchFilterKey?: keyof T;
  actions?: ReactNode;
  filters?: ReactNode;
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
  tableClassName?: string;

  // Optional Server-Side Controls
  pagination?: ServerPaginationMeta;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  onSortChange?: (sortKey: string) => void;
  isLoading?: boolean;
  loadingText?: string;
  error?: string | null;
  onRetry?: () => void;
  activeFilterChips?: ActiveFilterChip[];
  onClearAllFilters?: () => void;
}

export function DataTable<T extends Record<string, any>>({
  data,
  columns,
  searchPlaceholder = "Search records...",
  searchFilterKey,
  actions,
  filters,
  pageSize = 10,
  emptyTitle = "No records found",
  emptyDescription = "There are no entries matching your search or filters.",
  className,
  tableClassName,
  pagination,
  onPageChange,
  onPageSizeChange,
  searchValue,
  onSearchChange,
  sortBy,
  sortOrder,
  onSortChange,
  isLoading = false,
  loadingText = "Loading records...",
  error = null,
  onRetry,
  activeFilterChips,
  onClearAllFilters,
}: DataTableProps<T>) {
  const isServerSide = Boolean(pagination && onPageChange);

  // Fallback client-side state only when not using server-side pagination
  const [localSearch, setLocalSearch] = useState("");
  const [localPage, setLocalPage] = useState(1);

  const effectiveSearch = isServerSide ? (searchValue ?? "") : localSearch;
  const handleSearchInput = (val: string) => {
    if (isServerSide && onSearchChange) {
      onSearchChange(val);
    } else {
      setLocalSearch(val);
      setLocalPage(1);
    }
  };

  const filteredData = React.useMemo(() => {
    if (isServerSide) return data;
    if (!localSearch) return data;
    const lower = localSearch.toLowerCase();
    return data.filter((item) => {
      if (searchFilterKey && item[searchFilterKey]) {
        return String(item[searchFilterKey]).toLowerCase().includes(lower);
      }
      return Object.values(item).some((val) => String(val ?? "").toLowerCase().includes(lower));
    });
  }, [isServerSide, data, localSearch, searchFilterKey]);

  const currentPage = isServerSide ? pagination!.page : localPage;
  const currentLimit = isServerSide ? pagination!.limit : pageSize;
  const totalRecords = isServerSide ? pagination!.totalRecords : filteredData.length;
  const totalPages = isServerSide ? pagination!.totalPages : Math.max(1, Math.ceil(filteredData.length / pageSize));
  const hasNextPage = isServerSide ? pagination!.hasNextPage : currentPage < totalPages;
  const hasPreviousPage = isServerSide ? pagination!.hasPreviousPage : currentPage > 1;

  const startIndex = (currentPage - 1) * currentLimit;
  const paginatedData = isServerSide
    ? data
    : filteredData.slice(startIndex, startIndex + pageSize);

  const goToPage = (p: number) => {
    const safePage = Math.max(1, Math.min(totalPages, p));
    if (isServerSide && onPageChange) {
      onPageChange(safePage);
    } else {
      setLocalPage(safePage);
    }
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Top toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/50 shadow-subtle">
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 flex-1">
          <SearchInput
            value={effectiveSearch}
            onChange={handleSearchInput}
            placeholder={searchPlaceholder}
          />
          {filters}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>

      {/* Active Filter Chips */}
      {activeFilterChips && activeFilterChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mr-1">
            Active filters:
          </span>
          {activeFilterChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 rounded-md bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/60 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300"
            >
              {chip.label}
              <button
                type="button"
                onClick={chip.onRemove}
                className="hover:text-blue-900 dark:hover:text-white rounded p-0.5"
                aria-label={`Remove ${chip.label}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {onClearAllFilters && <ClearFiltersButton onClick={onClearAllFilters} />}
        </div>
      )}

      {/* Table container */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50 shadow-subtle overflow-hidden">
        <div className="overflow-x-auto">
          <table className={cn("w-full text-left border-collapse", tableClassName)}>
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700/50 bg-slate-50 dark:bg-slate-800/80 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                {columns.map((col, idx) => {
                  const key = col.sortKey || (col.accessorKey ? String(col.accessorKey) : "");
                  const canSort = Boolean(col.sortable && key && onSortChange);
                  const isSorted = canSort && sortBy === key;
                  return (
                    <th key={idx} className={`py-3 px-4 ${col.className || ""}`}>
                      {canSort ? (
                        <button
                          type="button"
                          onClick={() => onSortChange!(key)}
                          className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors uppercase"
                        >
                          <span>{col.header}</span>
                          {isSorted ? (
                            sortOrder === "asc" ? (
                              <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
                            ) : (
                              <ArrowDown className="w-3.5 h-3.5 text-blue-600" />
                            )
                          ) : (
                            <ArrowUpDown className="w-3.5 h-3.5 opacity-40" />
                          )}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-700 dark:text-slate-300">
              {isLoading ? (
                Array.from({ length: Math.min(currentLimit, 5) }).map((_, rIdx) => (
                  <tr key={`skeleton-${rIdx}`} className="animate-pulse">
                    {columns.map((_, cIdx) => (
                      <td key={cIdx} className="py-3.5 px-4">
                        <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <td colSpan={columns.length} className="p-8 text-center">
                    <div className="flex flex-col items-center gap-2 text-xs text-red-600 dark:text-red-400">
                      <AlertCircle className="w-6 h-6" />
                      <p className="font-semibold">{error}</p>
                      {onRetry && (
                        <button
                          type="button"
                          onClick={onRetry}
                          className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : paginatedData.length > 0 ? (
                paginatedData.map((row, rowIdx) => (
                  <tr
                    key={row.id || rowIdx}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors group"
                  >
                    {columns.map((col, colIdx) => (
                      <td key={colIdx} className={`py-3.5 px-4 ${col.className || ""}`}>
                        {col.cell
                          ? col.cell(row, startIndex + rowIdx)
                          : col.accessorKey
                          ? String(row[col.accessorKey] ?? "")
                          : null}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={columns.length} className="p-8 text-center">
                    <EmptyState title={emptyTitle} description={emptyDescription} />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        {(totalRecords > 0 || isLoading) && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 dark:border-slate-700/50 bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-3">
              <div className="font-medium">
                {isLoading ? (
                  <span>{loadingText}</span>
                ) : (
                  <>
                    Showing{" "}
                    <span className="font-bold text-slate-900 dark:text-white">
                      {totalRecords === 0 ? 0 : startIndex + 1}
                    </span>{" "}
                    to{" "}
                    <span className="font-bold text-slate-900 dark:text-white">
                      {Math.min(startIndex + currentLimit, totalRecords)}
                    </span>{" "}
                    of{" "}
                    <span className="font-bold text-slate-900 dark:text-white">
                      {totalRecords}
                    </span>{" "}
                    results
                  </>
                )}
              </div>

              {isServerSide && onPageSizeChange && (
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Rows:</span>
                  <select
                    value={currentLimit}
                    onChange={(e) => onPageSizeChange(Number(e.target.value))}
                    className="h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
                  >
                    {[10, 20, 50, 100].map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToPage(1)}
                disabled={!hasPreviousPage || isLoading}
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 transition-colors"
                title="First page"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={!hasPreviousPage || isLoading}
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 transition-colors"
                title="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2.5 font-semibold text-slate-800 dark:text-slate-100">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={!hasNextPage || isLoading}
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 transition-colors"
                title="Next page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => goToPage(totalPages)}
                disabled={!hasNextPage || isLoading}
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 transition-colors"
                title="Last page"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
