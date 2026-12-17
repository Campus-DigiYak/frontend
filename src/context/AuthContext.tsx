"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  apiClient,
  ApiError,
  clearTokens,
  emitToast,
  getAccessToken,
  setTokens,
} from "@/lib/api-client";
import type { LoginRequest, RegisterRequest, UserProfile, UserRole } from "@/types/digiyak";

const ACTIVE_ROLE_KEY = "digiyak_active_role";

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: ApiError | null;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  login: (payload: LoginRequest) => Promise<UserProfile | null>;
  register: (payload: RegisterRequest) => Promise<UserProfile | null>;
  logout: () => void;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<ApiError | null>(null);
  const [activeRole, setActiveRoleState] = useState<UserRole>("CUSTOMER");

  const resolveInitialRole = useCallback((profile: UserProfile) => {
    const saved =
      typeof window !== "undefined"
        ? (window.localStorage.getItem(ACTIVE_ROLE_KEY) as UserRole | null)
        : null;
    if (saved && profile.roles.includes(saved)) {
      setActiveRoleState(saved);
    } else if (profile.roles.length > 0) {
      setActiveRoleState(profile.roles[0]);
    }
  }, []);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const hasToken = Boolean(getAccessToken());
    if (!hasToken) {
      setUser(null);
      setAuthError(null);
      setIsLoading(false);
      return null;
    }

    try {
      const profile = await apiClient.getMe(true);
      setUser(profile);
      setAuthError(null);
      resolveInitialRole(profile);
      return profile;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearTokens();
        setUser(null);
        setAuthError(null);
      } else if (err instanceof ApiError) {
        setAuthError(err);
      }
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [resolveInitialRole]);

  useEffect(() => {
    let active = true;
    const hasToken = Boolean(getAccessToken());
    if (!hasToken) {
      Promise.resolve().then(() => {
        if (active) setIsLoading(false);
      });
      return () => {
        active = false;
      };
    }

    apiClient
      .getMe(true)
      .then((profile) => {
        if (!active) return;
        setUser(profile);
        setAuthError(null);
        resolveInitialRole(profile);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          clearTokens();
          setUser(null);
        } else if (err instanceof ApiError) {
          setAuthError(err);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [resolveInitialRole]);

  const setActiveRole = useCallback(
    (role: UserRole) => {
      if (user && !user.roles.includes(role)) {
        emitToast({
          level: "warning",
          message: `Role ${role.replace(/_/g, " ")} is not enabled on your account.`,
        });
        return;
      }
      setActiveRoleState(role);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(ACTIVE_ROLE_KEY, role);
      }
    },
    [user]
  );

  const login = useCallback(
    async (payload: LoginRequest): Promise<UserProfile | null> => {
      setIsLoading(true);
      setAuthError(null);
      try {
        const tokens = await apiClient.login(payload);
        setTokens(tokens);
        const profile = tokens.user || (await apiClient.getMe(true));
        setUser(profile);
        resolveInitialRole(profile);
        emitToast({ level: "success", message: `Welcome back, ${profile.fullName}` });
        return profile;
      } finally {
        setIsLoading(false);
      }
    },
    [resolveInitialRole]
  );

  const register = useCallback(
    async (payload: RegisterRequest): Promise<UserProfile | null> => {
      setIsLoading(true);
      setAuthError(null);
      try {
        const tokens = await apiClient.register(payload);
        setTokens(tokens);
        const profile = tokens.user || (await apiClient.getMe(true));
        setUser(profile);
        resolveInitialRole(profile);
        emitToast({ level: "success", message: "Account created! Welcome to DigiYak Ghana." });
        return profile;
      } finally {
        setIsLoading(false);
      }
    },
    [resolveInitialRole]
  );

  const logout = useCallback(() => {
    void apiClient.logout().catch(() => {});
    clearTokens();
    setUser(null);
    setAuthError(null);
    setActiveRoleState("CUSTOMER");
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(ACTIVE_ROLE_KEY);
    }
    emitToast({ level: "info", message: "Signed out" });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      authError,
      activeRole,
      setActiveRole,
      login,
      register,
      logout,
      refreshProfile,
    }),
    [user, isLoading, authError, activeRole, setActiveRole, login, register, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
