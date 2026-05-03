import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";

export type UserTier = "trial" | "limited" | "locked" | "promo" | "pro";
export type SubscriptionStatus = "pro_active" | "pro_past_due" | "pro_canceled";
export type SubscriptionPlan = "monthly" | "annual";

export type UserRole = "admin" | "user";

export interface AuthUser {
  id: number;
  email: string;
  createdAt?: string;
  generationsUsed: number;
  tier: UserTier;
  role: UserRole;
  promoDiscount: number;
  promoUnlocked: boolean;
  promoCode: string | null;
  bonusGenerations: number;
  subscriptionStatus: SubscriptionStatus | null;
  subscriptionPlan: SubscriptionPlan | null;
  subscriptionCurrentPeriodEnd: string | null;
}

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  generationLimitsEnabled: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, locale?: string) => Promise<{ requiresVerification: boolean }>;
  logout: () => Promise<void>;
  refreshUsage: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchMe(): Promise<AuthUser | null> {
  try {
    const r = await fetch("/api/auth/me", { credentials: "include" });
    if (!r.ok) return null;
    const data = await r.json();
    return data?.user ?? null;
  } catch {
    return null;
  }
}

async function fetchGenerationLimits(): Promise<boolean> {
  try {
    const r = await fetch("/api/settings/generation-limits", { credentials: "include" });
    if (!r.ok) return true;
    const data = await r.json();
    return data?.enabled !== false;
  } catch {
    return true;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [, navigate] = useLocation();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [generationLimitsEnabled, setGenerationLimitsEnabled] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    let cancelled = false;
    fetchMe()
      .then((u) => {
        if (!cancelled && u) setUser(u);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    fetchGenerationLimits().then((limitsEnabled) => {
      if (!cancelled) setGenerationLimitsEnabled(limitsEnabled);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshUsage = async () => {
    const u = await fetchMe();
    if (u) setUser(u);
  };

  const login = async (email: string, password: string) => {
    const r = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      credentials: "include",
    });
    const data = await r.json();
    if (!r.ok) {
      const err = new Error(data.error ?? "Login failed") as Error & { code?: string };
      if (data.code) err.code = data.code;
      throw err;
    }
    queryClient.invalidateQueries();
    const [fullUser, limitsEnabled] = await Promise.all([fetchMe(), fetchGenerationLimits()]);
    if (fullUser) setUser(fullUser);
    setGenerationLimitsEnabled(limitsEnabled);
  };

  const signup = async (email: string, password: string, locale?: string): Promise<{ requiresVerification: boolean }> => {
    const r = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, locale }),
      credentials: "include",
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error ?? "Signup failed");
    if (data.requiresVerification) {
      return { requiresVerification: true };
    }
    // Legacy path: immediate login (no verification required)
    if (data.user) {
      setUser(data.user);
      queryClient.invalidateQueries();
      await refreshUsage();
    }
    return { requiresVerification: false };
  };

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    setUser(null);
    queryClient.clear();
    localStorage.removeItem("ce-active-project");
    localStorage.removeItem("clarity:spokenLang");
    navigate("/auth");
  }, [navigate, queryClient]);

  return (
    <AuthContext.Provider value={{ user, isLoading, generationLimitsEnabled, login, signup, logout, refreshUsage }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
