import { useState, useEffect, useCallback, useMemo } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { AppHeader } from "@/components/app-header";
import {
  ArrowLeft,
  BarChart3,
  PieChart as PieChartIcon,
  MessageSquare,
  TrendingUp,
  Hash,
  AlertCircle,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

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

const VISIBLE_CHANNELS = ["x", "instagram", "facebook", "newsletter"];

const CHANNEL_LABELS: Record<string, { en: string; da: string }> = {
  x: { en: "X", da: "X" },
  instagram: { en: "Instagram", da: "Instagram" },
  facebook: { en: "Facebook", da: "Facebook" },
  newsletter: { en: "Newsletter", da: "Nyhedsbrev" },
};

const STATUS_OPTIONS = [
  { value: "all", labelEn: "All statuses", labelDa: "Alle statuser" },
  { value: "new", labelEn: "New", labelDa: "Ny" },
  { value: "reviewed", labelEn: "Reviewed", labelDa: "Gennemgået" },
  { value: "in_progress", labelEn: "In Progress", labelDa: "I gang" },
  { value: "planned", labelEn: "Planned", labelDa: "Planlagt" },
];

const BRAND_BLUE = "#4F6EF7";
const EMPTY_BAR = "#E5E3E0";


type DateRange = "today" | "7days" | "this_month" | "last_month";

function getDateRangeFilter(range: DateRange): { start: Date; end: Date } {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (range) {
    case "today":
      return { start: startOfDay, end: now };
    case "7days": {
      const s = new Date(startOfDay);
      s.setDate(s.getDate() - 6);
      return { start: s, end: now };
    }
    case "this_month":
      return {
        start: new Date(now.getFullYear(), now.getMonth(), 1),
        end: now,
      };
    case "last_month": {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { start: s, end: e };
    }
  }
}

export default function AdminFeedbackAnalytics() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const [, navigate] = useLocation();
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartType, setChartType] = useState<"bar" | "doughnut">("bar");
  const [dateRange, setDateRange] = useState<DateRange | "all">("all");
  const [channelFilter, setChannelFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const isDA = locale === "da";
  const labels = t.feedbackAnalytics;

  const fetchFeedback = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/feedback", { credentials: "include" });
      if (r.status === 403) {
        navigate("/app");
        return;
      }
      if (!r.ok) throw new Error("Failed to fetch feedback");
      const data = await r.json();
      setFeedback(data.feedback ?? []);
    } catch {
      setFeedback([]);
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (!user || user.role !== "admin") {
      navigate("/app");
      return;
    }
    fetchFeedback();
  }, [user, navigate, fetchFeedback]);

  const filtered = useMemo(() => {
    let items = feedback;

    if (channelFilter !== "all") {
      items = items.filter((f) => f.channel === channelFilter);
    } else {
      items = items.filter(
        (f) => f.channel && VISIBLE_CHANNELS.includes(f.channel)
      );
    }

    if (statusFilter !== "all") {
      items = items.filter((f) => f.status === statusFilter);
    }

    if (dateRange !== "all") {
      const { start, end } = getDateRangeFilter(dateRange);
      items = items.filter((f) => {
        if (!f.createdAt) return false;
        const d = new Date(f.createdAt);
        return d >= start && d <= end;
      });
    }

    return items;
  }, [feedback, channelFilter, statusFilter, dateRange]);

  const channelCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    VISIBLE_CHANNELS.forEach((ch) => (counts[ch] = 0));
    filtered.forEach((f) => {
      if (f.channel && VISIBLE_CHANNELS.includes(f.channel)) {
        counts[f.channel] = (counts[f.channel] || 0) + 1;
      }
    });
    return counts;
  }, [filtered]);

  const totalReviews = filtered.length;

  const mostReviewedChannel = useMemo(() => {
    let max = 0;
    let best = "";
    Object.entries(channelCounts).forEach(([ch, count]) => {
      if (count > max) {
        max = count;
        best = ch;
      }
    });
    return max > 0
      ? CHANNEL_LABELS[best]?.[isDA ? "da" : "en"] ?? best
      : "—";
  }, [channelCounts, isDA]);

  const noReviewsPlatforms = useMemo(() => {
    const empty = VISIBLE_CHANNELS.filter((ch) => channelCounts[ch] === 0);
    if (empty.length === 0) return "—";
    return empty
      .map((ch) => CHANNEL_LABELS[ch]?.[isDA ? "da" : "en"] ?? ch)
      .join(", ");
  }, [channelCounts, isDA]);

  const barData = useMemo(() => {
    return VISIBLE_CHANNELS.map((ch) => ({
      channel: CHANNEL_LABELS[ch]?.[isDA ? "da" : "en"] ?? ch,
      count: channelCounts[ch] || 0,
      hasData: (channelCounts[ch] || 0) > 0,
    }));
  }, [channelCounts, isDA]);

  const pieData = useMemo(() => {
    return VISIBLE_CHANNELS.filter((ch) => channelCounts[ch] > 0).map(
      (ch) => ({
        name: CHANNEL_LABELS[ch]?.[isDA ? "da" : "en"] ?? ch,
        value: channelCounts[ch],
        fill: BRAND_BLUE,
      })
    );
  }, [channelCounts, isDA]);

  const dateRangeOptions = [
    { value: "all", label: labels.allTime },
    { value: "today", label: labels.today },
    { value: "7days", label: labels.last7Days },
    { value: "this_month", label: labels.thisMonth },
    { value: "last_month", label: labels.lastMonth },
  ];

  const channelFilterOptions = [
    { value: "all", label: labels.allChannels },
    ...VISIBLE_CHANNELS.map((ch) => ({
      value: ch,
      label: CHANNEL_LABELS[ch]?.[isDA ? "da" : "en"] ?? ch,
    })),
  ];

  if (loading) {
    return (
      <div className="h-screen bg-[#EDECEA] flex flex-col overflow-hidden">
        <AppHeader />
        <div className="flex-1 overflow-auto">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-lg bg-gray-200 animate-pulse" />
              <div className="space-y-1.5">
                <div className="h-5 w-40 bg-gray-200 rounded animate-pulse" />
                <div className="h-3 w-56 bg-gray-200 rounded animate-pulse" />
              </div>
            </div>
            <div className="flex gap-2 mb-6">
              <div className="h-9 w-28 bg-gray-200 rounded-full animate-pulse" />
              <div className="h-9 w-28 bg-gray-200 rounded-full animate-pulse" />
              <div className="h-9 w-28 bg-gray-200 rounded-full animate-pulse" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-xl bg-white border border-gray-200 p-5 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-gray-200 animate-pulse shrink-0" />
                  <div className="space-y-2 flex-1">
                    <div className="h-3 w-24 bg-gray-200 rounded animate-pulse" />
                    <div className="h-7 w-16 bg-gray-200 rounded animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-white border border-gray-200 p-6">
              <div className="h-4 w-40 bg-gray-200 rounded animate-pulse mb-6" />
              <div className="h-[320px] bg-gray-100 rounded-lg animate-pulse" />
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
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="flex items-center gap-3 mb-6">
            <button
              onClick={() => navigate("/admin/feedback")}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/60 transition-colors"
              aria-label={isDA ? "Tilbage" : "Back"}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                <BarChart3 className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-foreground">
                  {labels.title}
                </h1>
                <p className="text-xs text-muted-foreground">
                  {labels.subtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRange | "all")}
              className="px-3 py-2 text-sm rounded-full border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 appearance-none cursor-pointer"
              aria-label={isDA ? "Datointerval" : "Date range"}
            >
              {dateRangeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-full border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 appearance-none cursor-pointer"
              aria-label={isDA ? "Kanal" : "Channel"}
            >
              {channelFilterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-full border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 appearance-none cursor-pointer"
              aria-label="Status"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {isDA ? s.labelDa : s.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="rounded-xl bg-white border border-gray-200 p-5 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                <Hash className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                  {labels.totalReviews}
                </p>
                <p className="text-2xl font-bold text-foreground mt-0.5">
                  {totalReviews}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-gray-200 p-5 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-green-50 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                  {labels.mostReviewed}
                </p>
                <p className="text-2xl font-bold text-foreground mt-0.5">
                  {mostReviewedChannel}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-gray-200 p-5 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                  {labels.noReviews}
                </p>
                <p className="text-lg font-bold text-foreground mt-0.5 leading-snug">
                  {noReviewsPlatforms}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white border border-gray-200 overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                {labels.reviewsByPlatform || (isDA ? "Besvarelser pr. platform" : "Reviews by platform")}
              </h2>
              <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
                <button
                  onClick={() => setChartType("bar")}
                  className={`p-1.5 rounded-md transition-colors ${
                    chartType === "bar"
                      ? "bg-white shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  aria-label={labels.barChart || (isDA ? "Søjlediagram" : "Bar chart")}
                >
                  <BarChart3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setChartType("doughnut")}
                  className={`p-1.5 rounded-md transition-colors ${
                    chartType === "doughnut"
                      ? "bg-white shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  aria-label={labels.doughnutChart || (isDA ? "Cirkeldiagram" : "Doughnut chart")}
                >
                  <PieChartIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6">
              {totalReviews === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <MessageSquare className="w-10 h-10 text-gray-300 mb-3" />
                  <p className="text-sm text-muted-foreground">
                    {labels.noData || (isDA ? "Ingen data at vise" : "No data to display")}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {labels.noDataHint ||
                      (isDA
                        ? "Juster filtre eller vent på flere besvarelser"
                        : "Adjust filters or wait for more responses")}
                  </p>
                </div>
              ) : chartType === "bar" ? (
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={barData}
                      margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#E5E3E0"
                      />
                      <XAxis
                        dataKey="channel"
                        tick={{ fontSize: 12, fill: "#888" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 12, fill: "#888" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(0,0,0,0.04)" }}
                        contentStyle={{
                          backgroundColor: "#fff",
                          border: "1px solid #e5e5e5",
                          borderRadius: "8px",
                          fontSize: "12px",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                        }}
                        formatter={(value: number) => [
                          value,
                          labels.reviews || (isDA ? "besvarelser" : "reviews"),
                        ]}
                      />
                      <Bar
                        dataKey="count"
                        radius={[6, 6, 0, 0]}
                        animationDuration={600}
                        animationEasing="ease-out"
                      >
                        {barData.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.hasData ? BRAND_BLUE : EMPTY_BAR}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[320px] flex items-center justify-center">
                  {pieData.length === 0 ? (
                    <div className="text-center">
                      <MessageSquare className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                      <p className="text-sm text-muted-foreground">
                        {labels.noData || (isDA ? "Ingen data at vise" : "No data to display")}
                      </p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={70}
                          outerRadius={120}
                          paddingAngle={3}
                          dataKey="value"
                          animationDuration={600}
                          animationEasing="ease-out"
                        >
                          {pieData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} stroke="none" />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#fff",
                            border: "1px solid #e5e5e5",
                            borderRadius: "8px",
                            fontSize: "12px",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                          }}
                          formatter={(value: number) => [
                            value,
                            labels.reviews || (isDA ? "besvarelser" : "reviews"),
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}
            </div>

            {chartType === "doughnut" && pieData.length > 0 && (
              <div className="px-6 pb-4 flex flex-wrap items-center justify-center gap-4">
                {pieData.map((entry, idx) => (
                  <div key={idx} className="flex items-center gap-1.5 text-xs">
                    <div
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: entry.fill }}
                    />
                    <span className="text-muted-foreground">
                      {entry.name} ({entry.value})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
