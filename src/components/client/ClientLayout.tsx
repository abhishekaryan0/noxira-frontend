"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { getImpersonationState } from "@/lib/auth";
import { useAuth } from "@/lib/auth-context";
import { canAccessRoute, getHomeRouteForRole, getWorkspaceRole } from "@/lib/rbac";
import { useAppStore } from "@/lib/store";
import { ClientSidebar } from "./ClientSidebar";
import { ClientHeader } from "./ClientHeader";
import { ShieldAlert, ArrowLeft, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isInbox = pathname === "/inbox";
  const { isAuthLoading, isAuthenticated, user } = useAuth();
  const { customers, activeCustomerId, switchActiveCustomer, exitImpersonation } = useAppStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isImpersonating, setIsImpersonating] = useState(false);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!isAuthenticated) {
      router.replace("/");
      return;
    }
    const imp = getImpersonationState();
    setIsImpersonating(imp.active);
  }, [isAuthLoading, isAuthenticated, router, activeCustomerId]);

  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Initializing your secure workspace...
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const handleExitImpersonation = () => {
    exitImpersonation();
    router.push("/admin/customers");
  };

  return (
    <div
      className={cn(
        "bg-slate-50/60 dark:bg-slate-950 flex flex-col",
        isInbox ? "h-screen overflow-hidden" : "min-h-screen"
      )}
    >
      {/* Super Admin Impersonation Top Banner */}
      {isImpersonating && (
        <div className="bg-amber-400 text-slate-950 px-4 py-2 text-xs font-medium flex flex-wrap items-center justify-between gap-2 border-b border-amber-500 shadow-sm z-50">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-slate-950 shrink-0" />
            <span>
              <strong>Administrator Access Active:</strong> You are viewing customer workspace for{" "}
              <strong className="underline">
                {customers.find((c) => c.id === activeCustomerId)?.businessName}
              </strong>.
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] text-amber-950 hidden sm:inline">Switch Workspace:</span>
            <select
              value={activeCustomerId}
              onChange={(e) => switchActiveCustomer(e.target.value)}
              className="h-7 px-2 text-xs rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-amber-600 font-semibold focus:outline-none"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.businessName} ({c.businessCategory})
                </option>
              ))}
            </select>

            <button
              onClick={handleExitImpersonation}
              className="inline-flex items-center gap-1 px-3 py-1 bg-slate-950 hover:bg-slate-900 text-white rounded font-bold text-xs transition-colors shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Exit to Admin Portal</span>
            </button>
          </div>
        </div>
      )}

      <div className={cn("flex-1 flex", isInbox && "min-h-0 overflow-hidden")}>
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <ClientSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        {/* Main Content Area */}
        <div className={cn("flex-1 flex flex-col min-w-0", isInbox && "min-h-0 overflow-hidden")}>
          <ClientHeader onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
          <main
            className={cn(
              "flex-1 w-full",
              isInbox
                ? "p-2 sm:p-3 lg:p-4 max-w-none min-h-0 overflow-hidden flex flex-col"
                : "p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6"
            )}
          >
            {canAccessRoute(user, pathname || "") ? (
              children
            ) : (
              <div className="min-h-[60vh] flex items-center justify-center">
                <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center shadow-sm">
                  <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-center mx-auto mb-4">
                    <Lock className="w-6 h-6 text-amber-600 dark:text-amber-400" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">Access Restricted</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                    Your current role does not have permission to view this page. Contact your organization owner or manager if you need access.
                  </p>
                  <Link
                    href={getHomeRouteForRole(getWorkspaceRole(user))}
                    className="inline-flex items-center gap-2 mt-6 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Return to My Workspace
                  </Link>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
