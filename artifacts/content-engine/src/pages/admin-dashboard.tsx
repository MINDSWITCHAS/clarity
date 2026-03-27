import { useState, useEffect, useCallback, useMemo } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { AppHeader } from "@/components/app-header";
import {
  Zap,
  Users,
  Shield,
  Loader2,
  Search,
  ArrowLeft,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Settings,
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
  active: boolean;
}

type SortKey = "email" | "role" | "tier" | "generationsUsed" | "createdAt";
type SortDir = "asc" | "desc";

const PAGE_SIZE = 50;

export default function AdminDashboard() {
  const { user } = useAuth();
  const { locale } = useI18n();
  const [, navigate] = useLocation();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<AdminUser | null>(null);
  const [limitsEnabled, setLimitsEnabled] = useState(true);
  const [limitsLoading, setLimitsLoading] = useState(false);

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

  const fetchSettings = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/settings", { credentials: "include" });
      if (r.ok) {
        const data = await r.json();
        setLimitsEnabled(data.settings?.generation_limits_enabled !== "false");
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!user || user.role !== "admin") {
      navigate("/app");
      return;
    }
    fetchUsers();
    fetchSettings();
  }, [user, navigate, fetchUsers, fetchSettings]);

  const handleToggleActive = async (userId: number) => {
    setActionLoading(userId);
    try {
      const r = await fetch(`/api/admin/users/${userId}/toggle-active`, {
        method: "PATCH",
        credentials: "include",
      });
      if (!r.ok) {
        const data = await r.json();
        throw new Error(data.error || "Failed to toggle user");
      }
      const data = await r.json();
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, active: data.active } : u))
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteUser = async (userId: number) => {
    setActionLoading(userId);
    setDeleteConfirm(null);
    try {
      const r = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!r.ok) {
        const data = await r.json();
        throw new Error(data.error || "Failed to delete user");
      }
      setUsers((prev) => prev.filter((u) => u.id !== userId));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleLimits = async () => {
    setLimitsLoading(true);
    try {
      const newValue = limitsEnabled ? "false" : "true";
      const r = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "generation_limits_enabled", value: newValue }),
        credentials: "include",
      });
      if (!r.ok) throw new Error("Failed to update setting");
      setLimitsEnabled(!limitsEnabled);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLimitsLoading(false);
    }
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(1);
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        u.tier.toLowerCase().includes(q)
    );
  }, [users, search]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "email":
          cmp = a.email.localeCompare(b.email);
          break;
        case "role":
          cmp = a.role.localeCompare(b.role);
          break;
        case "tier":
          cmp = a.tier.localeCompare(b.tier);
          break;
        case "generationsUsed":
          cmp = a.generationsUsed - b.generationsUsed;
          break;
        case "createdAt":
          cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <ArrowUpDown className="w-3 h-3 ml-1 opacity-40" />;
    return sortDir === "asc" ? (
      <ArrowUp className="w-3 h-3 ml-1" />
    ) : (
      <ArrowDown className="w-3 h-3 ml-1" />
    );
  };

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
                  Admin Dashboard
                </h1>
                <p className="text-xs text-muted-foreground">
                  {isDA ? "Administrer brugere og indstillinger" : "Manage users and settings"}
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

          <div className="rounded-xl border border-border bg-card p-4 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center">
                  <Settings className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {isDA ? "Genereringsbegrænsninger" : "Content Generation Limits"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {limitsEnabled
                      ? isDA
                        ? "Begrænsninger er aktive — gratis brugere har begrænsede genereringer"
                        : "Limits are active — free users have limited generations"
                      : isDA
                        ? "Begrænsninger er deaktiveret — alle brugere kan generere ubegrænset"
                        : "Limits are disabled — all users can generate unlimited content"}
                  </p>
                </div>
              </div>
              <button
                onClick={handleToggleLimits}
                disabled={limitsLoading}
                className="flex items-center gap-2 min-h-[44px] px-3 py-2 rounded-lg border border-border hover:bg-muted/50 transition-colors disabled:opacity-50"
              >
                {limitsLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                ) : limitsEnabled ? (
                  <ToggleRight className="w-6 h-6 text-green-600" />
                ) : (
                  <ToggleLeft className="w-6 h-6 text-muted-foreground" />
                )}
                <span className="text-xs font-medium">
                  {limitsEnabled
                    ? isDA ? "Aktiv" : "Enabled"
                    : isDA ? "Deaktiveret" : "Disabled"}
                </span>
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 mb-6">
              <p className="text-sm text-red-700">{error}</p>
              <button
                onClick={() => setError(null)}
                className="text-xs text-red-500 underline mt-1"
              >
                {isDA ? "Luk" : "Dismiss"}
              </button>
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
                    <th
                      onClick={() => handleSort("email")}
                      className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide cursor-pointer hover:text-foreground select-none"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Bruger" : "User"}
                        <SortIcon col="email" />
                      </span>
                    </th>
                    <th
                      onClick={() => handleSort("role")}
                      className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide cursor-pointer hover:text-foreground select-none"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Rolle" : "Role"}
                        <SortIcon col="role" />
                      </span>
                    </th>
                    <th
                      onClick={() => handleSort("tier")}
                      className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide cursor-pointer hover:text-foreground select-none"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Niveau" : "Tier"}
                        <SortIcon col="tier" />
                      </span>
                    </th>
                    <th
                      onClick={() => handleSort("generationsUsed")}
                      className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide cursor-pointer hover:text-foreground select-none hidden sm:table-cell"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Generationer" : "Generations"}
                        <SortIcon col="generationsUsed" />
                      </span>
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide hidden md:table-cell">
                      {isDA ? "Status" : "Status"}
                    </th>
                    <th
                      onClick={() => handleSort("createdAt")}
                      className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide cursor-pointer hover:text-foreground select-none hidden lg:table-cell"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Oprettet" : "Created"}
                        <SortIcon col="createdAt" />
                      </span>
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                      {isDA ? "Handlinger" : "Actions"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((u) => (
                    <tr
                      key={u.id}
                      className={`border-b border-border/50 hover:bg-muted/20 transition-colors ${!u.active ? "opacity-50" : ""}`}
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
                            {!u.active && (
                              <span className="ml-1.5 text-red-600">
                                ({isDA ? "deaktiveret" : "disabled"})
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
                        {u.id === user?.id ? (
                          <span className="text-xs text-muted-foreground italic">
                            {isDA ? "Dig" : "You"}
                          </span>
                        ) : actionLoading === u.id ? (
                          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                        ) : (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleToggleActive(u.id)}
                              title={u.active
                                ? isDA ? "Deaktiver bruger" : "Disable user"
                                : isDA ? "Aktiver bruger" : "Enable user"}
                              className="p-1.5 rounded-md hover:bg-muted transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
                            >
                              {u.active ? (
                                <ToggleRight className="w-4 h-4 text-green-600" />
                              ) : (
                                <ToggleLeft className="w-4 h-4 text-muted-foreground" />
                              )}
                            </button>
                            <button
                              onClick={() => setDeleteConfirm(u)}
                              title={isDA ? "Slet bruger" : "Delete user"}
                              className="p-1.5 rounded-md hover:bg-red-50 transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {paginated.length === 0 && (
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

            {totalPages > 1 && (
              <div className="p-4 border-t border-border flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  {isDA
                    ? `Side ${currentPage} af ${totalPages} (${sorted.length} brugere)`
                    : `Page ${currentPage} of ${totalPages} (${sorted.length} users)`}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                    className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-xl border border-border shadow-xl max-w-sm w-full p-6">
            <h3 className="text-base font-semibold text-foreground mb-2">
              {isDA ? "Slet bruger?" : "Delete user?"}
            </h3>
            <p className="text-sm text-muted-foreground mb-1">
              {isDA
                ? "Er du sikker på, at du vil slette denne bruger permanent?"
                : "Are you sure you want to permanently delete this user?"}
            </p>
            <p className="text-sm font-medium text-foreground mb-4">
              {deleteConfirm.email}
            </p>
            <p className="text-xs text-red-600 mb-4">
              {isDA
                ? "Denne handling kan ikke fortrydes. Alle brugerens data, projekter og genereringer vil blive slettet."
                : "This action cannot be undone. All user data, projects, and generations will be deleted."}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors min-h-[40px]"
              >
                {isDA ? "Annuller" : "Cancel"}
              </button>
              <button
                onClick={() => handleDeleteUser(deleteConfirm.id)}
                className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors min-h-[40px]"
              >
                {isDA ? "Slet permanent" : "Delete permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
