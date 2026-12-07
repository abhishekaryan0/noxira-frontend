import { apiRequest, API_BASE_URL, getStoredAccessToken } from "./api-client";

export interface PlanFeatureItem {
  featureKey: string;
  enabled: boolean;
}

export interface PlanLimitItem {
  limitKey: string;
  limitValue: number | null;
  isUnlimited: boolean;
  resetPeriod?: string | null;
}

export interface PlanVersionDto {
  id: string;
  version: number;
  monthlyPrice: number;
  annualPrice: number;
  billingInterval: "MONTHLY" | "ANNUAL" | "CUSTOM";
  overagePolicy?: "BLOCK" | "ALLOW_WITH_OVERAGE" | "NOTIFY_ONLY";
  additionalSeatPrice?: number | null;
  additionalChannelPrice?: number | null;
  addOnEligible?: boolean;
  features: PlanFeatureItem[];
  limits: PlanLimitItem[];
}

export interface PlanDto {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  visibility: "PUBLIC" | "PRIVATE";
  isFeatured: boolean;
  isEnterprise: boolean;
  displayOrder: number;
  currency: string;
  trialDays: number;
  gracePeriodDays?: number;
  activeSubscribers?: number;
  totalVersions?: number;
  createdAt?: string;
  currentVersion: PlanVersionDto | null;
}

export interface AddOnDto {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  pricingModel: "FLAT" | "PER_UNIT" | "TIERED";
  price: number;
  currency: string;
  billingInterval: "MONTHLY" | "ANNUAL" | "CUSTOM";
  supportsQuantity: boolean;
  maxQuantity?: number | null;
  isActive: boolean;
  eligiblePlanKeys: string[];
  entitlementType: "FEATURE" | "LIMIT";
  entitlementKey: string;
  entitlementValue?: number | null;
}

export interface UsageMetric {
  limitKey: string;
  used: number;
  limit: number | null;
  isUnlimited: boolean;
  remaining: number | null;
}

export const billingApi = {
  // Public
  listPublicPlans: () => apiRequest<PlanDto[]>("/public/plans"),
  listPublicAddOns: () => apiRequest<AddOnDto[]>("/public/add-ons"),

  // Workspace Subscription & Billing
  getWorkspaceOverview: () => apiRequest<any>("/subscription/overview"),
  getEntitlements: () => apiRequest<any>("/subscription/entitlements"),
  initiateSubscription: (payload: {
    planKey: string;
    billingInterval: "MONTHLY" | "ANNUAL";
    startTrial?: boolean;
    idempotencyKey?: string;
  }) =>
    apiRequest<any>("/subscription/initiate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  verifyPayment: (payload: {
    paymentId?: string;
    gatewayOrderId: string;
    gatewayPaymentId: string;
    gatewaySignature: string;
  }) =>
    apiRequest<any>("/subscription/verify-payment", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getPaymentQuote: (payload: {
    purpose: "SUBSCRIPTION" | "PLAN_UPGRADE" | "ADDON_PURCHASE" | "WALLET_RECHARGE" | "INVOICE_PAYMENT";
    planKey?: string;
    targetPlanKey?: string;
    billingInterval?: "MONTHLY" | "ANNUAL";
    startTrial?: boolean;
    addOnKey?: string;
    quantity?: number;
    amount?: number;
    invoiceId?: string;
  }) =>
    apiRequest<any>("/payments/quote", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createPaymentOrder: (payload: {
    purpose: "SUBSCRIPTION" | "PLAN_UPGRADE" | "ADDON_PURCHASE" | "WALLET_RECHARGE" | "INVOICE_PAYMENT";
    planKey?: string;
    targetPlanKey?: string;
    billingInterval?: "MONTHLY" | "ANNUAL";
    startTrial?: boolean;
    addOnKey?: string;
    quantity?: number;
    amount?: number;
    invoiceId?: string;
    idempotencyKey?: string;
  }) =>
    apiRequest<any>("/payments/create-order", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  verifyRazorpayPayment: (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    paymentId?: string;
  }) =>
    apiRequest<any>("/payments/verify", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  upgradeSubscription: (payload: {
    targetPlanKey: string;
    billingInterval?: "MONTHLY" | "ANNUAL";
    immediate?: boolean;
  }) =>
    apiRequest<any>("/subscription/upgrade", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  downgradeSubscription: (payload: {
    targetPlanKey: string;
    billingInterval?: "MONTHLY" | "ANNUAL";
    confirmed?: boolean;
  }) =>
    apiRequest<any>("/subscription/downgrade", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  cancelSubscription: (payload: { reason?: string }) =>
    apiRequest<any>("/subscription/cancel", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  purchaseAddOn: (payload: { addOnKey: string; quantity?: number }) =>
    apiRequest<any>("/subscription/add-ons", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getUsageDashboard: (from?: string, to?: string) => {
    const qs = new URLSearchParams();
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    const q = qs.toString();
    return apiRequest<any>(`/subscription/usage${q ? `?${q}` : ""}`);
  },
  getWallet: () => apiRequest<any>("/subscription/wallet"),
  updateWalletSettings: (payload: Record<string, unknown>) =>
    apiRequest<any>("/subscription/wallet/settings", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  initiateWalletRecharge: (amount: number) =>
    apiRequest<any>("/subscription/wallet/recharge", {
      method: "POST",
      body: JSON.stringify({ amount }),
    }),
  listPaymentMethods: () => apiRequest<any[]>("/subscription/payment-methods"),
  upsertBillingAddress: (payload: Record<string, unknown>) =>
    apiRequest<any>("/subscription/billing-address", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  async downloadInvoicePdf(invoiceId: string, invoiceNumber: string) {
    const token = getStoredAccessToken();
    const res = await fetch(`${API_BASE_URL}/subscription/invoices/${invoiceId}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
    if (!res.ok) throw new Error("Failed to download invoice PDF");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${invoiceNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Superadmin
  adminListPlans: () => apiRequest<PlanDto[]>("/admin/billing/plans"),
  adminGetPlanDetail: (id: string) => apiRequest<any>(`/admin/billing/plans/${id}`),
  adminCreatePlan: (payload: any) =>
    apiRequest<any>("/admin/billing/plans", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminUpdatePlan: (id: string, payload: any) =>
    apiRequest<any>(`/admin/billing/plans/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  adminDuplicatePlan: (id: string, key: string, name: string) =>
    apiRequest<any>(`/admin/billing/plans/${id}/duplicate`, {
      method: "POST",
      body: JSON.stringify({ key, name }),
    }),
  adminSetPlanStatus: (id: string, status: "DRAFT" | "ACTIVE" | "ARCHIVED") =>
    apiRequest<any>(`/admin/billing/plans/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  adminDeletePlan: (id: string) =>
    apiRequest<any>(`/admin/billing/plans/${id}`, { method: "DELETE" }),
  adminListAddOns: () => apiRequest<AddOnDto[]>("/admin/billing/add-ons"),
  adminCreateAddOn: (payload: any) =>
    apiRequest<any>("/admin/billing/add-ons", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminUpdateAddOn: (id: string, payload: any) =>
    apiRequest<any>(`/admin/billing/add-ons/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  adminGetOverview: () => apiRequest<any>("/admin/billing/overview"),
  adminGetCustomers: () => apiRequest<any[]>("/admin/billing/customers"),
  adminGetProviderCosts: () => apiRequest<any[]>("/admin/billing/provider-costs"),
  adminAssignCustomerPlan: (customerId: string, payload: any) =>
    apiRequest<any>(`/admin/billing/customers/${customerId}/assign-plan`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminSetCustomerStatus: (customerId: string, action: "SUSPEND" | "REACTIVATE", reason: string) =>
    apiRequest<any>(`/admin/billing/customers/${customerId}/status`, {
      method: "POST",
      body: JSON.stringify({ action, reason }),
    }),
  adminListCustomerOverrides: (customerId: string) =>
    apiRequest<any[]>(`/admin/billing/customers/${customerId}/overrides`),
  adminSetCustomerOverride: (customerId: string, payload: any) =>
    apiRequest<any>(`/admin/billing/customers/${customerId}/overrides`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminWalletAdjustment: (customerId: string, payload: any) =>
    apiRequest<any>(`/admin/billing/customers/${customerId}/wallet-adjustment`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminListTaxConfigs: () => apiRequest<any[]>("/admin/billing/tax-configs"),
  adminListUsagePricing: () => apiRequest<any[]>("/admin/billing/usage-pricing"),
  adminCreateUsagePricing: (payload: any) =>
    apiRequest<any>("/admin/billing/usage-pricing", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminUpdateUsagePricing: (id: string, payload: any) =>
    apiRequest<any>(`/admin/billing/usage-pricing/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  adminRunLifecycleJobs: () =>
    apiRequest<any>("/admin/billing/run-lifecycle-jobs", { method: "POST" }),
  adminGetDashboardMetrics: (from?: string, to?: string) => {
    const qs = new URLSearchParams();
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    const q = qs.toString();
    return apiRequest<any>(`/admin/billing/dashboard-metrics${q ? `?${q}` : ""}`);
  },
  adminGetCustomerDetail: (customerId: string) =>
    apiRequest<any>(`/admin/billing/customers/${customerId}/detail`),
  adminExtendTrial: (customerId: string, extraDays: number, reason: string) =>
    apiRequest<any>(`/admin/billing/customers/${customerId}/extend-trial`, {
      method: "POST",
      body: JSON.stringify({ extraDays, reason }),
    }),
  adminGetPaymentsAndInvoices: (status?: string) =>
    apiRequest<any>(`/admin/billing/payments-invoices${status ? `?status=${encodeURIComponent(status)}` : ""}`),
  adminReconcilePayment: (paymentId: string) =>
    apiRequest<any>(`/admin/billing/payments/${paymentId}/reconcile`, {
      method: "POST",
    }),
  adminRefundPayment: (paymentId: string, payload?: { amount?: number; reason?: string }) =>
    apiRequest<any>(`/admin/billing/payments/${paymentId}/refund`, {
      method: "POST",
      body: JSON.stringify(payload || {}),
    }),
  adminGetAuditLogs: (action?: string, customerId?: string) => {
    const qs = new URLSearchParams();
    if (action) qs.set("action", action);
    if (customerId) qs.set("customerId", customerId);
    const q = qs.toString();
    return apiRequest<any[]>(`/admin/billing/audit-logs${q ? `?${q}` : ""}`);
  },
  adminGetSettings: () => apiRequest<any>("/admin/billing/settings"),
  adminUpdateSettings: (payload: any) =>
    apiRequest<any>("/admin/billing/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
};
