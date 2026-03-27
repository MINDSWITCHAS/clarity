import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { AppHeader } from "@/components/app-header";
import {
  Zap,
  Users,
  Shield,
  ChevronDown,
  Loader2,
  Search,
  ArrowLeft,
} from "lucide-react";

interface AdminUser {
  id: number;
  email: string;
  role: string;
  tier: string;
  generationsUsed: number;
  createdAt: string;
  subscriptionStatus: string | null;
  subscriptionPlan: string | null;
  promoCode: string | null;
  promoUnlocked: boolean;
  emailVerified: boolean;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const { locale } = useI18n();
  const [, navigate] = useLocation();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [updatingRole, setUpdatingRole] = useState<number | null>(null);

  const isDA = locale === "da";

  const fetchUsers = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/users", { credentials: "include" });
      if (r.status === 403) {
        navigate("/app");
        return;
      }
      if (!r.ok) throw new Error("Failed to fetch users");
      const data = await r.json();
      setUsers(data.users ?? []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (!user || user.role !== "admin") {
      navigate("/app");
      return;
    }
    fetchUsers();
  }, [user, navigate, fetchUsers]);

  const handleRoleChange = async (userId: number, newRole: string) => {
    setUpdatingRole(userId);
    try {
      const r = await fetch(`/api/admin/users/${userId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
        credentials: "include",
      });
      if (!r.ok) throw new Error("Failed to update role");
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUpdatingRole(null);
    }
  };

  const filtered = users.filter(
    (u) =>
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.role.toLowerCase().includes(search.toLowerCase()) ||
      u.tier.toLowerCase().includes(search.toLowerCase())
  );

  const tierBadge = (tier: string) => {
    const colors: Record<string, string> = {
      pro: "bg-green-100 text-green-700",
      promo: "bg-indigo-100 text-indigo-700",
      trial: "bg-blue-100 text-blue-700",
      limited: "bg-amber-100 text-amber-700",
      locked: "bg-red-100 text-red-700",
    };
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide ${colors[tier] ?? "bg-gray-100 text-gray-600"}`}
      >
        {tier}
      </span>
    );
  };

  const roleBadge = (role: string) => {
    if (role === "admin") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-purple-100 text-purple-700">
          <Shield className="w-3 h-3" />
          Admin
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-gray-100 text-gray-600">
        User
      </span>
    );
  };

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString(isDA ? "da-DK" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  if (loading) {
    return (
      <div className="h-screen bg-background flex flex-col">
        <AppHeader />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      <AppHeader />
      <div className="flex-1 overflow-auto">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="flex items-center gap-3 mb-6">
            <button
              onClick={() => navigate("/app")}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                <Shield className="w-4 h-4 text-purple-600" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-foreground">
                  {isDA ? "Admin Dashboard" : "Admin Dashboard"}
                </h1>
                <p className="text-xs text-muted-foreground">
                  {isDA ? "Administrer brugere og roller" : "Manage users and roles"}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-1">
                <Users className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {isDA ? "Brugere i alt" : "Total Users"}
                </span>
              </div>
              <p className="text-2xl font-bold text-foreground">{users.length}</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-1">
                <Shield className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {isDA ? "Admins" : "Admins"}
                </span>
              </div>
              <p className="text-2xl font-bold text-foreground">
                {users.filter((u) => u.role === "admin").length}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-1">
                <Zap className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {isDA ? "Pro-brugere" : "Pro Users"}
                </span>
              </div>
              <p className="text-2xl font-bold text-foreground">
                {users.filter((u) => u.tier === "pro").length}
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 mb-6">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="p-4 border-b border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-foreground">
                {isDA ? "Alle brugere" : "All Users"} ({filtered.length})
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder={isDA ? "Søg brugere..." : "Search users..."}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                      {isDA ? "Bruger" : "User"}
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                      {isDA ? "Rolle" : "Role"}
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                      {isDA ? "Niveau" : "Tier"}
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide hidden sm:table-cell">
                      {isDA ? "Generationer" : "Generations"}
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide hidden md:table-cell">
                      {isDA ? "Abonnement" : "Subscription"}
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide hidden lg:table-cell">
                      {isDA ? "Oprettet" : "Created"}
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                      {isDA ? "Handlinger" : "Actions"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u) => (
                    <tr
                      key={u.id}
                      className="border-b border-border/50 hover:bg-muted/20 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium text-foreground text-sm truncate max-w-[200px]">
                            {u.email}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            ID: {u.id}
                            {!u.emailVerified && (
                              <span className="ml-1.5 text-amber-600">
                                ({isDA ? "ikke verificeret" : "unverified"})
                              </span>
                            )}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3">{roleBadge(u.role)}</td>
                      <td className="px-4 py-3">{tierBadge(u.tier)}</td>
                      <td className="px-4 py-3 hidden sm:table-cell">
                        <span className="text-foreground font-medium tabular-nums">
                          {u.generationsUsed}
                        </span>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <span className="text-muted-foreground text-xs">
                          {u.subscriptionStatus
                            ? `${u.subscriptionStatus}${u.subscriptionPlan ? ` (${u.subscriptionPlan})` : ""}`
                            : isDA
                              ? "Ingen"
                              : "None"}
                        </span>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        <span className="text-muted-foreground text-xs">
                          {formatDate(u.createdAt)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="relative inline-block">
                          {updatingRole === u.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                          ) : (
                            <div className="relative">
                              <select
                                value={u.role}
                                onChange={(e) => handleRoleChange(u.id, e.target.value)}
                                disabled={u.id === user?.id}
                                className="appearance-none bg-background border border-border rounded-lg pl-3 pr-7 py-1.5 text-xs font-medium text-foreground cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <option value="user">User</option>
                                <option value="admin">Admin</option>
                              </select>
                              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" />
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-muted-foreground text-sm"
                      >
                        {search
                          ? isDA
                            ? "Ingen brugere fundet"
                            : "No users found"
                          : isDA
                            ? "Ingen brugere endnu"
                            : "No users yet"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
