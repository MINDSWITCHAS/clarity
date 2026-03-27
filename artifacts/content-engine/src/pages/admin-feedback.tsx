import { useState, useEffect, useCallback, useMemo } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { AppHeader } from "@/components/app-header";
import {
  ArrowLeft,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Filter,
} from "lucide-react";

interface FeedbackEntry {
  id: number;
  userId: number;
  userEmail: string;
  channel: string | null;
  rankings: Record<string, string> | null;
  priority1Feature: string | null;
  priority2Feature: string | null;
  priority3Feature: string | null;
  customText: string | null;
  status: string;
  createdAt: string | null;
  updatedAt: string | null;
}

const PAGE_SIZE = 25;

const CHANNELS = [
  { value: "all", labelEn: "All Channels", labelDa: "Alle kanaler" },
  { value: "x", labelEn: "X", labelDa: "X" },
  { value: "instagram", labelEn: "Instagram", labelDa: "Instagram" },
  { value: "facebook", labelEn: "Facebook", labelDa: "Facebook" },
  { value: "vip", labelEn: "VIP", labelDa: "VIP" },
  { value: "newsletter", labelEn: "Newsletter", labelDa: "Nyhedsbrev" },
];

const STATUS_OPTIONS = [
  { value: "new", labelEn: "New", labelDa: "Ny" },
  { value: "reviewed", labelEn: "Reviewed", labelDa: "Gennemgået" },
  { value: "in_progress", labelEn: "In Progress", labelDa: "I gang" },
  { value: "planned", labelEn: "Planned", labelDa: "Planlagt" },
];

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  reviewed: "bg-green-100 text-green-700",
  in_progress: "bg-amber-100 text-amber-700",
  planned: "bg-purple-100 text-purple-700",
};

const FEATURE_LABELS: Record<string, { en: string; da: string }> = {
  linkedin_profile: { en: "LinkedIn Profile", da: "LinkedIn profil" },
  multi_channel: { en: "Multi-Channel", da: "Multi-kanal" },
  icon_image: { en: "Icon & Image", da: "Ikon & billede" },
};

export default function AdminFeedback() {
  const { user } = useAuth();
  const { locale } = useI18n();
  const [, navigate] = useLocation();
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [statusLoading, setStatusLoading] = useState<number | null>(null);

  const isDA = locale === "da";

  const fetchFeedback = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (channelFilter !== "all") params.set("channel", channelFilter);
      if (search) params.set("search", search);
      const url = `/api/admin/feedback${params.toString() ? `?${params}` : ""}`;
      const r = await fetch(url, { credentials: "include" });
      if (r.status === 403) {
        navigate("/app");
        return;
      }
      if (!r.ok) throw new Error("Failed to fetch feedback");
      const data = await r.json();
      setFeedback(data.feedback ?? []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [channelFilter, search, navigate]);

  useEffect(() => {
    if (!user || user.role !== "admin") {
      navigate("/app");
      return;
    }
    fetchFeedback();
  }, [user, navigate, fetchFeedback]);

  useEffect(() => {
    setPage(1);
  }, [search, channelFilter]);

  const handleStatusChange = async (feedbackId: number, newStatus: string) => {
    setStatusLoading(feedbackId);
    try {
      const r = await fetch(`/api/admin/feedback/${feedbackId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
        credentials: "include",
      });
      if (!r.ok) throw new Error("Failed to update status");
      setFeedback((prev) =>
        prev.map((f) => (f.id === feedbackId ? { ...f, status: newStatus } : f))
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setStatusLoading(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(feedback.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = feedback.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const formatDate = (iso: string | null) => {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString(isDA ? "da-DK" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const renderPriorities = (entry: FeedbackEntry) => {
    if (entry.rankings && typeof entry.rankings === "object") {
      const LEGACY_MAP: Record<string, number> = { low: 1, medium: 2, high: 3 };
      const items = Object.entries(entry.rankings)
        .filter(([, v]) => typeof v === "number" || typeof v === "string")
        .map(([key, val]) => {
          const numVal = typeof val === "number" ? val : LEGACY_MAP[val as string] ?? Number(val);
          return [key, numVal] as [string, number];
        })
        .filter(([, v]) => !isNaN(v))
        .sort(([, a], [, b]) => a - b)
        .map(([key, val]) => {
          const label = FEATURE_LABELS[key]?.[isDA ? "da" : "en"] ?? key;
          return (
            <span key={key} className="inline-flex items-center gap-1 text-[11px]">
              <span className="text-muted-foreground font-medium">#{val}</span>
              <span className="font-medium text-foreground">{label}</span>
            </span>
          );
        });
      if (items.length > 0) {
        return <div className="flex flex-col gap-0.5">{items}</div>;
      }
    }

    const priorities = [
      entry.priority1Feature,
      entry.priority2Feature,
      entry.priority3Feature,
    ].filter(Boolean);
    if (priorities.length === 0) return <span className="text-muted-foreground text-xs">—</span>;
    return (
      <div className="flex flex-col gap-0.5">
        {priorities.map((p, i) => (
          <span key={i} className="text-[11px]">
            <span className="text-muted-foreground">{i + 1}.</span>{" "}
            <span className="font-medium text-foreground">
              {FEATURE_LABELS[p!]?.[isDA ? "da" : "en"] ?? p}
            </span>
          </span>
        ))}
      </div>
    );
  };

  const statusBadge = (status: string) => (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide ${STATUS_COLORS[status] ?? "bg-gray-100 text-gray-600"}`}
    >
      {STATUS_OPTIONS.find((s) => s.value === status)?.[isDA ? "labelDa" : "labelEn"] ?? status}
    </span>
  );

  const channelBadge = (channel: string | null) => {
    if (!channel) return <span className="text-muted-foreground text-xs">—</span>;
    const ch = CHANNELS.find((c) => c.value === channel);
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700 uppercase tracking-wide">
        {ch?.[isDA ? "labelDa" : "labelEn"] ?? channel}
      </span>
    );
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
              onClick={() => navigate("/admin-dashboard")}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                <MessageSquare className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-foreground">
                  {isDA ? "Brugerfeedback" : "User Feedback"}
                </h1>
                <p className="text-xs text-muted-foreground">
                  {isDA
                    ? "Se og administrer feedback fra brugere"
                    : "View and manage user feedback"}
                </p>
              </div>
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
                {isDA ? "Alle besvarelser" : "All Responses"} ({feedback.length})
              </h2>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="relative flex-1 sm:flex-initial sm:w-48">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <select
                    value={channelFilter}
                    onChange={(e) => setChannelFilter(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 appearance-none cursor-pointer"
                  >
                    {CHANNELS.map((ch) => (
                      <option key={ch.value} value={ch.value}>
                        {isDA ? ch.labelDa : ch.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="relative flex-1 sm:flex-initial sm:w-48">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder={isDA ? "Søg email..." : "Search email..."}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60"
                  />
                </div>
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
                      {isDA ? "Kanal" : "Channel"}
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                      {isDA ? "Prioriteter" : "Priorities"}
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide hidden md:table-cell">
                      {isDA ? "Besked" : "Message"}
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                      {isDA ? "Status" : "Status"}
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide hidden lg:table-cell">
                      {isDA ? "Dato" : "Date"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((entry) => (
                    <tr
                      key={entry.id}
                      className="border-b border-border/50 hover:bg-muted/20 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground text-sm truncate max-w-[180px]">
                          {entry.userEmail}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          ID: {entry.userId}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {channelBadge(entry.channel)}
                      </td>
                      <td className="px-4 py-3">
                        {renderPriorities(entry)}
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        {entry.customText ? (
                          <p className="text-xs text-foreground max-w-[200px] truncate" title={entry.customText}>
                            {entry.customText}
                          </p>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {statusLoading === entry.id ? (
                          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                        ) : (
                          <select
                            value={entry.status}
                            onChange={(e) =>
                              handleStatusChange(entry.id, e.target.value)
                            }
                            className="text-[11px] font-semibold rounded-full px-2 py-1 border-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand/30 appearance-none"
                            style={{
                              backgroundColor:
                                entry.status === "new" ? "#dbeafe" :
                                entry.status === "reviewed" ? "#dcfce7" :
                                entry.status === "in_progress" ? "#fef3c7" :
                                entry.status === "planned" ? "#f3e8ff" : "#f3f4f6",
                              color:
                                entry.status === "new" ? "#1d4ed8" :
                                entry.status === "reviewed" ? "#15803d" :
                                entry.status === "in_progress" ? "#b45309" :
                                entry.status === "planned" ? "#7e22ce" : "#4b5563",
                            }}
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s.value} value={s.value}>
                                {isDA ? s.labelDa : s.labelEn}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        <span className="text-muted-foreground text-xs">
                          {formatDate(entry.createdAt)}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {paginated.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-muted-foreground text-sm"
                      >
                        {search || channelFilter !== "all"
                          ? isDA
                            ? "Ingen feedback fundet"
                            : "No feedback found"
                          : isDA
                            ? "Ingen feedback endnu"
                            : "No feedback yet"}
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
                    ? `Side ${currentPage} af ${totalPages} (${feedback.length} besvarelser)`
                    : `Page ${currentPage} of ${totalPages} (${feedback.length} responses)`}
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
    </div>
  );
}
