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
  Settings,
  UserPlus,
  CreditCard,
  Activity,
  BarChart3,
  MessageSquare,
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
  lastActiveAt: string | null;
}

interface AdminStats {
  activeUsers7d: number;
  newUsers7d: number;
  newUsers30d: number;
  generationsThisMonth: number;
  freeUsers: number;
  proUsers: number;
  activeSubscriptions: number;
}

type SortKey = "email" | "role" | "tier" | "generationsUsed" | "createdAt" | "lastActiveAt";
type SortDir = "asc" | "desc";

const PAGE_SIZE = 50;

function formatRelativeTime(iso: string | null, isDA: boolean): string {
  if (!iso) return isDA ? "Aldrig" : "Never";
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffMin < 1) return isDA ? "Lige nu" : "Just now";
  if (diffMin < 60) return isDA ? `${diffMin} min siden` : `${diffMin}m ago`;
  if (diffHour < 24) return isDA ? `${diffHour} timer siden` : `${diffHour}h ago`;
  if (diffDay < 7) return isDA ? `${diffDay} dage siden` : `${diffDay}d ago`;

  return date.toLocaleDateString(isDA ? "da-DK" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function Switch({
  checked,
  onChange,
  disabled,
  loading,
  label,
  title,
  compact,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  loading?: boolean;
  label?: string;
  title?: string;
  compact?: boolean;
}) {
  const trackClass = compact
    ? "h-[18px] w-9"
    : "h-5 w-10";
  const knobClass = compact
    ? "h-3.5 w-3.5"
    : "h-4 w-4";
  const knobTranslate = compact
    ? (checked ? "translate-x-[18px] ml-px" : "translate-x-0.5")
    : (checked ? "translate-x-[22px] ml-px" : "translate-x-0.5");

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      disabled={disabled || loading}
      title={title}
      className="inline-flex items-center gap-2 group disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none"
    >
      <span
        className={`relative inline-flex ${trackClass} shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out group-focus-visible:ring-2 group-focus-visible:ring-brand/50 group-focus-visible:ring-offset-2 ${
          checked
            ? "bg-green-400 group-hover:bg-green-500"
            : "bg-gray-300 border border-gray-300 group-hover:bg-gray-400"
        }`}
      >
        <span
          className={`pointer-events-none inline-block ${knobClass} rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out mt-0.5 ${knobTranslate}`}
        >
          {loading && (
            <Loader2 className={`animate-spin text-muted-foreground absolute ${compact ? "w-2 h-2 top-[3px] left-[3px]" : "w-2.5 h-2.5 top-[3px] left-[3px]"}`} />
          )}
        </span>
      </span>
      {label && (
        <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
          {label}
        </span>
      )}
    </button>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const { locale } = useI18n();
  const [, navigate] = useLocation();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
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

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const r = await fetch("/api/admin/stats", { credentials: "include" });
      if (r.ok) {
        const data = await r.json();
        setStats(data);
      }
    } catch {} finally {
      setStatsLoading(false);
    }
  }, []);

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
    fetchStats();
    fetchSettings();
  }, [user, navigate, fetchUsers, fetchStats, fetchSettings]);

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
      fetchStats();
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
        case "lastActiveAt":
          const aTime = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : 0;
          const bTime = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : 0;
          cmp = aTime - bTime;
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

  const totalUsers = stats ? stats.freeUsers + stats.proUsers : 0;
  const conversionPct = totalUsers > 0 && stats ? Math.round((stats.proUsers / totalUsers) * 100) : 0;

  const statCards = [
    {
      icon: Activity,
      iconBg: "bg-green-50",
      iconColor: "text-green-600",
      label: isDA ? "Aktive brugere (7d)" : "Active Users (7d)",
      value: stats?.activeUsers7d ?? "—",
      context: stats ? (isDA ? `${totalUsers} i alt` : `${totalUsers} total`) : "",
    },
    {
      icon: UserPlus,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
      label: isDA ? "Nye brugere" : "New Users",
      value: stats ? `${stats.newUsers7d} / ${stats.newUsers30d}` : "—",
      context: "7d / 30d",
    },
    {
      icon: Zap,
      iconBg: "bg-purple-50",
      iconColor: "text-purple-600",
      label: isDA ? "Genereringer" : "Generations",
      value: stats?.generationsThisMonth ?? "—",
      context: isDA ? "denne måned" : "this month",
    },
    {
      icon: BarChart3,
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
      label: isDA ? "Brugeropdeling" : "Users Split",
      value: stats ? `${stats.freeUsers} ${isDA ? "Gratis" : "Free"} / ${stats.proUsers} Pro` : "—",
      context: stats ? `${conversionPct}% ${isDA ? "konvertering" : "conversion"}` : "",
    },
    {
      icon: CreditCard,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
      label: isDA ? "Abonnementer" : "Subscriptions",
      value: stats?.activeSubscriptions ?? "—",
      context: isDA ? "aktive betalende" : "active paid",
    },
  ];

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

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 mb-6">
            {statCards.map((card, i) => (
              <div
                key={i}
                className="rounded-xl border border-border bg-card p-4 shadow-sm hover:shadow-md transition-shadow duration-200 flex flex-col"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className={`w-8 h-8 rounded-lg ${card.iconBg} flex items-center justify-center shrink-0`}>
                    <card.icon className={`w-4 h-4 ${card.iconColor}`} />
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide leading-tight">
                    {card.label}
                  </span>
                </div>
                {statsLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                ) : (
                  <>
                    <p className="text-2xl font-bold text-foreground tabular-nums leading-none">{card.value}</p>
                    {card.context && (
                      <p className="text-[11px] text-muted-foreground mt-1.5">{card.context}</p>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-sm mb-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
                  <Settings className="w-4 h-4 text-amber-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {isDA ? "Genereringsbegrænsninger" : "Generation Limits"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {limitsEnabled
                      ? isDA ? "Aktive — gratis brugere har begrænsede genereringer" : "Active — free users have limited generations"
                      : isDA ? "Deaktiveret — alle brugere kan generere ubegrænset" : "Disabled — all users can generate unlimited"}
                  </p>
                </div>
              </div>
              <Switch
                checked={limitsEnabled}
                onChange={handleToggleLimits}
                loading={limitsLoading}
                compact
                title={isDA ? "Aktiver / Deaktiver genereringsbegrænsninger" : "Enable / Disable generation limits"}
              />
            </div>
          </div>

          <div
            onClick={() => navigate("/admin/feedback")}
            className="rounded-xl border border-border bg-card p-4 shadow-sm mb-6 cursor-pointer hover:shadow-md transition-shadow duration-200"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4 text-blue-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {isDA ? "Brugerfeedback" : "User Feedback"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {isDA ? "Se og administrer feedback fra brugere" : "View and manage user feedback"}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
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

          <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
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
                    <th
                      onClick={() => handleSort("lastActiveAt")}
                      className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide cursor-pointer hover:text-foreground select-none hidden md:table-cell"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Sidst aktiv" : "Last Active"}
                        <SortIcon col="lastActiveAt" />
                      </span>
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
                          {formatRelativeTime(u.lastActiveAt, isDA)}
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
                          <div className="flex items-center gap-3">
                            <Switch
                              checked={u.active}
                              onChange={() => handleToggleActive(u.id)}
                              title={isDA ? "Aktiver / Deaktiver bruger" : "Enable / Disable user"}
                              compact
                            />
                            <button
                              onClick={() => setDeleteConfirm(u)}
                              title={isDA ? "Slet bruger" : "Delete user"}
                              className="w-7 h-7 rounded-full flex items-center justify-center text-red-500 bg-red-50 hover:bg-red-100 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
                    className="p-2 rounded-lg border border-border hover:bg-muted/50 disabled:opacity-30 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                    className="p-2 rounded-lg border border-border hover:bg-muted/50 disabled:opacity-30 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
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
          <div className="bg-card rounded-xl border border-border shadow-xl max-w-md w-full p-6">
            <h3 className="text-base font-semibold text-foreground mb-2">
              {isDA ? "Slet bruger?" : "Delete user?"}
            </h3>
            <p className="text-sm text-muted-foreground mb-1">
              {isDA
                ? "Er du sikker på, at du vil slette denne bruger og alle deres data?"
                : "Are you sure you want to delete this user and all their data?"}
            </p>
            <p className="text-sm font-medium text-foreground mb-4">
              {deleteConfirm.email}
            </p>
            <div className="flex items-center gap-3 justify-end">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted/50 transition-colors min-h-[44px]"
              >
                {isDA ? "Annuller" : "Cancel"}
              </button>
              <button
                onClick={() => handleDeleteUser(deleteConfirm.id)}
                className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors min-h-[44px]"
              >
                {isDA ? "Slet" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
