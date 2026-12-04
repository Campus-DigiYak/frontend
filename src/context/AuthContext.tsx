"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  apiClient,
  clearTokens,
  emitToast,
  getAccessToken,
  getDemoRole,
  isDemoMode,
  setDemoMode as persistDemoMode,
  setDemoRole,
} from "@/lib/api-client";
import type { LoginRequest, RegisterRequest, UserProfile, UserRole } from "@/types/digiyak";

const ACTIVE_ROLE_KEY = "digiyak_active_role";

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  activeRole: UserRole;
  demoMode: boolean;
  setActiveRole: (role: UserRole) => void;
  enableDemoMode: (role?: UserRole) => Promise<void>;
  disableDemoMode: () => void;
  login: (payload: LoginRequest) => Promise<UserProfile | null>;
  register: (payload: RegisterRequest) => Promise<UserProfile | null>;
  logout: () => void;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeRole, setActiveRoleState] = useState<UserRole>("CUSTOMER");
  const [demoMode, setDemoModeState] = useState<boolean>(false);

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
    const inDemo = isDemoMode();
    if (!hasToken && !inDemo) {
      setUser(null);
      setIsLoading(false);
      return null;
    }

    try {
      const profile = await apiClient.getMe(true);
      setUser(profile);
      resolveInitialRole(profile);
      return profile;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [resolveInitialRole]);

  useEffect(() => {
    let active = true;
    const hasToken = Boolean(getAccessToken());
    const inDemo = isDemoMode();
    if (!hasToken && !inDemo) {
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
        setDemoModeState(inDemo);
        setUser(profile);
        resolveInitialRole(profile);
      })
      .catch(() => {
        if (active) setUser(null);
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
      setActiveRoleState(role);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(ACTIVE_ROLE_KEY, role);
      }
      if (isDemoMode()) {
        setDemoRole(role);
      }
      if (user && !user.roles.includes(role)) {
        emitToast({
          level: "info",
          message: `Switched view to ${role.replace(/_/g, " ")}`,
        });
      }
    },
    [user]
  );

  const enableDemoMode = useCallback(
    async (role: UserRole = getDemoRole()) => {
      persistDemoMode(true);
      setDemoModeState(true);
      setDemoRole(role);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(ACTIVE_ROLE_KEY, role);
      }
      setActiveRoleState(role);
      const profile = await apiClient.getMe(true);
      setUser(profile);
      emitToast({
        level: "info",
        title: "Demo Mode Active",
        message: `Signed in as ${profile.full_name} (${role.replace(/_/g, " ")})`,
      });
    },
    []
  );

  const disableDemoMode = useCallback(() => {
    persistDemoMode(false);
    setDemoModeState(false);
    clearTokens();
    setUser(null);
  }, []);

  const login = useCallback(
    async (payload: LoginRequest): Promise<UserProfile | null> => {
      setIsLoading(true);
      try {
        const tokens = await apiClient.login(payload);
        if (typeof window !== "undefined") {
          window.localStorage.setItem("digiyak_access_token", tokens.access_token);
          window.localStorage.setItem("digiyak_refresh_token", tokens.refresh_token);
        }
        setDemoModeState(isDemoMode());
        const profile = await apiClient.getMe(true);
        setUser(profile);
        resolveInitialRole(profile);
        emitToast({ level: "success", message: `Welcome back, ${profile.full_name}` });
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
      try {
        const tokens = await apiClient.register(payload);
        if (typeof window !== "undefined") {
          window.localStorage.setItem("digiyak_access_token", tokens.access_token);
          window.localStorage.setItem("digiyak_refresh_token", tokens.refresh_token);
          window.localStorage.setItem(ACTIVE_ROLE_KEY, payload.role);
        }
        setDemoModeState(isDemoMode());
        setActiveRoleState(payload.role);
        const profile = await apiClient.getMe(true);
        setUser(profile);
        emitToast({ level: "success", message: "Account created! Welcome to Digiyak." });
        return profile;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const logout = useCallback(() => {
    clearTokens();
    persistDemoMode(false);
    setDemoModeState(false);
    setUser(null);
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
      activeRole,
      demoMode,
      setActiveRole,
      enableDemoMode,
      disableDemoMode,
      login,
      register,
      logout,
      refreshProfile,
    }),
    [
      user,
      isLoading,
      activeRole,
      demoMode,
      setActiveRole,
      enableDemoMode,
      disableDemoMode,
      login,
      register,
      logout,
      refreshProfile,
    ]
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
