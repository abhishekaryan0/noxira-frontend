import { UserSession, Customer } from "@/types";
import { apiClient, setStoredAccessToken } from "./api-client";

const ADMIN_STORAGE_KEY = "smsunmukt_admin_session";
const CLIENT_STORAGE_KEY = "smsunmukt_client_session";
const IMPERSONATION_KEY = "smsunmukt_impersonation";

export function saveBackendSession(user: {
  id: string;
  email: string;
  name: string;
  role: "SUPER_ADMIN" | "ADMIN" | "CLIENT" | "AGENCY";
  avatar?: string;
  customerId?: string;
  businessName?: string;
}, accessToken: string): UserSession {
  setStoredAccessToken(accessToken);
  const isAdmin = user.role === "SUPER_ADMIN" || user.role === "ADMIN";
  const session: UserSession = {
    id: isAdmin ? user.id : user.customerId || user.id,
    email: user.email,
    name: user.name,
    role: isAdmin ? "super_admin" : "client",
    businessName: user.businessName || (isAdmin ? "Noxira Control Plane" : user.name),
    avatar: user.avatar,
    token: accessToken,
  };

  if (typeof window !== "undefined") {
    if (isAdmin) {
      localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(session));
      localStorage.removeItem(CLIENT_STORAGE_KEY);
    } else {
      localStorage.setItem(CLIENT_STORAGE_KEY, JSON.stringify(session));
      localStorage.removeItem(ADMIN_STORAGE_KEY);
    }
    localStorage.removeItem(IMPERSONATION_KEY);
  }
  return session;
}

export function getAdminSession(): UserSession | null {
  if (typeof window === "undefined") return null;
  try {
    const item = localStorage.getItem(ADMIN_STORAGE_KEY);
    return item ? JSON.parse(item) : null;
  } catch {
    return null;
  }
}

export function getClientSession(): UserSession | null {
  if (typeof window === "undefined") return null;
  try {
    const item = localStorage.getItem(CLIENT_STORAGE_KEY);
    return item ? JSON.parse(item) : null;
  } catch {
    return null;
  }
}

export function logoutAdmin(): void {
  setStoredAccessToken(null);
  if (typeof window !== "undefined") {
    localStorage.removeItem(ADMIN_STORAGE_KEY);
    localStorage.removeItem(IMPERSONATION_KEY);
  }
  apiClient.logout().catch(() => {});
}

export function logoutClient(): void {
  setStoredAccessToken(null);
  if (typeof window !== "undefined") {
    localStorage.removeItem(CLIENT_STORAGE_KEY);
    localStorage.removeItem(IMPERSONATION_KEY);
  }
  apiClient.logout().catch(() => {});
}

export function impersonateCustomer(customer: Customer): UserSession {
  const adminSession = getAdminSession();
  const impSession: UserSession = {
    id: customer.id,
    email: customer.email,
    name: customer.ownerName,
    role: "client",
    businessName: customer.businessName,
    category: customer.businessCategory,
    phone: customer.mobile,
    isImpersonated: true,
    impersonatedBy: adminSession?.email || "admin",
  };
  if (typeof window !== "undefined") {
    localStorage.setItem(CLIENT_STORAGE_KEY, JSON.stringify(impSession));
    localStorage.setItem(IMPERSONATION_KEY, JSON.stringify({ active: true, customerId: customer.id }));
  }
  return impSession;
}

export function stopImpersonation(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(IMPERSONATION_KEY);
    localStorage.removeItem(CLIENT_STORAGE_KEY);
  }
}

export function getImpersonationState(): { active: boolean; customerId?: string } {
  if (typeof window === "undefined") return { active: false };
  try {
    const item = localStorage.getItem(IMPERSONATION_KEY);
    return item ? JSON.parse(item) : { active: false };
  } catch {
    return { active: false };
  }
}
