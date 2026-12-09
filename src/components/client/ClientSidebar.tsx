"use client";

import React, { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Inbox,
  Radio,
  Users,
  FolderTree,
  History,
  MessageSquareQuote,
  UserCheck,
  CreditCard,
  Sparkles,
  Receipt,
  FileCheck2,
  BarChart2,
  HelpCircle,
  Settings,
  ChevronRight,
  PlusCircle,
  Plus,
  MessageSquare,
  Send,
  Bell,
  User,
  Wallet,
  Lock,
} from "lucide-react";
import { cn, formatINR, formatDate } from "@/lib/utils";
import { useAppStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { useEntitlements } from "@/lib/entitlement-context";
import { CLIENT_OWNER_NAV_CONFIG, type NavItemConfig } from "@/lib/navigation-config";
import { getHomeRouteForRole, getWorkspaceRole, hasPermission } from "@/lib/rbac";
import { BrandLogo } from "@/components/shared/BrandLogo";

interface ClientSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
}

export function ClientSidebar({ isOpen, onClose, collapsed = false }: ClientSidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { conversations, connectedChannels, activeSubscription, isBootstrapping, hasLoadedBootstrap } = useAppStore();
  const { entitlements } = useEntitlements();
  const navScrollRef = useRef<HTMLDivElement | null>(null);

  const SIDEBAR_SCROLL_KEY = "noxira_client_sidebar_scroll";

  useLayoutEffect(() => {
    const el = navScrollRef.current;
    if (!el) return;
    const saved = sessionStorage.getItem(SIDEBAR_SCROLL_KEY);
    if (saved !== null) {
      el.scrollTop = Number(saved) || 0;
    }
  }, [pathname]);

  useEffect(() => {
    const el = navScrollRef.current;
    if (!el) return;
    const saved = sessionStorage.getItem(SIDEBAR_SCROLL_KEY);
    if (saved === null) {
      const activeEl = el.querySelector('[data-active="true"]');
      if (activeEl instanceof HTMLElement) {
        activeEl.scrollIntoView({ block: "nearest" });
      }
    }
  }, [pathname]);

  const workspaceRole = getWorkspaceRole(user);
  const isAgent = workspaceRole === "AGENT";
  const isManager = workspaceRole === "MANAGER";
  const homeHref = getHomeRouteForRole(workspaceRole);

  const unreadConversationsCount = conversations.filter(
    (c) => c.status === "unread" || c.unreadCount > 0
  ).length;

  const activeChannelsCount = connectedChannels.filter((c) => c.status === "connected").length;

  const resolveOwnerNavGroup = (group: NavItemConfig["navigationGroup"]) => {
    return CLIENT_OWNER_NAV_CONFIG.filter((item) => item.navigationGroup === group)
      .map((item) => {
        if (item.requiredPermission && !hasPermission(user, item.requiredPermission)) {
          return null;
        }
        const featureEntry = item.requiredFeature ? entitlements?.features?.[item.requiredFeature] : undefined;
        const isLocked = Boolean(item.requiredFeature && entitlements && featureEntry && !featureEntry.enabled);
        if (isLocked && item.visibilityPolicy === "hide_when_locked") {
          return null;
        }

        let badge: string | undefined;
        if (item.id === "inbox" && unreadConversationsCount > 0) badge = `${unreadConversationsCount} New`;
        else if (item.id === "channels") badge = `${activeChannelsCount} Active`;
        else if (item.id === "widgets" && !isLocked) badge = "Live";
        else if (item.id === "subscription") badge = activeSubscription?.planName || entitlements?.subscription?.planName || undefined;

        return {
          name: item.label,
          href: item.route,
          icon: item.icon,
          badge,
          isLocked,
          requiredPlan: featureEntry?.requiredPlan || null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  };

  const mainNavigation = resolveOwnerNavGroup("messaging");
  const audienceNavigation = resolveOwnerNavGroup("audience");
  const campaignsNavigation = resolveOwnerNavGroup("campaigns");
  const teamAnalyticsNavigation = resolveOwnerNavGroup("team_analytics");
  const financeNavigation = resolveOwnerNavGroup("billing");

  const agentNavigation = [
    { name: "My Workspace", href: "/agent", icon: LayoutDashboard },
    {
      name: "My Inbox",
      href: "/inbox",
      icon: Inbox,
      badge: unreadConversationsCount > 0 ? String(unreadConversationsCount) : undefined,
    },
    ...(hasPermission(user, "contacts.view")
      ? [{ name: "My Contacts", href: "/contacts", icon: Users }]
      : []),
    { name: "Notifications", href: "/notifications", icon: Bell },
    { name: "My Profile", href: "/profile", icon: User },
    { name: "Help / Support", href: "/support", icon: HelpCircle },
  ];

  const companyName = user?.organization?.name || user?.businessName || "";
  const companyTeam = user?.organization?.teamName || "";
  const companyInitials =
    companyName
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "CO";

  const managerNavigation = [
    { name: "Team Overview", href: "/team", icon: UserCheck },
    {
      name: "Unified Inbox",
      href: "/inbox",
      icon: Inbox,
      badge: unreadConversationsCount > 0 ? String(unreadConversationsCount) : undefined,
    },
    { name: "Team Reports", href: "/reports", icon: BarChart2 },
    { name: "Contacts", href: "/contacts", icon: Users },
    { name: "Notifications", href: "/notifications", icon: Bell },
    { name: "My Profile", href: "/profile", icon: User },
    { name: "Support", href: "/support", icon: HelpCircle },
  ];

  const activePrimaryNav = isAgent ? agentNavigation : isManager ? managerNavigation : mainNavigation;
  const primarySectionTitle = isAgent
    ? "Agent Workspace"
    : isManager
    ? "Team & Operations"
    : "Messaging & Channels";

  return (
    <>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 flex flex-col border-r border-slate-200/90 dark:border-slate-800 shadow-sm transition-transform duration-200 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950">
          <Link href={homeHref} className="flex items-center min-w-0">
            {collapsed ? (
              <BrandLogo variant="icon" size="md" />
            ) : (
              <BrandLogo variant="auto" size="lg" />
            )}
          </Link>
        </div>

        {/* Subtle Associated Company Badge for Agent / Manager */}
        {(isAgent || isManager) && companyName && (
          <div className="px-4 pt-3">
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-[11px] font-bold text-blue-700 dark:text-blue-300 shrink-0">
                {companyInitials}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {companyName}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {companyTeam ? `${companyTeam} • ` : ""}
                  {isAgent ? "Support Agent" : "Team Manager"}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Launch Inbox Button */}
        <div className="px-4 pt-4 pb-2">
          <Link
            href="/inbox"
            onClick={onClose}
            className="flex items-center justify-between w-full py-2.5 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-subtle transition-colors group"
          >
            <div className="flex items-center gap-2">
              <Inbox className="w-4 h-4" />
              <span>{isAgent ? "Open My Inbox" : "Open Unified Inbox"}</span>
            </div>
            {unreadConversationsCount > 0 && (
              <span className="bg-white/20 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                {unreadConversationsCount}
              </span>
            )}
          </Link>
        </div>

        {/* Nav lists */}
        <div
          ref={navScrollRef}
          onScroll={(e) => {
            sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(e.currentTarget.scrollTop));
          }}
          className="flex-1 overflow-y-auto no-scrollbar px-3 py-2 space-y-5"
        >
          {/* Primary Navigation */}
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              {primarySectionTitle}
            </div>
            {activePrimaryNav.map((item) => {
              const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  data-active={isActive ? "true" : undefined}
                  onClick={onClose}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors group",
                    isActive
                      ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 font-semibold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <item.icon
                      className={cn(
                        "w-4 h-4 transition-colors",
                        isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200"
                      )}
                    />
                    <span>{item.name}</span>
                  </div>
                  {(item as any).isLocked ? (
                    <span
                      title={(item as any).requiredPlan ? `Available on ${(item as any).requiredPlan}` : "Upgrade required"}
                      className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-medium"
                    >
                      <Lock className="w-2.5 h-2.5" />
                    </span>
                  ) : (
                    item.badge && (
                      <span
                        className={cn(
                          "text-[10px] px-1.5 py-0.5 rounded font-medium",
                          isActive
                            ? "bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-slate-200 dark:group-hover:bg-slate-700"
                        )}
                      >
                        {item.badge}
                      </span>
                    )
                  )}
                </Link>
              );
            })}
          </div>

          {/* Owner Sections: Audience & CRM, Campaigns, Team & Analytics */}
          {!isAgent &&
            !isManager &&
            [
              { title: "Audience & CRM", items: audienceNavigation },
              { title: "Campaigns", items: campaignsNavigation },
              { title: "Team & Analytics", items: teamAnalyticsNavigation },
            ]
              .filter((section) => section.items.length > 0)
              .map((section) => (
                <div key={section.title} className="space-y-1">
                  <div className="px-2.5 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    {section.title}
                  </div>
                  {section.items.map((item) => {
                    const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        data-active={isActive ? "true" : undefined}
                        onClick={onClose}
                        className={cn(
                          "flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors group",
                          isActive
                            ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 font-semibold"
                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <item.icon
                            className={cn(
                              "w-4 h-4 shrink-0 transition-colors",
                              isActive
                                ? "text-blue-600 dark:text-blue-400"
                                : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200"
                            )}
                          />
                          <span className="truncate">{item.name}</span>
                        </div>
                        {item.isLocked ? (
                          <span
                            title={item.requiredPlan ? `Available on ${item.requiredPlan}` : "Upgrade required"}
                            className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-medium"
                          >
                            <Lock className="w-2.5 h-2.5" />
                          </span>
                        ) : (
                          item.badge && (
                            <span
                              className={cn(
                                "text-[10px] px-1.5 py-0.5 rounded font-medium",
                                isActive
                                  ? "bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-slate-200 dark:group-hover:bg-slate-700"
                              )}
                            >
                              {item.badge}
                            </span>
                          )
                        )}
                      </Link>
                    );
                  })}
                </div>
              ))}

          {/* Billing & Management (Owner Only) */}
          {!isAgent && !isManager && (
            <div className="space-y-1">
              <div className="px-2.5 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Billing &amp; Account
              </div>
              {financeNavigation.map((item) => {
                const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    data-active={isActive ? "true" : undefined}
                    onClick={onClose}
                    className={cn(
                      "flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors group",
                      isActive
                        ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <item.icon
                        className={cn(
                          "w-4 h-4 shrink-0 transition-colors",
                          isActive ? "text-slate-900 dark:text-white" : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200"
                        )}
                      />
                      <span className="truncate">{item.name}</span>
                    </div>
                    {item.badge && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Subscription Plan Card in Sidebar Footer (Owner Only) */}
        {!isAgent && !isManager && (
          <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
            <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3 shadow-subtle">
              {!hasLoadedBootstrap && isBootstrapping && !activeSubscription ? (
                <div className="space-y-2 animate-pulse">
                  <div className="flex items-center justify-between">
                    <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-3.5 w-12 bg-slate-200 dark:bg-slate-800 rounded" />
                  </div>
                  <div className="h-3 w-32 bg-slate-100 dark:bg-slate-800/60 rounded" />
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between">
                    <div className="h-2.5 w-20 bg-slate-100 dark:bg-slate-800/60 rounded" />
                    <div className="h-2.5 w-16 bg-slate-200 dark:bg-slate-800 rounded" />
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>{activeSubscription ? `${activeSubscription.planName} Plan` : "No Active Plan"}</span>
                    </span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.2 rounded border border-emerald-200 dark:border-emerald-800">
                      {activeSubscription ? activeSubscription.status.replace(/_/g, " ") : "NONE"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {activeSubscription
                      ? activeSubscription.status === "TRIAL" && activeSubscription.trialEnd
                        ? `Trial ends ${formatDate(activeSubscription.trialEnd)}`
                        : activeSubscription.cancelAtPeriodEnd
                          ? `Expires ${formatDate(activeSubscription.currentPeriodEnd)}`
                          : `Renews ${formatDate(activeSubscription.currentPeriodEnd)}`
                      : "Choose a plan to get started"}
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-[10px] text-slate-400 font-medium">{activeChannelsCount} Active Accounts</span>
                    <Link
                      href="/subscription"
                      onClick={onClose}
                      className="text-[11px] text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-semibold"
                    >
                      Manage Plan →
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
