"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { logoutClient, getClientSession } from "@/lib/auth";
import { useAuth } from "@/lib/auth-context";
import { getWorkspaceRole } from "@/lib/rbac";
import { useAppStore } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { RechargeModal } from "./RechargeModal";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import {
  Menu,
  Sparkles,
  Inbox,
  Radio,
  Bell,
  LogOut,
  User,
  Store,
  CreditCard,
} from "lucide-react";

interface ClientHeaderProps {
  onToggleSidebar?: () => void;
}

export function ClientHeader({ onToggleSidebar }: ClientHeaderProps) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { activeCustomer, conversations, connectedChannels, activeSubscription, isBootstrapping, hasLoadedBootstrap } = useAppStore();
  const [showRecharge, setShowRecharge] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const workspaceRole = getWorkspaceRole(user);
  const isAgent = workspaceRole === "AGENT";
  const isManager = workspaceRole === "MANAGER";
  const isOwner = !isAgent && !isManager;

  const unreadCount = conversations.filter((c) => c.status === "unread" || c.unreadCount > 0).length;
  const connectedCount = connectedChannels.filter((c) => c.status === "connected").length;

  const session = typeof window !== "undefined" ? getClientSession() : null;

  const handleLogout = async () => {
    logoutClient();
    await logout();
    router.push("/login");
  };

  const orgName = user?.organization?.name || user?.businessName || "";
  const orgTeam = user?.organization?.teamName || "";
  const orgIndustry = user?.organization?.industry || "";

  const businessDisplayName = isAgent
    ? orgName || "Agent Workspace"
    : isManager
    ? orgName || "Manager Workspace"
    : activeCustomer?.businessName || session?.businessName || "My Business";
  const businessCategory = isAgent
    ? `Agent Workspace${orgTeam ? ` • ${orgTeam}` : orgIndustry ? ` • ${orgIndustry}` : ""}`
    : isManager
    ? `Manager Workspace${orgTeam ? ` • ${orgTeam}` : ""}`
    : activeCustomer?.businessCategory || session?.category || "Business Account";
  const businessCity = isOwner ? activeCustomer?.city || "" : "";
  const displayName = isOwner
    ? activeCustomer?.ownerName || user?.name || session?.name || "Client"
    : user?.name || session?.name || "Team Member";
  const displayEmail = isOwner
    ? activeCustomer?.email || user?.email || session?.email || ""
    : user?.email || session?.email || "";
  const ownerInitials = displayName
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "CL";

  return (
    <>
      <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shadow-subtle">
        {/* Left Side: Mobile Menu & Business Brand */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-slate-800 border border-blue-200 dark:border-slate-700 flex items-center justify-center text-blue-700 dark:text-blue-400 font-bold shrink-0">
              <Store className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">
                {businessDisplayName}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">
                {businessCategory}{businessCity ? ` • ${businessCity}` : ""}
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Role-aware quick pills, Theme, Notifications, Profile */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Subscription Tier Pill (Owner Only) */}
          {isOwner && (
            <Link
              href="/subscription"
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-slate-700 bg-blue-50 dark:bg-slate-800 hover:bg-blue-100/80 dark:hover:bg-slate-700/80 transition-colors shadow-subtle group"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <div className="text-left">
                <span className="text-[10px] text-blue-600 dark:text-blue-400 uppercase tracking-wider block font-bold leading-none">
                  Plan
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white leading-none">
                  {!hasLoadedBootstrap && isBootstrapping && !activeSubscription ? (
                    <span className="inline-block w-16 h-3 bg-slate-200 dark:bg-slate-700 rounded animate-pulse align-middle" />
                  ) : activeSubscription ? (
                    `${activeSubscription.planName} Plan`
                  ) : (
                    "No Plan"
                  )}
                </span>
              </div>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ml-0.5" />
            </Link>
          )}

          {/* Connected Channels Pill (Owner Only) */}
          {isOwner && (
            <Link
              href="/channels"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors shadow-subtle"
            >
              <Radio className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Channels ({connectedCount})</span>
            </Link>
          )}

          {/* Unified Inbox Pill */}
          <Link
            href="/inbox"
            className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-subtle"
          >
            <Inbox className="w-3.5 h-3.5" />
            <span>{isAgent ? "My Inbox" : "Inbox"}</span>
            {unreadCount > 0 && (
              <span className="bg-white/20 text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                {unreadCount}
              </span>
            )}
          </Link>

          {/* Theme Switcher Toggle */}
          <ThemeToggle />

          {/* Notifications */}
          <Link
            href="/notifications"
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors relative"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-600" />
            )}
          </Link>

          {/* Profile Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center text-xs font-bold ring-2 ring-slate-100 dark:ring-slate-800">
                {ownerInitials}
              </div>
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 py-1 z-50 text-xs">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="font-semibold text-slate-900 dark:text-white">{displayName}</div>
                  <div className="text-slate-500 dark:text-slate-400 text-[11px] truncate">{displayEmail}</div>
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                    {isOwner
                      ? `Channels: ${connectedCount} Connected (Healthy)`
                      : `Role: ${isAgent ? "Support Agent" : "Team Manager"}`}
                  </div>
                  {!isOwner && orgName && (
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {orgName}
                    </div>
                  )}
                </div>

                {isOwner ? (
                  <>
                    <Link
                      href="/settings"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>Profile & Business Info</span>
                    </Link>

                    <Link
                      href="/subscription"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <CreditCard className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>Subscription & Plans</span>
                    </Link>

                    <Link
                      href="/invoices"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <CreditCard className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>Invoices & Billing</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/profile"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>My Profile</span>
                    </Link>

                    <Link
                      href="/notifications"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Bell className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>Notifications</span>
                    </Link>
                  </>
                )}

                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 w-full px-3 py-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-left border-t border-slate-100 dark:border-slate-800 mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Recharge Modal */}
      <RechargeModal isOpen={showRecharge} onClose={() => setShowRecharge(false)} />
    </>
  );
}
