"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Megaphone,
  Radio,
  MessageSquare,
  CreditCard,
  Tag,
  BarChart3,
  FileCode2,
  Headphones,
  Settings,
  Route,
  Wallet,
  MessageCircle,
  Globe,
  Receipt,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/shared/BrandLogo";

interface AdminSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
}

const navGroups = [
  {
    label: "Overview",
    items: [
      { name: "Platform Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
      { name: "Business Reports", href: "/admin/reports", icon: BarChart3 },
    ],
  },
  {
    label: "Customers",
    items: [
      { name: "Workspaces", href: "/admin/customers", icon: Users },
    ],
  },
  {
    label: "Plans & Monetization",
    items: [
      { name: "Plans & Add-ons", href: "/admin/plans", icon: Tag },
      { name: "Usage Pricing", href: "/admin/pricing", icon: Tag },
    ],
  },
  {
    label: "Billing & Finance",
    items: [
      { name: "Revenue & Billing", href: "/admin/billing", icon: CreditCard },
      { name: "Wallets & Txns", href: "/admin/wallet", icon: Wallet },
      { name: "Payments & Invoices", href: "/admin/payments", icon: Receipt },
    ],
  },
  {
    label: "Channels & Operations",
    items: [
      { name: "Channels", href: "/admin/channels", icon: Radio },
      { name: "Website Widgets", href: "/admin/widgets", icon: Globe },
      { name: "Campaigns", href: "/admin/campaigns", icon: Megaphone },
      { name: "Templates", href: "/admin/templates", icon: FileCode2 },
      { name: "Support", href: "/admin/support", icon: Headphones },
    ],
  },
  {
    label: "System & Security",
    items: [
      { name: "Audit Logs", href: "/admin/audit-logs", icon: ShieldAlert },
      { name: "Platform Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

export function AdminSidebar({ isOpen, onClose, collapsed = false }: AdminSidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex flex-col border-r transition-all duration-200 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0",
        collapsed ? "w-16" : "w-56",
        "bg-[#0b1120] border-[#1e2d45]",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}
    >
      {/* Brand Header */}
      <div className="h-14 flex items-center justify-between px-3.5 border-b border-[#1e2d45] shrink-0">
        <Link href="/admin/dashboard" className="flex items-center gap-2 min-w-0" onClick={onClose}>
          {collapsed ? (
            <BrandLogo variant="icon" size="sm" />
          ) : (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <BrandLogo variant="dark" size="sm" />
                <span className="text-[9px] font-bold bg-blue-500/15 text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20 leading-none shrink-0">
                  ADMIN
                </span>
              </div>
            </div>
          )}
        </Link>
      </div>

      {/* Nav Groups */}
      <div className="flex-1 overflow-y-auto no-scrollbar py-3 px-2.5 space-y-4">
        {navGroups.map((group) => {
          const isActiveInGroup = group.items.some(
            (item) => pathname === item.href || (item.href !== "/admin/dashboard" && pathname?.startsWith(item.href))
          );
          return (
            <div key={group.label}>
              <div className="px-2 pb-1 text-[9px] font-semibold tracking-widest text-slate-500 uppercase">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/admin/dashboard" && !!pathname?.startsWith(item.href));
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={onClose}
                      className={cn(
                        "flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors",
                        isActive
                          ? "bg-blue-600 text-white font-semibold shadow-sm"
                          : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                      )}
                    >
                      <item.icon
                        className={cn(
                          "w-3.5 h-3.5 shrink-0",
                          isActive ? "text-white" : "text-slate-500"
                        )}
                      />
                      <span className="truncate">{item.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-[#1e2d45] shrink-0">
        <div className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[10px]">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span className="text-slate-500 truncate">Platform Status: Operational</span>
        </div>
      </div>
    </aside>
  );
}
