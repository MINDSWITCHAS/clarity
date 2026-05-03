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
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Settings,
  UserPlus,
  CreditCard,
  Activity,
  BarChart3,
  MessageSquare,
  Tag,
  Plus,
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

interface AdminPromoCode {
  id: number;
  code: string;
  type: string;
  discountPercent: number;
  isActive: boolean;
  expiresAt: string | null;
  maxUses: number | null;
  usesCount: number;
  createdAt: string;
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
  const [recordingMaxMinutes, setRecordingMaxMinutes] = useState<string>("5");
  const [recordingSavedSeconds, setRecordingSavedSeconds] = useState<number>(300);
  const [recordingLoading, setRecordingLoading] = useState(false);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [recordingSavedFlash, setRecordingSavedFlash] = useState(false);
  const [promoCodes, setPromoCodes] = useState<AdminPromoCode[]>([]);
  const [promoLoading, setPromoLoading] = useState(true);
  const [promoCreateLoading, setPromoCreateLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [newCode, setNewCode] = useState("");
  const [newDiscount, setNewDiscount] = useState("");
  const [newDays, setNewDays] = useState("");
  const [promoOpen, setPromoOpen] = useState(false);
  const [usersOpen, setUsersOpen] = useState(true);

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
        const recRaw = Number(data.settings?.max_recording_duration_seconds);
        if (Number.isInteger(recRaw) && recRaw > 0) {
          setRecordingSavedSeconds(recRaw);
          setRecordingMaxMinutes(String(Math.round(recRaw / 60)));
        }
      }
    } catch {}
  }, []);

  const handleSaveRecordingDuration = useCallback(async () => {
    setRecordingError(null);
    const minutes = Number(recordingMaxMinutes);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 60) {
      setRecordingError(isDA ? "Skal være mellem 1 og 60 minutter" : "Must be between 1 and 60 minutes");
      return;
    }
    const seconds = Math.round(minutes * 60);
    setRecordingLoading(true);
    try {
      const r = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "max_recording_duration_seconds", value: String(seconds) }),
        credentials: "include",
      });
      if (!r.ok) {
        const data = await r.json().catch(() => ({}));
        throw new Error(data.error || "Failed to update setting");
      }
      setRecordingSavedSeconds(seconds);
      setRecordingSavedFlash(true);
      setTimeout(() => setRecordingSavedFlash(false), 2000);
    } catch (err: any) {
      setRecordingError(err.message);
    } finally {
      setRecordingLoading(false);
    }
  }, [recordingMaxMinutes, isDA]);

  const fetchPromoCodes = useCallback(async () => {
    setPromoLoading(true);
    try {
      const r = await fetch("/api/admin/promo-codes", { credentials: "include" });
      if (r.ok) {
        const data = await r.json();
        setPromoCodes(data.codes ?? []);
      }
    } catch {} finally {
      setPromoLoading(false);
    }
  }, []);

  const handleCreatePromo = async () => {
    setPromoError(null);
    const trimmed = newCode.trim().toUpperCase();
    if (!trimmed) { setPromoError(isDA ? "Kode er påkrævet" : "Code is required"); return; }
    const pct = Number(newDiscount);
    if (!Number.isInteger(pct) || pct < 1 || pct > 100) { setPromoError(isDA ? "Rabat skal være 1-100" : "Discount must be 1-100"); return; }
    const days = Number(newDays);
    if (!Number.isInteger(days) || days < 1) { setPromoError(isDA ? "Dage skal være mindst 1" : "Days must be at least 1"); return; }

    setPromoCreateLoading(true);
    try {
      const r = await fetch("/api/admin/promo-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed, discount_percent: pct, valid_days: days }),
        credentials: "include",
      });
      const data = await r.json();
      if (!r.ok) { setPromoError(data.error || "Failed"); return; }
      setNewCode(""); setNewDiscount(""); setNewDays("");
      fetchPromoCodes();
    } catch {
      setPromoError(isDA ? "Kunne ikke oprette kode" : "Failed to create code");
    } finally {
      setPromoCreateLoading(false);
    }
  };

  const handleDeletePromo = async (id: number, code: string) => {
    const msg = isDA ? `Slet promo-kode "${code}"?` : `Delete promo code "${code}"?`;
    if (!window.confirm(msg)) return;
    try {
      const r = await fetch(`/api/admin/promo-codes/${id}`, { method: "DELETE", credentials: "include" });
      if (r.ok) fetchPromoCodes();
    } catch {}
  };

  useEffect(() => {
    if (!user || user.role !== "admin") {
      navigate("/app");
      return;
    }
    fetchUsers();
    fetchStats();
    fetchSettings();
    fetchPromoCodes();
  }, [user, navigate, fetchUsers, fetchStats, fetchSettings, fetchPromoCodes]);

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
      <div className="h-screen bg-[#EDECEA] flex flex-col">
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
      cardBg: "bg-green-50/30",
      label: isDA ? "Aktive brugere (7d)" : "Active Users (7d)",
      value: stats?.activeUsers7d ?? "—",
      context: stats ? (isDA ? `${totalUsers} i alt` : `${totalUsers} total`) : "",
    },
    {
      icon: UserPlus,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
      cardBg: "bg-blue-50/30",
      label: isDA ? "Nye brugere" : "New Users",
      value: stats ? `${stats.newUsers7d} / ${stats.newUsers30d}` : "—",
      context: "7d / 30d",
    },
    {
      icon: Zap,
      iconBg: "bg-purple-50",
      iconColor: "text-purple-600",
      cardBg: "bg-purple-50/30",
      label: isDA ? "Genereringer" : "Generations",
      value: stats?.generationsThisMonth ?? "—",
      context: isDA ? "denne måned" : "this month",
    },
    {
      icon: BarChart3,
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
      cardBg: "bg-amber-50/30",
      label: isDA ? "Brugeropdeling" : "Users Split",
      value: stats ? `${stats.freeUsers} ${isDA ? "Gratis" : "Free"} / ${stats.proUsers} Pro` : "—",
      context: stats ? `${conversionPct}% ${isDA ? "konvertering" : "conversion"}` : "",
    },
    {
      icon: CreditCard,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
      cardBg: "bg-emerald-50/30",
      label: isDA ? "Abonnementer" : "Subscriptions",
      value: stats?.activeSubscriptions ?? "—",
      context: isDA ? "aktive betalende" : "active paid",
    },
  ];

  return (
    <div className="h-screen bg-[#EDECEA] flex flex-col overflow-hidden">
      <AppHeader />
      <div className="flex-1 overflow-auto">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <div className="flex items-center gap-4 mb-8">
            <button
              onClick={() => navigate("/app")}
              className="p-2.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-white/70 transition-all duration-200"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center shadow-sm">
                <Shield className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground tracking-tight">
                  Admin Dashboard
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isDA ? "Administrer brugere og indstillinger" : "Manage users and settings"}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5 mb-8">
            {statCards.map((card, i) => (
              <div
                key={i}
                className={`rounded-2xl border border-gray-200/60 ${card.cardBg} p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col`}
              >
                <div className="flex items-center gap-2.5 mb-4">
                  <div className={`w-9 h-9 rounded-xl ${card.iconBg} flex items-center justify-center shrink-0`}>
                    <card.icon className={`w-[18px] h-[18px] ${card.iconColor}`} />
                  </div>
                  <span className="text-[11px] font-semibold text-muted-foreground/80 uppercase tracking-wider leading-tight">
                    {card.label}
                  </span>
                </div>
                {statsLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                ) : (
                  <>
                    <p className="text-[28px] font-bold text-foreground tabular-nums leading-none tracking-tight">{card.value}</p>
                    {card.context && (
                      <p className="text-xs text-muted-foreground/70 mt-2 font-medium">{card.context}</p>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-amber-200/60 bg-white p-5 shadow-sm mb-5 border-l-4 border-l-amber-400">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                  <Settings className="w-[18px] h-[18px] text-amber-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {isDA ? "Genereringsbegrænsninger" : "Generation Limits"}
                  </p>
                  <p className="text-xs text-muted-foreground/80 truncate mt-0.5">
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

          <div className="rounded-2xl border border-purple-200/60 bg-white p-5 shadow-sm mb-5 border-l-4 border-l-purple-400">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-purple-50 flex items-center justify-center shrink-0">
                  <Settings className="w-[18px] h-[18px] text-purple-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {isDA ? "Maks. optagelses-varighed" : "Max recording duration"}
                  </p>
                  <p className="text-xs text-muted-foreground/80 mt-0.5">
                    {isDA
                      ? `Aktiv grænse: ${Math.round(recordingSavedSeconds / 60)} min (${recordingSavedSeconds} sek)`
                      : `Active limit: ${Math.round(recordingSavedSeconds / 60)} min (${recordingSavedSeconds} sec)`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={60}
                  step={1}
                  value={recordingMaxMinutes}
                  onChange={(e) => setRecordingMaxMinutes(e.target.value)}
                  disabled={recordingLoading}
                  className="w-20 px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent tabular-nums"
                />
                <span className="text-xs text-muted-foreground">{isDA ? "min" : "min"}</span>
                <button
                  type="button"
                  onClick={handleSaveRecordingDuration}
                  disabled={recordingLoading || Number(recordingMaxMinutes) * 60 === recordingSavedSeconds}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {recordingLoading ? (isDA ? "Gemmer..." : "Saving...") : recordingSavedFlash ? (isDA ? "Gemt ✓" : "Saved ✓") : (isDA ? "Gem" : "Save")}
                </button>
              </div>
            </div>
            {recordingError && (
              <p className="text-xs text-red-600 mt-2">{recordingError}</p>
            )}
            <p className="text-[11px] text-muted-foreground/70 mt-2 leading-relaxed">
              {isDA
                ? "Stemme-optagelser stopper automatisk efter denne tid. 1-60 minutter."
                : "Voice recordings will auto-stop after this duration. 1-60 minutes."}
            </p>
          </div>

          <div
            onClick={() => navigate("/admin/feedback")}
            className="group rounded-2xl border border-blue-200/60 bg-white p-5 shadow-sm mb-8 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 border-l-4 border-l-blue-400"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-[18px] h-[18px] text-blue-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {isDA ? "Brugerfeedback" : "User Feedback"}
                  </p>
                  <p className="text-xs text-muted-foreground/80 truncate mt-0.5">
                    {isDA ? "Se og administrer feedback fra brugere" : "View and manage user feedback"}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground/50 group-hover:text-foreground group-hover:translate-x-0.5 transition-all duration-200 shrink-0" />
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200/60 bg-white shadow-sm mb-5 border-l-4 border-l-emerald-400 overflow-hidden">
            <button
              type="button"
              onClick={() => setPromoOpen((v) => !v)}
              className="w-full p-5 flex items-center justify-between gap-4 hover:bg-emerald-50/30 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                  <Tag className="w-[18px] h-[18px] text-emerald-600" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {isDA ? "Promo-koder" : "Promo codes"}
                  <span className="text-muted-foreground/60 font-medium ml-2">({promoCodes.length})</span>
                </h2>
              </div>
              <ChevronDown className={`w-5 h-5 text-muted-foreground/50 transition-transform duration-200 shrink-0 ${promoOpen ? "rotate-180" : ""}`} />
            </button>

            {promoOpen && <><div className="px-5 py-4 border-b border-[#e5e7eb]">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder={isDA ? "Kode" : "Code"}
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  className="flex-1 px-3 py-2 text-sm border border-[#e5e7eb] bg-white focus:outline-none focus:border-[#059669] font-mono tracking-wider uppercase placeholder:font-sans placeholder:tracking-normal placeholder:normal-case placeholder:text-[#6b7280]"
                />
                <input
                  type="number"
                  min="1"
                  max="100"
                  placeholder={isDA ? "Rabat %" : "Discount %"}
                  value={newDiscount}
                  onChange={(e) => setNewDiscount(e.target.value)}
                  className="w-full sm:w-28 px-3 py-2 text-sm border border-[#e5e7eb] bg-white focus:outline-none focus:border-[#059669] placeholder:text-[#6b7280]"
                />
                <input
                  type="number"
                  min="1"
                  placeholder={isDA ? "Gyldige dage" : "Valid days"}
                  value={newDays}
                  onChange={(e) => setNewDays(e.target.value)}
                  className="w-full sm:w-32 px-3 py-2 text-sm border border-[#e5e7eb] bg-white focus:outline-none focus:border-[#059669] placeholder:text-[#6b7280]"
                />
                <button
                  onClick={handleCreatePromo}
                  disabled={promoCreateLoading}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-light tracking-[0.15em] uppercase bg-[#0f0f0f] text-white hover:bg-[#059669] disabled:opacity-50 transition-colors shrink-0"
                >
                  {promoCreateLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  {isDA ? "OPRET" : "CREATE"}
                </button>
              </div>
              {promoError && (
                <p className="text-xs text-red-600 mt-2">{promoError}</p>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e5e7eb]">
                    <th className="text-left px-5 py-3 text-[10px] font-light tracking-[0.15em] uppercase text-[#6b7280]">{isDA ? "KODE" : "CODE"}</th>
                    <th className="text-left px-5 py-3 text-[10px] font-light tracking-[0.15em] uppercase text-[#6b7280]">TYPE</th>
                    <th className="text-left px-5 py-3 text-[10px] font-light tracking-[0.15em] uppercase text-[#6b7280]">{isDA ? "RABAT" : "DISCOUNT"}</th>
                    <th className="text-left px-5 py-3 text-[10px] font-light tracking-[0.15em] uppercase text-[#6b7280] hidden sm:table-cell">{isDA ? "UDLØBER" : "EXPIRES"}</th>
                    <th className="text-left px-5 py-3 text-[10px] font-light tracking-[0.15em] uppercase text-[#6b7280] hidden sm:table-cell">{isDA ? "BRUGT" : "USES"}</th>
                    <th className="text-left px-5 py-3 text-[10px] font-light tracking-[0.15em] uppercase text-[#6b7280] hidden md:table-cell">{isDA ? "OPRETTET" : "CREATED"}</th>
                    <th className="px-5 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {promoLoading ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center">
                        <Loader2 className="w-4 h-4 animate-spin text-[#6b7280] mx-auto" />
                      </td>
                    </tr>
                  ) : promoCodes.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-[#6b7280] text-xs tracking-wide uppercase">
                        {isDA ? "INGEN PROMO-KODER ENDNU" : "NO PROMO CODES YET"}
                      </td>
                    </tr>
                  ) : (
                    promoCodes.map((pc) => {
                      const expired = pc.expiresAt && new Date(pc.expiresAt) < new Date();
                      return (
                        <tr key={pc.id} className={`border-b border-[#e5e7eb] ${expired ? "opacity-40" : ""}`}>
                          <td className="px-5 py-3">
                            <span className="font-mono text-xs tracking-wider text-[#0f0f0f]">{pc.code}</span>
                          </td>
                          <td className="px-5 py-3">
                            <span className="text-[10px] font-light tracking-[0.1em] uppercase text-[#6b7280]">
                              {pc.type}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-xs tabular-nums text-[#0f0f0f]">
                            {pc.discountPercent > 0 ? `${pc.discountPercent}%` : "—"}
                          </td>
                          <td className="px-5 py-3 hidden sm:table-cell text-xs text-[#6b7280]">
                            {pc.expiresAt
                              ? new Date(pc.expiresAt).toLocaleDateString(isDA ? "da-DK" : "en-US", { year: "numeric", month: "short", day: "numeric" })
                              : "—"}
                            {expired && <span className="ml-1 text-[#ef4444]">({isDA ? "udløbet" : "expired"})</span>}
                          </td>
                          <td className="px-5 py-3 hidden sm:table-cell text-xs tabular-nums text-[#0f0f0f]">
                            {pc.usesCount}{pc.maxUses !== null ? ` / ${pc.maxUses}` : ""}
                          </td>
                          <td className="px-5 py-3 hidden md:table-cell text-xs text-[#6b7280]">
                            {new Date(pc.createdAt).toLocaleDateString(isDA ? "da-DK" : "en-US", { year: "numeric", month: "short", day: "numeric" })}
                          </td>
                          <td className="px-5 py-3">
                            <button
                              onClick={() => handleDeletePromo(pc.id, pc.code)}
                              title={isDA ? "Slet" : "Delete"}
                              className="w-7 h-7 flex items-center justify-center text-[#6b7280] hover:text-[#ef4444] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div></>}
          </div>

          {error && (
            <div className="rounded-2xl border border-red-200/60 bg-red-50/80 p-5 mb-6">
              <p className="text-sm text-red-700 font-medium">{error}</p>
              <button
                onClick={() => setError(null)}
                className="text-xs text-red-500 hover:text-red-700 underline mt-2 transition-colors"
              >
                {isDA ? "Luk" : "Dismiss"}
              </button>
            </div>
          )}

          <div className="rounded-2xl border border-indigo-200/60 bg-white shadow-sm border-l-4 border-l-indigo-400 overflow-hidden">
            <button
              type="button"
              onClick={() => setUsersOpen((v) => !v)}
              className="w-full p-5 flex items-center justify-between gap-4 hover:bg-indigo-50/30 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                  <Users className="w-[18px] h-[18px] text-indigo-600" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {isDA ? "Alle brugere" : "All Users"}
                  <span className="text-muted-foreground/60 font-medium ml-2">({filtered.length})</span>
                </h2>
              </div>
              <ChevronDown className={`w-5 h-5 text-muted-foreground/50 transition-transform duration-200 shrink-0 ${usersOpen ? "rotate-180" : ""}`} />
            </button>

            {usersOpen && <><div className="p-5 border-b border-gray-100">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/60" />
                <input
                  type="text"
                  placeholder={isDA ? "Søg brugere..." : "Search users..."}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-gray-200/80 bg-gray-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand/40 transition-all duration-200 placeholder:text-muted-foreground/40"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/40">
                    <th
                      onClick={() => handleSort("email")}
                      className="text-left px-5 py-3.5 font-semibold text-muted-foreground/70 text-[11px] uppercase tracking-wider cursor-pointer hover:text-foreground select-none transition-colors"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Bruger" : "User"}
                        <SortIcon col="email" />
                      </span>
                    </th>
                    <th
                      onClick={() => handleSort("role")}
                      className="text-left px-5 py-3.5 font-semibold text-muted-foreground/70 text-[11px] uppercase tracking-wider cursor-pointer hover:text-foreground select-none transition-colors"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Rolle" : "Role"}
                        <SortIcon col="role" />
                      </span>
                    </th>
                    <th
                      onClick={() => handleSort("tier")}
                      className="text-left px-5 py-3.5 font-semibold text-muted-foreground/70 text-[11px] uppercase tracking-wider cursor-pointer hover:text-foreground select-none transition-colors"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Niveau" : "Tier"}
                        <SortIcon col="tier" />
                      </span>
                    </th>
                    <th
                      onClick={() => handleSort("generationsUsed")}
                      className="text-left px-5 py-3.5 font-semibold text-muted-foreground/70 text-[11px] uppercase tracking-wider cursor-pointer hover:text-foreground select-none hidden sm:table-cell transition-colors"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Generationer" : "Generations"}
                        <SortIcon col="generationsUsed" />
                      </span>
                    </th>
                    <th
                      onClick={() => handleSort("lastActiveAt")}
                      className="text-left px-5 py-3.5 font-semibold text-muted-foreground/70 text-[11px] uppercase tracking-wider cursor-pointer hover:text-foreground select-none hidden md:table-cell transition-colors"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Sidst aktiv" : "Last Active"}
                        <SortIcon col="lastActiveAt" />
                      </span>
                    </th>
                    <th
                      onClick={() => handleSort("createdAt")}
                      className="text-left px-5 py-3.5 font-semibold text-muted-foreground/70 text-[11px] uppercase tracking-wider cursor-pointer hover:text-foreground select-none hidden lg:table-cell transition-colors"
                    >
                      <span className="inline-flex items-center">
                        {isDA ? "Oprettet" : "Created"}
                        <SortIcon col="createdAt" />
                      </span>
                    </th>
                    <th className="text-left px-5 py-3.5 font-semibold text-muted-foreground/70 text-[11px] uppercase tracking-wider">
                      {isDA ? "Handlinger" : "Actions"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((u) => (
                    <tr
                      key={u.id}
                      className={`border-b border-gray-100/80 hover:bg-gray-50/60 transition-colors duration-150 ${!u.active ? "opacity-40" : ""}`}
                    >
                      <td className="px-5 py-3.5">
                        <div>
                          <p className="font-semibold text-foreground text-sm truncate max-w-[220px]">
                            {u.email}
                          </p>
                          {(!u.emailVerified || !u.active) && (
                            <p className="text-[11px] text-muted-foreground/60 mt-0.5">
                              {!u.emailVerified && (
                                <span className="text-amber-600 font-medium">
                                  ({isDA ? "ikke verificeret" : "unverified"})
                                </span>
                              )}
                              {!u.active && (
                                <span className={u.emailVerified ? "" : "ml-1.5"}>
                                  <span className="text-red-600 font-medium">
                                    ({isDA ? "deaktiveret" : "disabled"})
                                  </span>
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">{roleBadge(u.role)}</td>
                      <td className="px-5 py-3.5">{tierBadge(u.tier)}</td>
                      <td className="px-5 py-3.5 hidden sm:table-cell">
                        <span className="text-foreground font-semibold tabular-nums">
                          {u.generationsUsed}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 hidden md:table-cell">
                        <span className="text-muted-foreground/70 text-xs">
                          {formatRelativeTime(u.lastActiveAt, isDA)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 hidden lg:table-cell">
                        <span className="text-muted-foreground/70 text-xs">
                          {formatDate(u.createdAt)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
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
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-red-400 bg-red-50/80 hover:bg-red-100 hover:text-red-600 transition-all duration-200"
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
                        className="px-5 py-12 text-center text-muted-foreground/60 text-sm"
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
              <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between">
                <p className="text-xs text-muted-foreground/60 font-medium">
                  {isDA
                    ? `Side ${currentPage} af ${totalPages} (${sorted.length} brugere)`
                    : `Page ${currentPage} of ${totalPages} (${sorted.length} users)`}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="p-2 rounded-full border border-gray-200/80 hover:bg-gray-50 hover:border-gray-300/60 disabled:opacity-25 transition-all duration-200 min-w-[40px] min-h-[40px] flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold text-foreground/70 tabular-nums min-w-[2rem] text-center">{currentPage}</span>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                    className="p-2 rounded-full border border-gray-200/80 hover:bg-gray-50 hover:border-gray-300/60 disabled:opacity-25 transition-all duration-200 min-w-[40px] min-h-[40px] flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}</>}
          </div>
        </div>
      </div>

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card rounded-2xl border border-border/60 shadow-xl max-w-md w-full p-7">
            <div className="w-12 h-12 rounded-xl bg-red-50 flex items-center justify-center mb-4">
              <Trash2 className="w-6 h-6 text-red-500" />
            </div>
            <h3 className="text-lg font-bold text-foreground mb-2 tracking-tight">
              {isDA ? "Slet bruger?" : "Delete user?"}
            </h3>
            <p className="text-sm text-muted-foreground/80 mb-1 leading-relaxed">
              {isDA
                ? "Dette vil permanent slette brugeren og alle tilknyttede data, herunder projekter, indholdshistorik og uploadede filer."
                : "This will permanently delete the user and all associated data, including projects, content history, and uploaded files."}
            </p>
            <p className="text-sm font-semibold text-foreground mb-6">
              {deleteConfirm.email}
            </p>
            <div className="flex items-center gap-3 justify-end">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-5 py-2.5 text-sm font-medium rounded-xl border border-gray-200/80 hover:bg-gray-50 transition-all duration-200 min-h-[44px]"
              >
                {isDA ? "Annuller" : "Cancel"}
              </button>
              <button
                onClick={() => handleDeleteUser(deleteConfirm.id)}
                className="px-5 py-2.5 text-sm font-medium rounded-xl bg-red-600 text-white hover:bg-red-700 shadow-sm hover:shadow-md transition-all duration-200 min-h-[44px]"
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
