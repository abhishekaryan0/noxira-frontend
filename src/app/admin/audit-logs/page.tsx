"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { billingApi } from "@/lib/billing-api";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { TableSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { RefreshCw, Search } from "lucide-react";

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [actionFilter, setActionFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await billingApi.adminGetAuditLogs(actionFilter || undefined);
      if (!res.success) {
        setLoadError(res.error || "Failed to load audit logs");
      } else if (Array.isArray(res.data)) {
        setLogs(res.data);
      }
    } catch (err) {
      setLoadError((err as Error)?.message || "Network error loading audit logs");
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [actionFilter]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Platform &amp; Billing Audit Logs
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Immutable trail of plan changes, overrides, wallet adjustments, suspensions, and platform configuration updates.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadLogs} disabled={loading} className="gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            placeholder="Filter by action (e.g. PLAN, WALLET, OVERRIDE)..."
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="pl-8"
          />
        </div>

        {!hasLoaded && loading ? (
          <TableSkeleton rows={6} cols={5} />
        ) : loadError && logs.length === 0 ? (
          <ErrorRetryState message={loadError} onRetry={loadLogs} />
        ) : (
        <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-[#1e2d45]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Timestamp</th>
                  <th className="py-3 px-4 font-semibold">Action</th>
                  <th className="py-3 px-4 font-semibold">Resource</th>
                  <th className="py-3 px-4 font-semibold">Workspace</th>
                  <th className="py-3 px-4 font-semibold">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1e2d45]">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{formatDate(l.createdAt)}</td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">{l.action}</td>
                    <td className="py-3 px-4">{l.resource}</td>
                    <td className="py-3 px-4">{l.customer?.businessName || "Platform"}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{l.reason || "-"}</td>
                  </tr>
                ))}
                {!loading && logs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No audit records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        )}
      </div>
    </AdminLayout>
  );
}
