"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { logoutAdmin, getAdminSession } from "@/lib/auth";
import { DateRangePicker, DateFilterOption } from "@/components/shared/DateRangePicker";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Menu, LogOut, Bell, Shield, ExternalLink } from "lucide-react";
import Link from "next/link";

interface AdminHeaderProps {
  onToggleSidebar?: () => void;
  dateFilter?: DateFilterOption;
  onDateFilterChange?: (opt: DateFilterOption) => void;
}

export function AdminHeader({
  onToggleSidebar,
  dateFilter = "30d",
  onDateFilterChange,
}: AdminHeaderProps) {
  const router = useRouter();
  const [showDropdown, setShowDropdown] = useState(false);

  const handleLogout = () => {
    logoutAdmin();
    router.push("/admin/login");
  };

  return (
    <header className="h-14 bg-white dark:bg-[#0f1623] border-b border-slate-200 dark:border-[#1e2d45] px-5 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Date Filter */}
        {onDateFilterChange && (
          <div className="hidden md:block">
            <DateRangePicker value={dateFilter} onChange={onDateFilterChange} />
          </div>
        )}

        {/* Switch to Client View Link */}
        <Link
          href="/dashboard"
          target="_blank"
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors border border-slate-200 dark:border-[#1e2d45]"
        >
          <span>Client App</span>
          <ExternalLink className="w-3 h-3" />
        </Link>

        {/* Theme Switcher Toggle */}
        <ThemeToggle />

        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => {}}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg transition-colors relative"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
          </button>
        </div>

        {/* Admin Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowDropdown(!showDropdown)}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center font-bold text-xs ring-2 ring-slate-200 dark:ring-slate-600">
              VM
            </div>
            <div className="hidden lg:block text-left">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">{getAdminSession()?.name || "Super Administrator"}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Super Admin</div>
            </div>
          </button>

          {showDropdown && (
            <div className="absolute right-0 top-full mt-1.5 w-52 bg-white dark:bg-[#161d2e] rounded-xl shadow-xl border border-slate-200 dark:border-[#1e2d45] py-1 z-50 text-xs">
              <div className="px-3 py-2.5 border-b border-slate-100 dark:border-[#1e2d45]">
                <div className="font-semibold text-slate-900 dark:text-white text-xs">{getAdminSession()?.name || "Super Administrator"}</div>
                <div className="text-slate-500 dark:text-slate-400 text-[11px] truncate mt-0.5">{getAdminSession()?.email || "admin@noxira.io"}</div>
              </div>

              <Link
                href="/admin/settings"
                onClick={() => setShowDropdown(false)}
                className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                <Shield className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span>Security &amp; Settings</span>
              </Link>

              <button
                onClick={handleLogout}
                className="flex items-center gap-2 w-full px-3 py-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-left border-t border-slate-100 dark:border-[#1e2d45] mt-1 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out (Admin)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
