export type WorkspaceRole = "SUPERADMIN" | "CLIENT_OWNER" | "MANAGER" | "AGENT";

export interface RbacUser {
  role?: string;
  workspaceRole?: WorkspaceRole;
  permissions?: string[];
}

export function getWorkspaceRole(user: RbacUser | null | undefined): WorkspaceRole {
  if (!user) return "AGENT";
  if (user.workspaceRole) return user.workspaceRole;
  if (user.role === "SUPER_ADMIN" || user.role === "ADMIN") return "SUPERADMIN";
  return "CLIENT_OWNER";
}

export function hasPermission(user: RbacUser | null | undefined, perm: string): boolean {
  if (!user) return false;
  const wr = getWorkspaceRole(user);
  if (wr === "SUPERADMIN") return true;
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions.includes(perm);
  }
  return wr === "CLIENT_OWNER";
}

export function getHomeRouteForRole(workspaceRole?: WorkspaceRole | string): string {
  switch (workspaceRole) {
    case "SUPERADMIN":
      return "/admin/dashboard";
    case "MANAGER":
      return "/team";
    case "AGENT":
      return "/agent";
    case "CLIENT_OWNER":
    default:
      return "/dashboard";
  }
}

const ROUTE_PERMISSION_RULES: Array<{ prefix: string; anyOf: string[] }> = [
  { prefix: "/dashboard", anyOf: ["organization.view"] },
  { prefix: "/inbox", anyOf: ["inbox.view_assigned", "inbox.view_team", "inbox.view_all"] },
  { prefix: "/contacts", anyOf: ["contacts.view"] },
  { prefix: "/groups", anyOf: ["contacts.view"] },
  { prefix: "/saved-replies", anyOf: ["inbox.reply", "organization.view"] },
  { prefix: "/campaigns", anyOf: ["campaigns.view"] },
  { prefix: "/broadcasts", anyOf: ["campaigns.view"] },
  { prefix: "/templates", anyOf: ["campaigns.view"] },
  { prefix: "/channels", anyOf: ["integrations.view", "channels.view", "channels.view_assigned"] },
  { prefix: "/whatsapp", anyOf: ["integrations.view", "channels.view"] },
  { prefix: "/widgets", anyOf: ["widgets.manage"] },
  { prefix: "/team", anyOf: ["team.view", "teams.view"] },
  { prefix: "/reports", anyOf: ["reports.view_organization", "reports.view_team"] },
  { prefix: "/subscription", anyOf: ["billing.view"] },
  { prefix: "/invoices", anyOf: ["billing.view"] },
  { prefix: "/transactions", anyOf: ["billing.view"] },
  { prefix: "/settings", anyOf: ["organization.manage"] },
  { prefix: "/agent", anyOf: ["inbox.view_assigned"] },
  { prefix: "/profile", anyOf: ["inbox.view_assigned", "organization.view"] },
  { prefix: "/notifications", anyOf: ["inbox.view_assigned", "organization.view"] },
  { prefix: "/support", anyOf: ["inbox.view_assigned", "organization.view"] },
];

export function canAccessRoute(user: RbacUser | null | undefined, pathname: string): boolean {
  if (!user) return false;
  const wr = getWorkspaceRole(user);
  if (wr === "SUPERADMIN") return true;

  // Agents cannot access /team management or org-only routes
  if (wr === "AGENT" && pathname.startsWith("/team")) {
    return false;
  }

  const rule = ROUTE_PERMISSION_RULES.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
  if (!rule) return true;

  return rule.anyOf.some((p) => hasPermission(user, p));
}
