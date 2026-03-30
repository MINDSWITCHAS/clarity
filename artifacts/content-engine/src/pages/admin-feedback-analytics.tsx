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

const STATUS_VALUES = ["all", "new", "reviewed", "in_progress", "planned"] as const;

const PLATFORM_COLORS: Record<string, string> = {
  x: "#1D1D1F",
  instagram: "#E1306C",
  facebook: "#1877F2",
  newsletter: "#8B8B8E",
};
const EMPTY_BAR = "#E8E6E3";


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
      color: PLATFORM_COLORS[ch] ?? "#4F6EF7",
    }));
  }, [channelCounts, isDA]);

  const pieData = useMemo(() => {
    return VISIBLE_CHANNELS.filter((ch) => channelCounts[ch] > 0).map(
      (ch) => ({
        name: CHANNEL_LABELS[ch]?.[isDA ? "da" : "en"] ?? ch,
        value: channelCounts[ch],
        fill: PLATFORM_COLORS[ch] ?? "#4F6EF7",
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

  const filterSelectClass = (isActive: boolean) =>
    `px-4 py-2 text-[13px] font-medium rounded-full border cursor-pointer transition-all duration-200 appearance-none outline-none ${
      isActive
        ? "border-foreground/20 bg-foreground text-white shadow-sm"
        : "border-gray-200/80 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50 hover:shadow-sm"
    }`;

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
                <div className="h-3 w-52 bg-gray-200/60 rounded-md animate-pulse" />
              </div>
            </div>
            <div className="flex gap-2 mb-8">
              <div className="h-9 w-28 bg-gray-200/60 rounded-full animate-pulse" />
              <div className="h-9 w-28 bg-gray-200/60 rounded-full animate-pulse" />
              <div className="h-9 w-28 bg-gray-200/60 rounded-full animate-pulse" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-2xl bg-white border border-gray-200/60 p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-gray-100 animate-pulse shrink-0" />
                    <div className="space-y-2.5 flex-1">
                      <div className="h-3 w-20 bg-gray-100 rounded-md animate-pulse" />
                      <div className="h-7 w-14 bg-gray-100 rounded-md animate-pulse" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-2xl bg-white border border-gray-200/60 shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div className="h-4 w-36 bg-gray-100 rounded-md animate-pulse" />
                <div className="h-8 w-20 bg-gray-100 rounded-lg animate-pulse" />
              </div>
              <div className="p-6 sm:p-8">
                <div className="h-[340px] bg-gray-50 rounded-xl animate-pulse" />
              </div>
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
              onClick={() => navigate("/admin/feedback")}
              className="p-2 rounded-xl text-gray-400 hover:text-foreground hover:bg-white/80 transition-all duration-200"
              aria-label={labels.back}
            >
              <ArrowLeft className="w-[18px] h-[18px]" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center">
                <BarChart3 className="w-[18px] h-[18px] text-blue-600" />
              </div>
              <div>
                <h1 className="text-[17px] font-semibold text-foreground tracking-tight">
                  {labels.title}
                </h1>
                <p className="text-xs text-gray-500 mt-0.5">
                  {labels.subtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-8">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRange | "all")}
              className={filterSelectClass(dateRange !== "all")}
              aria-label={labels.dateRangeLabel}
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
              className={filterSelectClass(channelFilter !== "all")}
              aria-label={labels.channelLabel}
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
              className={filterSelectClass(statusFilter !== "all")}
              aria-label={labels.statusLabel}
            >
              {STATUS_VALUES.map((val) => {
                const statusLabelMap: Record<string, string> = {
                  all: labels.allStatuses,
                  new: labels.statusNew,
                  reviewed: labels.statusReviewed,
                  in_progress: labels.statusInProgress,
                  planned: labels.statusPlanned,
                };
                return (
                  <option key={val} value={val}>
                    {statusLabelMap[val] ?? val}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <div className="rounded-2xl bg-white border border-gray-200/60 p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] transition-shadow duration-300">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                  <Hash className="w-[18px] h-[18px] text-blue-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">
                    {labels.totalReviews}
                  </p>
                  <p className="text-[28px] font-bold text-foreground leading-none mt-1 tabular-nums">
                    {totalReviews}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-gray-200/60 p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] transition-shadow duration-300">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-[18px] h-[18px] text-emerald-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">
                    {labels.mostReviewed}
                  </p>
                  <p className="text-[28px] font-bold text-foreground leading-none mt-1">
                    {mostReviewedChannel}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-gray-200/60 p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] transition-shadow duration-300">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-[18px] h-[18px] text-amber-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">
                    {labels.noReviews}
                  </p>
                  <p className="text-xl font-bold text-foreground leading-tight mt-1">
                    {noReviewsPlatforms}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-gray-200/60 shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-foreground">
                {labels.reviewsByPlatform}
              </h2>
              <div className="flex items-center gap-0.5 bg-gray-100/80 rounded-lg p-0.5">
                <button
                  onClick={() => setChartType("bar")}
                  className={`p-2 rounded-[7px] transition-all duration-200 ${
                    chartType === "bar"
                      ? "bg-white shadow-sm text-foreground"
                      : "text-gray-400 hover:text-gray-600"
                  }`}
                  aria-label={labels.barChart}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setChartType("doughnut")}
                  className={`p-2 rounded-[7px] transition-all duration-200 ${
                    chartType === "doughnut"
                      ? "bg-white shadow-sm text-foreground"
                      : "text-gray-400 hover:text-gray-600"
                  }`}
                  aria-label={labels.doughnutChart}
                >
                  <PieChartIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              {totalReviews === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center mb-4">
                    <MessageSquare className="w-6 h-6 text-gray-300" />
                  </div>
                  <p className="text-sm font-medium text-gray-500">
                    {labels.noData}
                  </p>
                  <p className="text-xs text-gray-400 mt-1.5 max-w-[240px]">
                    {labels.noDataHint}
                  </p>
                </div>
              ) : chartType === "bar" ? (
                <div className="h-[340px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={barData}
                      margin={{ top: 10, right: 10, left: -10, bottom: 5 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#F0EEEC"
                      />
                      <XAxis
                        dataKey="channel"
                        tick={{ fontSize: 12, fill: "#9CA3AF", fontWeight: 500 }}
                        axisLine={false}
                        tickLine={false}
                        dy={8}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#9CA3AF" }}
                        axisLine={false}
                        tickLine={false}
                        dx={-4}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(0,0,0,0.03)", radius: 8 }}
                        contentStyle={{
                          backgroundColor: "#fff",
                          border: "1px solid #f0f0f0",
                          borderRadius: "10px",
                          fontSize: "12px",
                          fontWeight: 500,
                          boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                          padding: "8px 12px",
                        }}
                        formatter={(value: number) => [
                          value,
                          labels.reviews,
                        ]}
                      />
                      <Bar
                        dataKey="count"
                        radius={[8, 8, 0, 0]}
                        barSize={28}
                        animationDuration={600}
                        animationEasing="ease-out"
                      >
                        {barData.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.hasData ? entry.color : EMPTY_BAR}
                            opacity={entry.hasData ? 0.85 : 0.5}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[340px] flex items-center justify-center">
                  {pieData.length === 0 ? (
                    <div className="text-center">
                      <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center mb-4 mx-auto">
                        <MessageSquare className="w-6 h-6 text-gray-300" />
                      </div>
                      <p className="text-sm font-medium text-gray-500">
                        {labels.noData}
                      </p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={75}
                          outerRadius={125}
                          paddingAngle={4}
                          dataKey="value"
                          animationDuration={600}
                          animationEasing="ease-out"
                          strokeWidth={0}
                        >
                          {pieData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} stroke="none" />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#fff",
                            border: "1px solid #f0f0f0",
                            borderRadius: "10px",
                            fontSize: "12px",
                            fontWeight: 500,
                            boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                            padding: "8px 12px",
                          }}
                          formatter={(value: number, name: string) => [
                            `${value} ${labels.reviews}`,
                            name,
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}
            </div>

            {chartType === "doughnut" && pieData.length > 0 && (
              <div className="px-6 pb-6 flex flex-wrap items-center justify-center gap-5">
                {pieData.map((entry, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-[13px]">
                    <div
                      className="w-3 h-3 rounded-[4px]"
                      style={{ backgroundColor: entry.fill }}
                    />
                    <span className="text-gray-600 font-medium">
                      {entry.name}
                    </span>
                    <span className="text-gray-400 tabular-nums">
                      {entry.value}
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
