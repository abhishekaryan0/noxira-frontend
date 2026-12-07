"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { billingApi } from "./billing-api";
import { useAuth } from "./auth-context";
import { getStoredAccessToken } from "./api-client";

export type FeatureAccessState =
  | "INCLUDED"
  | "LIMITED"
  | "UPGRADE_REQUIRED"
  | "LIMIT_REACHED"
  | "NOT_AVAILABLE";

export interface FeatureEntry {
  enabled: boolean;
  source: "PLAN" | "ADDON" | "OVERRIDE" | "NONE";
  requiredPlan: string | null;
}

export interface LimitEntry {
  limit: number | null;
  isUnlimited: boolean;
  used: number;
  remaining: number | null;
  policy: string;
  resetAt: string | null;
}

export interface EffectiveEntitlements {
  workspace: { id: string; name: string };
  subscription: {
    id: string;
    planKey: string;
    planName: string;
    status: string;
    billingInterval: string;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    trialEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
  features: Record<string, FeatureEntry>;
  limits: Record<string, LimitEntry>;
  activeAddOns: Array<{
    id: string;
    addOnKey: string;
    name: string;
    quantity: number;
    entitlementType: string;
    entitlementKey: string;
    entitlementValue: number | null;
  }>;
  warningThresholds: { info: number; warning: number; critical: number };
}

interface EntitlementContextValue {
  entitlements: EffectiveEntitlements | null;
  loading: boolean;
  refreshEntitlements: () => Promise<void>;
}

const EntitlementContext = createContext<EntitlementContextValue>({
  entitlements: null,
  loading: false,
  refreshEntitlements: async () => {},
});

export function EntitlementProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [entitlements, setEntitlements] = useState<EffectiveEntitlements | null>(null);
  const [loading, setLoading] = useState(false);
  const inflightRef = useRef<Promise<void> | null>(null);

  const refreshEntitlements = useCallback(async () => {
    const token = getStoredAccessToken();
    if (!token || !user || user.role === "SUPER_ADMIN" || user.role === "ADMIN") {
      return;
    }
    if (inflightRef.current) {
      return inflightRef.current;
    }
    const task = (async () => {
      setLoading(true);
      try {
        const res = await billingApi.getEntitlements();
        if (res.success && res.data) {
          setEntitlements(res.data as EffectiveEntitlements);
        }
      } finally {
        setLoading(false);
        inflightRef.current = null;
      }
    })();
    inflightRef.current = task;
    return task;
  }, [user]);

  useEffect(() => {
    void refreshEntitlements();
  }, [refreshEntitlements]);

  return (
    <EntitlementContext.Provider value={{ entitlements, loading, refreshEntitlements }}>
      {children}
    </EntitlementContext.Provider>
  );
}

export function useEntitlements() {
  return useContext(EntitlementContext);
}

export function useSubscription() {
  const { entitlements, loading, refreshEntitlements } = useEntitlements();
  return {
    subscription: entitlements?.subscription || null,
    workspace: entitlements?.workspace || null,
    activeAddOns: entitlements?.activeAddOns || [],
    loading,
    refreshEntitlements,
  };
}

export function useWorkspacePlan() {
  const { subscription } = useSubscription();
  return {
    planKey: subscription?.planKey || null,
    planName: subscription?.planName || null,
    status: subscription?.status || "NONE",
    billingInterval: subscription?.billingInterval || null,
    currentPeriodEnd: subscription?.currentPeriodEnd || null,
    trialEnd: subscription?.trialEnd || null,
    cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd || false,
  };
}

export function useUsageLimit(limitKey: string) {
  const { entitlements } = useEntitlements();
  const entry = entitlements?.limits?.[limitKey];
  const thresholds = entitlements?.warningThresholds || { info: 70, warning: 85, critical: 100 };

  if (!entry) {
    return {
      limit: null as number | null,
      isUnlimited: false,
      used: 0,
      remaining: 0 as number | null,
      pct: 0,
      limitReached: false,
      warningLevel: "none" as "none" | "info" | "warning" | "critical",
      resetAt: null as string | null,
      policy: "BLOCK",
    };
  }

  const pct =
    entry.isUnlimited || !entry.limit || entry.limit <= 0
      ? 0
      : Math.min(100, Math.round((entry.used / entry.limit) * 100));

  const limitReached = !entry.isUnlimited && entry.limit !== null && entry.used >= entry.limit;
  const warningLevel: "none" | "info" | "warning" | "critical" =
    entry.isUnlimited
      ? "none"
      : pct >= thresholds.critical
        ? "critical"
        : pct >= thresholds.warning
          ? "warning"
          : pct >= thresholds.info
            ? "info"
            : "none";

  return {
    limit: entry.limit,
    isUnlimited: entry.isUnlimited,
    used: entry.used,
    remaining: entry.remaining,
    pct,
    limitReached,
    warningLevel,
    resetAt: entry.resetAt,
    policy: entry.policy,
  };
}

export function useFeatureAccess(featureKey: string, associatedLimitKey?: string) {
  const { entitlements, loading } = useEntitlements();
  const limitInfo = useUsageLimit(associatedLimitKey || "");

  // If entitlements haven't loaded yet, default to optimistic loading state
  if (!entitlements) {
    return {
      state: "INCLUDED" as FeatureAccessState,
      enabled: true,
      requiredPlan: null as string | null,
      source: "PLAN" as const,
      loading,
      limitInfo,
    };
  }

  const feature = entitlements.features?.[featureKey];
  if (!feature) {
    return {
      state: "NOT_AVAILABLE" as FeatureAccessState,
      enabled: false,
      requiredPlan: null,
      source: "NONE" as const,
      loading,
      limitInfo,
    };
  }

  if (!feature.enabled) {
    return {
      state: "UPGRADE_REQUIRED" as FeatureAccessState,
      enabled: false,
      requiredPlan: feature.requiredPlan,
      source: feature.source,
      loading,
      limitInfo,
    };
  }

  if (associatedLimitKey && limitInfo.limitReached && limitInfo.policy === "BLOCK") {
    return {
      state: "LIMIT_REACHED" as FeatureAccessState,
      enabled: true,
      requiredPlan: null,
      source: feature.source,
      loading,
      limitInfo,
    };
  }

  if (associatedLimitKey && !limitInfo.isUnlimited) {
    return {
      state: "LIMITED" as FeatureAccessState,
      enabled: true,
      requiredPlan: null,
      source: feature.source,
      loading,
      limitInfo,
    };
  }

  return {
    state: "INCLUDED" as FeatureAccessState,
    enabled: true,
    requiredPlan: null,
    source: feature.source,
    loading,
    limitInfo,
  };
}

export function useCanAccess(featureKey: string): boolean {
  const { enabled } = useFeatureAccess(featureKey);
  return enabled;
}
