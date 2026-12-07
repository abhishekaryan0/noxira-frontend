"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { apiClient, getStoredAccessToken, setStoredAccessToken } from "./api-client";
import {
  getAdminSession,
  getClientSession,
  logoutAdmin,
  logoutClient,
  saveBackendSession,
} from "./auth";
import { useToast } from "@/components/ui/ToastContext";

export interface AuthUserState {
  id: string;
  email: string;
  name: string;
  role: "SUPER_ADMIN" | "ADMIN" | "CLIENT" | "AGENCY";
  workspaceRole?: "SUPERADMIN" | "CLIENT_OWNER" | "MANAGER" | "AGENT";
  permissions?: string[];
  teamMemberId?: string;
  teamId?: string;
  avatar?: string;
  customerId?: string;
  businessName?: string;
  organization?: {
    name: string;
    industry?: string | null;
    status?: string | null;
    teamName?: string | null;
  };
}

interface AuthContextValue {
  user: AuthUserState | null;
  isAuthLoading: boolean;
  isAuthenticated: boolean;
  setAuthenticatedUser: (user: AuthUserState, accessToken: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const PUBLIC_PATHS = ["/", "/login", "/admin/login", "/register", "/forgot-password"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  const [user, setUser] = useState<AuthUserState | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const initializedRef = useRef(false);

  const clearAuthState = useCallback(() => {
    setStoredAccessToken(null);
    setUser(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("smsunmukt_admin_session");
      localStorage.removeItem("smsunmukt_client_session");
      localStorage.removeItem("smsunmukt_impersonation");
    }
  }, []);

  // Verify session ONCE on initial application mount
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const initAuth = async () => {
      const token = getStoredAccessToken();
      const storedAdmin = getAdminSession();
      const storedClient = getClientSession();

      if (!token && !storedAdmin && !storedClient) {
        setIsAuthLoading(false);
        return;
      }

      const res = await apiClient.me();
      if (res.success && res.data) {
        setUser({
          id: res.data.id,
          email: res.data.email,
          name: res.data.name,
          role: res.data.role,
          workspaceRole: res.data.workspaceRole,
          permissions: res.data.permissions,
          teamMemberId: res.data.teamMemberId,
          teamId: res.data.teamId,
          avatar: res.data.avatar,
          customerId: res.data.customerId,
          businessName: res.data.businessName,
        });
      } else if (res.status === 401 || res.status === 403) {
        clearAuthState();
      } else if (storedAdmin || storedClient) {
        // Keep session on transient network error; do not log out unexpectedly
        const fallback = storedAdmin || storedClient!;
        setUser({
          id: fallback.id,
          email: fallback.email,
          name: fallback.name,
          role: fallback.role === "super_admin" ? "SUPER_ADMIN" : "CLIENT",
          avatar: fallback.avatar,
          customerId: fallback.role === "client" ? fallback.id : undefined,
          businessName: fallback.businessName,
        });
      }

      setIsAuthLoading(false);
    };

    initAuth();
  }, [clearAuthState]);

  // Listen for genuine session expiration events from api-client
  useEffect(() => {
    const handleExpired = () => {
      clearAuthState();
      if (!PUBLIC_PATHS.includes(pathname || "/")) {
        toast({
          title: "Session Expired",
          message: "Your session has expired. Please sign in again.",
          type: "error",
        });
        router.replace("/");
      }
    };

    window.addEventListener("smsunmukt_session_expired", handleExpired);
    return () => window.removeEventListener("smsunmukt_session_expired", handleExpired);
  }, [clearAuthState, pathname, router, toast]);

  const setAuthenticatedUser = useCallback((authUser: AuthUserState, accessToken: string) => {
    saveBackendSession(authUser, accessToken);
    setUser(authUser);
    setIsAuthLoading(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("smsunmukt_auth_changed"));
    }
  }, []);

  const logout = useCallback(() => {
    if (user?.role === "SUPER_ADMIN" || user?.role === "ADMIN") {
      logoutAdmin();
    } else {
      logoutClient();
    }
    clearAuthState();
    router.replace("/");
  }, [clearAuthState, router, user?.role]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthLoading,
        isAuthenticated: Boolean(user),
        setAuthenticatedUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
