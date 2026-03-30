import { useState, useEffect, useCallback } from "react";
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
  ChevronDown,
  ChevronUp,
  X,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";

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

const STATUS_COLORS: Record<string, { bg: string; text: string; ring: string }> = {
  new: { bg: "bg-blue-50", text: "text-blue-700", ring: "ring-blue-600/10" },
  reviewed: { bg: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-600/10" },
  in_progress: { bg: "bg-amber-50", text: "text-amber-700", ring: "ring-amber-600/10" },
  planned: { bg: "bg-violet-50", text: "text-violet-700", ring: "ring-violet-600/10" },
};

const CHANNEL_BADGE_COLORS: Record<string, { bg: string; text: string }> = {
  x: { bg: "bg-gray-900", text: "text-white" },
  instagram: { bg: "bg-pink-50", text: "text-pink-700" },
  facebook: { bg: "bg-blue-50", text: "text-blue-700" },
  vip: { bg: "bg-violet-50", text: "text-violet-700" },
  newsletter: { bg: "bg-gray-100", text: "text-gray-600" },
};

const FALLBACK_FEATURE_LABELS: Record<string, { en: string; da: string }> = {
  linkedin_profile: { en: "LinkedIn Profile", da: "LinkedIn profil" },
  multi_channel: { en: "Multi-Channel", da: "Multi-kanal" },
  icon_image: { en: "Icon & Image", da: "Ikon & billede" },
};

export default function AdminFeedback() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const [, navigate] = useLocation();
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [statusLoading, setStatusLoading] = useState<number | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());

  const isDA = locale === "da";
  const channelFeaturesMap = t.featurePriority?.channelFeatures as Record<string, Record<string, string>> | undefined;

  const getFeatureLabel = (key: string, channel: string | null): string => {
    if (channel && channelFeaturesMap?.[channel]?.[key]) {
      return channelFeaturesMap[channel][key];
    }
    return FALLBACK_FEATURE_LABELS[key]?.[isDA ? "da" : "en"] ?? key;
  };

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

  const toggleExpanded = (id: number) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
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
          const label = getFeatureLabel(key, entry.channel);
          return (
            <div key={key} className="flex items-center gap-2 py-0.5">
              <span className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-md bg-foreground/[0.06] text-foreground/60 text-[10px] font-semibold shrink-0 tabular-nums">
                {val}
              </span>
              <span className="text-[12px] text-foreground/80">{label}</span>
            </div>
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
    if (priorities.length === 0) return <span className="text-gray-400 text-xs">—</span>;
    return (
      <div className="flex flex-col gap-0.5">
        {priorities.map((p, i) => (
          <div key={i} className="flex items-center gap-2 py-0.5">
            <span className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-md bg-foreground/[0.06] text-foreground/60 text-[10px] font-semibold shrink-0 tabular-nums">
              {i + 1}
            </span>
            <span className="text-[12px] text-foreground/80">
              {getFeatureLabel(p!, entry.channel)}
            </span>
          </div>
        ))}
      </div>
    );
  };

  const channelBadge = (channel: string | null) => {
    if (!channel) return <span className="text-gray-400 text-xs">—</span>;
    const ch = CHANNELS.find((c) => c.value === channel);
    const colors = CHANNEL_BADGE_COLORS[channel] ?? { bg: "bg-gray-100", text: "text-gray-600" };
    return (
      <span className={cn(
        "inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide",
        colors.bg,
        colors.text
      )}>
        {ch?.[isDA ? "labelDa" : "labelEn"] ?? channel}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="h-screen bg-[#EDECEA] flex flex-col overflow-hidden">
        <AppHeader />
        <div className="flex-1 overflow-auto">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-9 h-9 rounded-xl bg-gray-200/60 animate-pulse" />
              <div className="space-y-2">
                <div className="h-[17px] w-36 bg-gray-200/60 rounded-md animate-pulse" />
                <div className="h-3 w-44 bg-gray-200/60 rounded-md animate-pulse" />
              </div>
            </div>
            <div className="rounded-2xl border border-gray-200/60 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-4 w-28 bg-gray-100 rounded-md animate-pulse" />
                  <div className="h-7 w-20 bg-gray-100 rounded-lg animate-pulse" />
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-28 bg-gray-100 rounded-lg animate-pulse" />
                  <div className="h-9 w-44 bg-gray-100 rounded-lg animate-pulse" />
                </div>
              </div>
              <div className="border-b border-gray-100 bg-gray-50/50 px-5 py-3 flex gap-5">
                {["w-16", "w-14", "w-20", "w-24", "w-14", "w-20"].map((w, i) => (
                  <div key={i} className={`h-3 ${w} bg-gray-100 rounded-md animate-pulse`} />
                ))}
              </div>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className={`px-5 py-3 border-b border-gray-100/80 flex items-center gap-5 ${i % 2 === 1 ? "bg-gray-50/30" : ""}`}>
                  <div className="w-[200px] space-y-1.5 shrink-0">
                    <div className="h-3.5 w-32 bg-gray-100 rounded-md animate-pulse" />
                    <div className="h-2.5 w-12 bg-gray-100 rounded-md animate-pulse" />
                  </div>
                  <div className="w-[100px] shrink-0">
                    <div className="h-6 w-16 bg-gray-100 rounded-md animate-pulse" />
                  </div>
                  <div className="w-[220px] space-y-1.5 shrink-0">
                    <div className="h-3 w-28 bg-gray-100 rounded-md animate-pulse" />
                    <div className="h-3 w-24 bg-gray-100 rounded-md animate-pulse" />
                  </div>
                  <div className="flex-1">
                    <div className="h-3 w-full bg-gray-100 rounded-md animate-pulse" />
                    <div className="h-3 w-2/3 bg-gray-100 rounded-md animate-pulse mt-1.5" />
                  </div>
                  <div className="w-[120px] shrink-0">
                    <div className="h-6 w-14 bg-gray-100 rounded-md animate-pulse" />
                  </div>
                  <div className="w-[150px] shrink-0 hidden lg:block">
                    <div className="h-3 w-24 bg-gray-100 rounded-md animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-[#EDECEA] flex flex-col overflow-hidden">
      <AppHeader />
      <div className="flex-1 overflow-auto">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10">

          <div className="flex items-center gap-3 mb-8">
            <button
              onClick={() => navigate("/admin-dashboard")}
              className="p-2 rounded-xl text-gray-400 hover:text-foreground hover:bg-white/80 transition-all duration-200"
            >
              <ArrowLeft className="w-[18px] h-[18px]" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center">
                <MessageSquare className="w-[18px] h-[18px] text-blue-600" />
              </div>
              <div>
                <h1 className="text-[17px] font-semibold text-foreground tracking-tight">
                  {isDA ? "Brugerfeedback" : "User Feedback"}
                </h1>
                <p className="text-xs text-gray-500 mt-0.5">
                  {isDA
                    ? `${feedback.length} besvarelser i alt`
                    : `${feedback.length} responses total`}
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 mb-6 flex items-start justify-between gap-3">
              <p className="text-sm text-red-700">{error}</p>
              <button
                onClick={() => setError(null)}
                className="text-red-400 hover:text-red-600 transition-colors shrink-0 p-0.5 rounded-md hover:bg-red-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="rounded-2xl border border-gray-200/60 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-[14px] font-semibold text-foreground">
                  {isDA ? "Alle besvarelser" : "All Responses"}
                </h2>
                <button
                  onClick={() => navigate("/admin/feedback/analytics")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg border border-gray-200/80 bg-white hover:bg-gray-50 text-gray-500 hover:text-foreground transition-all duration-200 hover:shadow-sm"
                >
                  <BarChart3 className="w-3 h-3" />
                  {isDA ? "Analyse" : "Analytics"}
                </button>
              </div>
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <select
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                  className={cn(
                    "px-3.5 py-2 text-[13px] font-medium rounded-lg border cursor-pointer transition-all duration-200 appearance-none outline-none",
                    channelFilter !== "all"
                      ? "border-foreground/20 bg-foreground text-white"
                      : "border-gray-200/80 bg-gray-50/80 text-gray-600 hover:bg-gray-100"
                  )}
                >
                  {CHANNELS.map((ch) => (
                    <option key={ch.value} value={ch.value}>
                      {isDA ? ch.labelDa : ch.labelEn}
                    </option>
                  ))}
                </select>
                <div className="relative flex-1 sm:flex-initial sm:w-52">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder={isDA ? "Søg email..." : "Search email..."}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-[13px] rounded-lg border border-gray-200/80 bg-gray-50/80 text-foreground placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-foreground/10 focus:border-gray-300 focus:bg-white transition-all duration-200"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/50">
                    <th className="text-left px-5 py-3 font-medium text-gray-400 text-[11px] uppercase tracking-wider w-[200px]">
                      {isDA ? "Bruger" : "User"}
                    </th>
                    <th className="text-left px-5 py-3 font-medium text-gray-400 text-[11px] uppercase tracking-wider w-[100px]">
                      {isDA ? "Kanal" : "Channel"}
                    </th>
                    <th className="text-left px-5 py-3 font-medium text-gray-400 text-[11px] uppercase tracking-wider w-[220px]">
                      {isDA ? "Prioriteter" : "Priorities"}
                    </th>
                    <th className="text-left px-5 py-3 font-medium text-gray-400 text-[11px] uppercase tracking-wider">
                      {isDA ? "Besked" : "Message"}
                    </th>
                    <th className="text-left px-5 py-3 font-medium text-gray-400 text-[11px] uppercase tracking-wider w-[120px]">
                      {isDA ? "Status" : "Status"}
                    </th>
                    <th className="text-left px-5 py-3 font-medium text-gray-400 text-[11px] uppercase tracking-wider hidden lg:table-cell w-[150px]">
                      {isDA ? "Dato" : "Date"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((entry, rowIdx) => {
                    const isExpanded = expandedRows.has(entry.id);
                    const hasLongText = entry.customText && entry.customText.length > 80;
                    const statusStyle = STATUS_COLORS[entry.status] ?? { bg: "bg-gray-100", text: "text-gray-600", ring: "ring-gray-600/10" };

                    return (
                      <tr
                        key={entry.id}
                        className={cn(
                          "border-b border-gray-100/80 hover:bg-blue-50/30 transition-colors duration-150 group",
                          rowIdx % 2 === 1 && "bg-gray-50/30"
                        )}
                      >
                        <td className="px-5 py-2.5 align-top">
                          <p className="font-medium text-foreground text-[13px] truncate max-w-[180px]">
                            {entry.userEmail}
                          </p>
                          <p className="text-[11px] text-gray-400 mt-0.5 tabular-nums">
                            ID: {entry.userId}
                          </p>
                        </td>
                        <td className="px-5 py-2.5 align-top">
                          {channelBadge(entry.channel)}
                        </td>
                        <td className="px-5 py-2.5 align-top">
                          {renderPriorities(entry)}
                        </td>
                        <td className="px-5 py-2.5 align-top">
                          {entry.customText ? (
                            <div>
                              <p className={cn(
                                "text-[12px] text-foreground/70 leading-relaxed",
                                !isExpanded && hasLongText && "line-clamp-2"
                              )}>
                                {entry.customText}
                              </p>
                              {hasLongText && (
                                <button
                                  onClick={() => toggleExpanded(entry.id)}
                                  className="inline-flex items-center gap-0.5 mt-1.5 text-[11px] text-foreground/50 hover:text-foreground font-medium transition-colors duration-200"
                                >
                                  {isExpanded ? (
                                    <>
                                      {isDA ? "Vis mindre" : "Show less"}
                                      <ChevronUp className="w-3 h-3" />
                                    </>
                                  ) : (
                                    <>
                                      {isDA ? "Vis mere" : "Show more"}
                                      <ChevronDown className="w-3 h-3" />
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-400 text-xs">—</span>
                          )}
                        </td>
                        <td className="px-5 py-2.5 align-top">
                          {statusLoading === entry.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />
                          ) : (
                            <select
                              value={entry.status}
                              onChange={(e) =>
                                handleStatusChange(entry.id, e.target.value)
                              }
                              className={cn(
                                "text-[11px] font-semibold rounded-md px-2.5 py-1 ring-1 border-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-foreground/10 appearance-none transition-colors duration-200",
                                statusStyle.bg,
                                statusStyle.text,
                                statusStyle.ring
                              )}
                            >
                              {STATUS_OPTIONS.map((s) => (
                                <option key={s.value} value={s.value}>
                                  {isDA ? s.labelDa : s.labelEn}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className="px-5 py-2.5 align-top hidden lg:table-cell">
                          <span className="text-gray-400 text-[12px] tabular-nums">
                            {formatDate(entry.createdAt)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {paginated.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-16 text-center"
                      >
                        <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center mb-4 mx-auto">
                          <MessageSquare className="w-6 h-6 text-gray-300" />
                        </div>
                        <p className="text-sm font-medium text-gray-500">
                          {search || channelFilter !== "all"
                            ? isDA
                              ? "Ingen feedback fundet"
                              : "No feedback found"
                            : isDA
                              ? "Ingen feedback endnu"
                              : "No feedback yet"}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          {search || channelFilter !== "all"
                            ? isDA ? "Prøv at ændre dine filtre" : "Try adjusting your filters"
                            : isDA ? "Feedback vises her når det er modtaget" : "Feedback will appear here when received"}
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-5 py-3.5 border-t border-gray-100 flex items-center justify-between">
                <p className="text-[12px] text-gray-400 tabular-nums">
                  {isDA
                    ? `Side ${currentPage} af ${totalPages}`
                    : `Page ${currentPage} of ${totalPages}`}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="p-2 rounded-lg border border-gray-200/80 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:border-gray-200/80 transition-all duration-200 min-w-[34px] min-h-[34px] flex items-center justify-center"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                    className="p-2 rounded-lg border border-gray-200/80 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:border-gray-200/80 transition-all duration-200 min-w-[34px] min-h-[34px] flex items-center justify-center"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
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
