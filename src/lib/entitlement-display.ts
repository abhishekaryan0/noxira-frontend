export const HIDDEN_ENTITLEMENT_KEYS = new Set<string>([
  "ai.credits.monthly",
  "api.requests.monthly",
  "api.access",
  "ai.assistant",
  "ai.advanced",
  "automation.active.max",
  "automation.executions.monthly",
  "automation.enabled",
]);

const ENTITLEMENT_LABELS: Record<string, string> = {
  "automation.active.max": "Active Automations",
  "automation.executions.monthly": "Monthly Automation Executions",
  "broadcast_recipients.monthly": "Monthly Broadcast Recipients",
  "broadcasts.monthly": "Monthly Broadcast Campaigns",
  "seats.max": "Team Members",
  "contacts.max": "Contacts Allowance",
  "channels.whatsapp.max": "WhatsApp Numbers",
  "channels.instagram.max": "Instagram Accounts",
  "channels.facebook.max": "Facebook Pages",
  "channels.telegram.max": "Telegram Channels",
  "channels.telegram.bot.max": "Telegram Bots",
  "channels.telegram.personal.max": "Telegram Personal Accounts",
  "channels.telegram.bot": "Telegram Bots",
  "channels.telegram.personal": "Telegram Personal Accounts",
  "widgets.max": "Website Live Chat Widgets",
  "storage.bytes.max": "Media Storage",
  "inbox.enabled": "Unified Inbox",
  "team.assignment": "Team Assignment",
  "analytics.advanced": "Advanced Analytics",
  "team.custom_roles": "Custom Roles",
  "audit_logs.advanced": "Advanced Audit Logs",
  "support.priority": "Priority Support",
};

const MONTHLY_ENTITLEMENT_KEYS = new Set<string>([
  "automation.executions.monthly",
  "broadcast_recipients.monthly",
  "broadcasts.monthly",
]);

const SANITIZED_PLAN_DESCRIPTIONS: Record<string, string> = {
  professional:
    "Advanced routing, analytics, and team collaboration tools for established brands.",
  business:
    "High-capacity omnichannel operations with custom roles, audit logs, and priority SLA.",
};

export function isCustomerVisibleEntitlementKey(key: string): boolean {
  if (!key) return false;
  const normalized = key.trim().toLowerCase();
  if (HIDDEN_ENTITLEMENT_KEYS.has(normalized)) return false;
  if (
    normalized.startsWith("ai.") ||
    normalized.startsWith("api.") ||
    normalized.startsWith("automation.")
  ) {
    return false;
  }
  return true;
}

export function getEntitlementLabel(key: string): string {
  const normalized = key.trim().toLowerCase();
  if (ENTITLEMENT_LABELS[normalized]) {
    return ENTITLEMENT_LABELS[normalized];
  }

  // Safe human-readable fallback for unknown future keys without exposing raw dot/underscore identifiers
  const cleaned = normalized
    .replace(/\.max$/, "")
    .replace(/\.monthly$/, "")
    .replace(/[._-]+/g, " ")
    .trim();

  if (!cleaned) return "Workspace Allowance";

  return cleaned
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatIndianNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

export interface EntitlementValueInput {
  limitValue?: number | null;
  isUnlimited?: boolean | null;
}

export function formatEntitlementValue(
  key: string,
  input?: EntitlementValueInput | null
): string {
  if (!input) return "—";
  if (input.isUnlimited) return "Unlimited";
  if (input.limitValue === null || input.limitValue === undefined || Number.isNaN(input.limitValue)) {
    return "—";
  }

  const value = Number(input.limitValue);
  if (value <= 0) {
    return "Not included";
  }

  const normalized = key.trim().toLowerCase();
  const formatted = formatIndianNumber(value);

  if (normalized === "automation.active.max") {
    return `${formatted} active ${value === 1 ? "automation" : "automations"}`;
  }

  if (MONTHLY_ENTITLEMENT_KEYS.has(normalized) || normalized.endsWith(".monthly")) {
    return `${formatted}/month`;
  }

  return formatted;
}

export function sanitizeCustomerPlanDescription(
  planKey?: string | null,
  rawDescription?: string | null
): string {
  const normalizedKey = (planKey || "").trim().toLowerCase();
  const desc = (rawDescription || "").trim();

  if (!desc) {
    return SANITIZED_PLAN_DESCRIPTIONS[normalizedKey] || "";
  }

  const mentionsUnavailable =
    /\bapi\b/i.test(desc) || /\bai\b/i.test(desc) || /\bartificial intelligence\b/i.test(desc);

  if (mentionsUnavailable && SANITIZED_PLAN_DESCRIPTIONS[normalizedKey]) {
    return SANITIZED_PLAN_DESCRIPTIONS[normalizedKey];
  }

  if (mentionsUnavailable) {
    return desc
      .replace(/,?\s*advanced api\b/gi, "")
      .replace(/,?\s*api access\b/gi, "")
      .replace(/,?\s*and ai capabilities\b/gi, "")
      .replace(/,?\s*ai capabilities\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  return desc;
}
