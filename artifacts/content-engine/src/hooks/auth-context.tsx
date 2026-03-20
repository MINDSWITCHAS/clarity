import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";

export type UserTier = "trial" | "limited" | "locked" | "promo" | "pro";
export type SubscriptionStatus = "pro_active" | "pro_past_due" | "pro_canceled";
export type SubscriptionPlan = "monthly" | "annual";

export interface AuthUser {
  id: number;
  email: string;
  createdAt?: string;
  generationsUsed: number;
  tier: UserTier;
  promoDiscount: number;
  promoUnlocked: boolean;
  promoCode: string | null;
  subscriptionStatus: SubscriptionStatus | null;
  subscriptionPlan: SubscriptionPlan | null;
}

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string) => Promise<void>;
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    fetchMe()
      .then((u) => { if (u) setUser(u); })
      .finally(() => setIsLoading(false));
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
    if (!r.ok) throw new Error(data.error ?? "Login failed");
    setUser(data.user ?? null);
    queryClient.invalidateQueries();
    await refreshUsage();
  };

  const signup = async (email: string, password: string) => {
    const r = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      credentials: "include",
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error ?? "Signup failed");
    setUser(data.user ?? null);
    queryClient.invalidateQueries();
    await refreshUsage();
  };

  const logout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    setUser(null);
    queryClient.clear();
    localStorage.removeItem("ce-active-project");
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, logout, refreshUsage }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
