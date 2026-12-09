import type { LucideIcon } from "lucide-react";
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
  FileCheck2,
  BarChart2,
  HelpCircle,
  Settings,
  MessageSquare,
  Send,
  Wallet,
} from "lucide-react";

export type VisibilityPolicy = "hide_when_locked" | "show_locked";
export type NavigationGroup =
  | "messaging"
  | "audience"
  | "campaigns"
  | "team_analytics"
  | "billing";

export interface NavItemConfig {
  id: string;
  label: string;
  route: string;
  icon: LucideIcon;
  navigationGroup: NavigationGroup;
  requiredFeature?: string;
  requiredPermission?: string;
  visibilityPolicy: VisibilityPolicy;
}

export const CLIENT_OWNER_NAV_CONFIG: NavItemConfig[] = [
  // 1. Messaging & Channels
  {
    id: "dashboard",
    label: "Dashboard",
    route: "/dashboard",
    icon: LayoutDashboard,
    navigationGroup: "messaging",
    requiredPermission: "organization.view",
    visibilityPolicy: "hide_when_locked",
  },
  {
    id: "inbox",
    label: "Unified Inbox",
    route: "/inbox",
    icon: Inbox,
    navigationGroup: "messaging",
    requiredFeature: "inbox.enabled",
    requiredPermission: "inbox.view_all",
    visibilityPolicy: "show_locked",
  },
  {
    id: "channels",
    label: "Connected Channels",
    route: "/channels",
    icon: Radio,
    navigationGroup: "messaging",
    requiredPermission: "channels.view",
    visibilityPolicy: "hide_when_locked",
  },
  {
    id: "widgets",
    label: "Website Chat Widgets",
    route: "/widgets",
    icon: MessageSquare,
    navigationGroup: "messaging",
    requiredFeature: "channels.website_widget",
    requiredPermission: "widgets.manage",
    visibilityPolicy: "show_locked",
  },
  {
    id: "saved-replies",
    label: "Saved Replies",
    route: "/saved-replies",
    icon: MessageSquareQuote,
    navigationGroup: "messaging",
    requiredFeature: "inbox.enabled",
    requiredPermission: "inbox.reply",
    visibilityPolicy: "hide_when_locked",
  },

  // 2. Audience & CRM
  {
    id: "contacts",
    label: "Contacts",
    route: "/contacts",
    icon: Users,
    navigationGroup: "audience",
    requiredFeature: "contacts.enabled",
    requiredPermission: "contacts.view",
    visibilityPolicy: "show_locked",
  },
  {
    id: "groups",
    label: "Contact Groups",
    route: "/groups",
    icon: FolderTree,
    navigationGroup: "audience",
    requiredFeature: "contacts.enabled",
    requiredPermission: "contacts.view",
    visibilityPolicy: "hide_when_locked",
  },

  // 3. Campaigns
  {
    id: "broadcasts",
    label: "Broadcasts",
    route: "/broadcasts",
    icon: Send,
    navigationGroup: "campaigns",
    requiredFeature: "broadcasts.enabled",
    requiredPermission: "campaigns.view",
    visibilityPolicy: "show_locked",
  },
  {
    id: "campaigns",
    label: "Campaign History",
    route: "/campaigns",
    icon: History,
    navigationGroup: "campaigns",
    requiredFeature: "broadcasts.enabled",
    requiredPermission: "campaigns.view",
    visibilityPolicy: "hide_when_locked",
  },

  // 4. Team & Analytics
  {
    id: "team",
    label: "Team Members",
    route: "/team",
    icon: UserCheck,
    navigationGroup: "team_analytics",
    requiredPermission: "team.view",
    visibilityPolicy: "hide_when_locked",
  },
  {
    id: "reports",
    label: "Reports & Analytics",
    route: "/reports",
    icon: BarChart2,
    navigationGroup: "team_analytics",
    requiredFeature: "analytics.basic",
    requiredPermission: "reports.view_organization",
    visibilityPolicy: "show_locked",
  },

  // 5. Billing & Account
  {
    id: "subscription",
    label: "Subscription & Plans",
    route: "/subscription",
    icon: CreditCard,
    navigationGroup: "billing",
    requiredPermission: "billing.view",
    visibilityPolicy: "hide_when_locked",
  },
  {
    id: "wallet",
    label: "Messaging Wallet",
    route: "/wallet",
    icon: Wallet,
    navigationGroup: "billing",
    requiredPermission: "billing.view",
    visibilityPolicy: "hide_when_locked",
  },
  {
    id: "invoices",
    label: "Invoices & Billing",
    route: "/invoices",
    icon: FileCheck2,
    navigationGroup: "billing",
    requiredPermission: "billing.view",
    visibilityPolicy: "hide_when_locked",
  },
  {
    id: "support",
    label: "Support Tickets",
    route: "/support",
    icon: HelpCircle,
    navigationGroup: "billing",
    visibilityPolicy: "hide_when_locked",
  },
  {
    id: "settings",
    label: "Settings",
    route: "/settings",
    icon: Settings,
    navigationGroup: "billing",
    requiredPermission: "organization.manage",
    visibilityPolicy: "hide_when_locked",
  },
];
