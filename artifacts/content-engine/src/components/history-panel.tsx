import { useRef, useState } from "react";
import {
  useListGenerations,
  useDeleteGeneration,
  type GeneratedContentItem,
  type Generation,
} from "@workspace/api-client-react";
import { ResultCard } from "@/components/result-card";
import { InfoModal } from "@/components/info-modal";
import { Button } from "@/components/ui/button";
import {
  Repeat2,
  Clock,
  Trash2,
  RefreshCw,
  X,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  Minus,
  User,
  Briefcase,
  Tag,
  FileText,
  MessageSquare,
  GraduationCap,
  Camera,
  Sparkles,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useI18n } from "@/i18n/use-i18n";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TYPE_LABELS: Record<string, string> = {
  linkedin_post: "LinkedIn",
  x_post: "X",
  instagram_caption: "Instagram",
  facebook_post: "Facebook",
  presentation_outline: "Slides",
  content_pack: "Pack",
  linkedin_angles: "3 Vinkler",
};

const ALL_POST_TYPES = [
  "Personal",
  "Professional insight",
  "Sales",
  "Case",
  "Opinion",
  "Behind the scenes",
  "Educational",
  "Offer / campaign",
] as const;

type IconComponent = React.ComponentType<{ className?: string }>;

const POST_TYPE_ICONS: Record<string, IconComponent> = {
  Personal: User,
  "Professional insight": Briefcase,
  Sales: Tag,
  Case: FileText,
  Opinion: MessageSquare,
  "Behind the scenes": Camera,
  Educational: GraduationCap,
  "Offer / campaign": Tag,
};

const PERFORMANCE_VALUES = ["underperformer", "expected", "overperformer"] as const;
type PerformanceValue = (typeof PERFORMANCE_VALUES)[number];

const READINESS_THRESHOLD = 25;
const PATTERNS_MIN = 5;

type RelativeTimeT = { justNow: string; minutesAgo: string; hoursAgo: string; yesterday: string; daysAgo: string };

function formatRelativeTime(dateStr: string, rt: RelativeTimeT, locale: string): string {
  const date = new Date(dateStr);
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);
  if (mins < 1) return rt.justNow;
  if (mins < 60) return `${mins}${rt.minutesAgo}`;
  if (hours < 24) return `${hours}${rt.hoursAgo}`;
  if (days === 1) return rt.yesterday;
  if (days < 7) return `${days}${rt.daysAgo}`;
  return date.toLocaleDateString(locale === "da" ? "da-DK" : "en-GB", { day: "numeric", month: "short" });
}

function getOutputTypes(outputs: GeneratedContentItem[]): string[] {
  return [...new Set(outputs.map((o) => o.type))];
}

// ─── Readiness Bar ────────────────────────────────────────────────────────────

function ReadinessBar({ count, t }: { count: number; t: ReturnType<typeof useI18n>["t"] }) {
  const rd = t.history.readiness;
  const progress = Math.min(count / READINESS_THRESHOLD, 1);
  const pct = Math.round(progress * 100);
  const state: "early" | "building" | "ready" =
    count >= READINESS_THRESHOLD ? "ready" : count >= 10 ? "building" : "early";

  const barColor =
    state === "ready" ? "bg-emerald-500" : state === "building" ? "bg-amber-400" : "bg-muted-foreground/25";
  const stateColor =
    state === "ready" ? "text-emerald-600" : state === "building" ? "text-amber-500" : "text-muted-foreground/50";

  return (
    <div className="px-3 pt-3 pb-1 shrink-0">
      <div className="bg-muted/30 border border-border/40 rounded-xl px-3 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10.5px] font-semibold text-foreground/60 uppercase tracking-wide leading-none">
            {rd.title}
          </span>
          <InfoModal title={rd.infoTitle} body={rd.infoBody} />
        </div>
        <div className="space-y-1">
          <div className="h-1.5 w-full rounded-full bg-border/40 overflow-hidden">
            <div className={cn("h-full rounded-full transition-all duration-700", barColor)} style={{ width: `${pct}%` }} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground">
              {rd.count.replace("{count}", String(count)).replace("{threshold}", String(READINESS_THRESHOLD))}
            </span>
            <span className={cn("text-[10px] font-semibold", stateColor)}>
              {state === "ready" ? "✓ Ready" : `${pct}%`}
            </span>
          </div>
        </div>
        <p className="text-[10.5px] text-muted-foreground/80 leading-relaxed">{rd.states[state]}</p>
      </div>
    </div>
  );
}

// ─── Post Type Badge ──────────────────────────────────────────────────────────

function PostTypeBadge({
  genId,
  postType,
  onChange,
  t,
  size = "sm",
}: {
  genId: number;
  postType: string | null | undefined;
  onChange: (id: number, type: string) => void;
  t: ReturnType<typeof useI18n>["t"];
  size?: "sm" | "xs";
}) {
  const [open, setOpen] = useState(false);
  const selectRef = useRef<HTMLSelectElement>(null);
  const labels = t.history.postTypeLabels as Record<string, string>;
  const display = postType ? (labels[postType] ?? postType) : "—";
  const Icon = postType ? (POST_TYPE_ICONS[postType] ?? FileText) : null;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setOpen(true);
    setTimeout(() => selectRef.current?.focus(), 10);
  };

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    e.stopPropagation();
    onChange(genId, e.target.value);
    setOpen(false);
  };

  const handleBlur = () => setOpen(false);

  if (open) {
    return (
      <select
        ref={selectRef}
        defaultValue={postType ?? ""}
        onChange={handleChange}
        onBlur={handleBlur}
        onClick={(e) => e.stopPropagation()}
        className="text-[9.5px] font-medium bg-card border border-brand/40 text-foreground rounded px-1 py-0.5 outline-none ring-1 ring-brand/30 cursor-pointer max-w-[130px]"
        autoFocus
      >
        {ALL_POST_TYPES.map((pt) => (
          <option key={pt} value={pt}>
            {labels[pt] ?? pt}
          </option>
        ))}
      </select>
    );
  }

  const textClass = size === "xs" ? "text-[9px]" : "text-[9.5px]";
  const iconClass = size === "xs" ? "w-2.5 h-2.5" : "w-3 h-3";

  return (
    <button
      type="button"
      onClick={handleClick}
      title={t.history.postTypeChange}
      className={cn(
        "flex items-center gap-1 bg-brand/8 text-brand/80 px-1.5 py-0.5 rounded font-medium hover:bg-brand/15 transition-colors border border-brand/15 max-w-[130px]",
        textClass
      )}
    >
      {Icon && <Icon className={cn(iconClass, "shrink-0")} />}
      <span className="truncate">{display}</span>
      <ChevronDown className={cn("shrink-0 opacity-60", size === "xs" ? "w-2 h-2" : "w-2.5 h-2.5")} />
    </button>
  );
}

// ─── Performance Badge ────────────────────────────────────────────────────────

function PerformanceBadge({
  genId,
  value,
  onChange,
  t,
}: {
  genId: number;
  value: string | null | undefined;
  onChange: (id: number, val: string) => void;
  t: ReturnType<typeof useI18n>["t"];
}) {
  const perf = (t.history as Record<string, unknown>).performance as Record<string, string>;

  if (!value) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onChange(genId, "expected");
        }}
        className="flex items-center gap-0.5 text-[9px] text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors px-1 py-0.5 rounded border border-transparent hover:border-border/40"
        title={perf.prompt}
      >
        <Minus className="w-2.5 h-2.5" />
        <span>{perf.notSet}</span>
      </button>
    );
  }

  const config = {
    overperformer: {
      icon: TrendingUp,
      label: perf.overperformer,
      className: "bg-emerald-500/10 text-emerald-600 border-emerald-300/40 dark:text-emerald-400",
    },
    expected: {
      icon: Minus,
      label: perf.expected,
      className: "bg-muted text-muted-foreground border-border/40",
    },
    underperformer: {
      icon: TrendingDown,
      label: perf.underperformer,
      className: "bg-amber-500/10 text-amber-600 border-amber-300/40 dark:text-amber-400",
    },
  };

  const c = config[value as PerformanceValue] ?? config.expected;
  const Icon = c.icon;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        const next = value === "underperformer" ? "expected" : value === "expected" ? "overperformer" : "underperformer";
        onChange(genId, next);
      }}
      title={perf.prompt}
      className={cn(
        "flex items-center gap-1 text-[9px] font-medium px-1.5 py-0.5 rounded border transition-colors",
        c.className
      )}
    >
      <Icon className="w-2.5 h-2.5 shrink-0" />
      <span>{c.label}</span>
    </button>
  );
}

// ─── Performance Selector (detail view) ──────────────────────────────────────

function PerformanceSelector({
  genId,
  value,
  onChange,
  t,
}: {
  genId: number;
  value: string | null | undefined;
  onChange: (id: number, val: string) => void;
  t: ReturnType<typeof useI18n>["t"];
}) {
  const perf = (t.history as Record<string, unknown>).performance as Record<string, string>;

  const options: Array<{ val: PerformanceValue; icon: IconComponent; activeClass: string }> = [
    { val: "underperformer", icon: TrendingDown, activeClass: "bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-950 dark:border-amber-700 dark:text-amber-400" },
    { val: "expected", icon: Minus, activeClass: "bg-muted border-border text-foreground" },
    { val: "overperformer", icon: TrendingUp, activeClass: "bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950 dark:border-emerald-700 dark:text-emerald-400" },
  ];

  return (
    <div className="shrink-0 px-5 py-2.5 border-b border-border/30 bg-muted/[0.04]">
      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/50 mb-2">
        {perf.label}
      </p>
      <div className="flex gap-1.5">
        {options.map(({ val, icon: Icon, activeClass }) => (
          <button
            key={val}
            type="button"
            onClick={(e) => { e.stopPropagation(); onChange(genId, val); }}
            className={cn(
              "flex items-center gap-1 text-[10px] font-medium px-2.5 py-1 rounded-lg border transition-all",
              value === val
                ? activeClass
                : "border-border/40 text-muted-foreground hover:border-border hover:text-foreground/70"
            )}
          >
            <Icon className="w-3 h-3 shrink-0" />
            {perf[val]}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Pattern Insights ─────────────────────────────────────────────────────────

function PatternInsights({
  generations,
  localPostTypes,
  localPerformance,
  t,
}: {
  generations: Generation[];
  localPostTypes: Record<number, string>;
  localPerformance: Record<number, string>;
  t: ReturnType<typeof useI18n>["t"];
}) {
  const pat = t.history.patterns as Record<string, string>;
  const labels = t.history.postTypeLabels as Record<string, string>;

  const typeCounts: Record<string, number> = {};
  const perfByType: Record<string, { over: number; under: number; total: number }> = {};

  for (const gen of generations) {
    const pt = localPostTypes[gen.id] ?? gen.postType ?? "Professional insight";
    const perf = localPerformance[gen.id] ?? gen.performanceSignal ?? null;
    typeCounts[pt] = (typeCounts[pt] ?? 0) + 1;
    if (!perfByType[pt]) perfByType[pt] = { over: 0, under: 0, total: 0 };
    perfByType[pt].total++;
    if (perf === "overperformer") perfByType[pt].over++;
    if (perf === "underperformer") perfByType[pt].under++;
  }

  const sorted = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
  const topType = sorted[0];
  const uniqueTypes = sorted.length;
  const count = generations.length;
  const diversity = uniqueTypes >= Math.min(4, Math.ceil(count / 3));

  const hasPerformanceData = generations.some(
    (g) => (localPerformance[g.id] ?? g.performanceSignal) != null
  );

  const performanceInsights: string[] = [];
  if (hasPerformanceData) {
    for (const [type, ps] of Object.entries(perfByType)) {
      if (ps.total < 2) continue;
      const label = labels[type] ?? type;
      if (ps.over / ps.total >= 0.5) {
        performanceInsights.push(`${label} ${pat.performanceTitle?.toLowerCase() ?? "tends to perform well"}.`);
      }
    }
    const dominantUnder = Object.entries(perfByType).find(
      ([, ps]) => ps.total >= 2 && ps.under / ps.total >= 0.5
    );
    if (dominantUnder) {
      const label = labels[dominantUnder[0]] ?? dominantUnder[0];
      performanceInsights.push(
        `${label} often underperforms — consider mixing in other types.`
      );
    }
  }

  return (
    <div className="flex-1 flex flex-col justify-center p-8 max-w-lg mx-auto w-full">
      <div className="space-y-5">
        <div>
          <h3 className="text-sm font-bold text-foreground">{pat.title}</h3>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            {pat.subtitle.replace("{count}", String(count))}
          </p>
        </div>

        {/* Type distribution bars */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-foreground/50 uppercase tracking-wide">
            {pat.typeDistribution}
          </p>
          <div className="space-y-2">
            {sorted.map(([type, n]) => {
              const pct = Math.round((n / count) * 100);
              const ps = perfByType[type];
              const barClass =
                ps && ps.total >= 2 && ps.over / ps.total >= 0.5
                  ? "bg-emerald-500/50"
                  : ps && ps.total >= 2 && ps.under / ps.total >= 0.5
                  ? "bg-amber-400/50"
                  : "bg-brand/40";
              const Icon = POST_TYPE_ICONS[type];
              return (
                <div key={type} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {Icon && <Icon className="w-3 h-3 text-foreground/40 shrink-0" />}
                      <span className="text-[12px] text-foreground/75 font-medium truncate">
                        {labels[type] ?? type}
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground shrink-0">
                      {n} · {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-border/40 overflow-hidden">
                    <div className={cn("h-full rounded-full transition-all duration-500", barClass)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Performance insights */}
        {hasPerformanceData && performanceInsights.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-foreground/50 uppercase tracking-wide">
              {pat.performanceTitle}
            </p>
            <div className="space-y-1.5">
              {performanceInsights.map((insight, i) => (
                <div key={i} className="flex items-start gap-2">
                  <Sparkles className="w-3 h-3 text-brand/60 shrink-0 mt-0.5" />
                  <p className="text-[12px] text-foreground/70 leading-snug">{insight}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {hasPerformanceData && performanceInsights.length === 0 && (
          <p className="text-[12px] text-muted-foreground/60 italic">{pat.performanceEmpty}</p>
        )}

        {!hasPerformanceData && (
          <div className="border border-dashed border-border/50 rounded-xl px-4 py-3 bg-muted/10">
            <p className="text-[11px] font-semibold text-foreground/50 uppercase tracking-wide mb-1">
              {pat.performanceTitle}
            </p>
            <p className="text-[11.5px] text-muted-foreground/70 leading-relaxed">
              {pat.performanceEmpty}
            </p>
          </div>
        )}

        {/* Top type */}
        {topType && (
          <div className="border border-border/50 rounded-xl px-4 py-3 bg-muted/20 space-y-1">
            <p className="text-[10.5px] font-semibold text-foreground/50 uppercase tracking-wide">
              {pat.topType}
            </p>
            <div className="flex items-center gap-1.5">
              {POST_TYPE_ICONS[topType[0]] && (() => {
                const Icon = POST_TYPE_ICONS[topType[0]];
                return <Icon className="w-3.5 h-3.5 text-foreground/50" />;
              })()}
              <p className="text-[13px] font-semibold text-foreground">{labels[topType[0]] ?? topType[0]}</p>
            </div>
            <p className="text-[12px] text-muted-foreground">
              {topType[1]} {topType[1] === 1 ? "post" : "posts"} · {Math.round((topType[1] / count) * 100)}%
            </p>
          </div>
        )}

        {/* Diversity insight */}
        <p className="text-[12px] text-muted-foreground/80 leading-relaxed italic">
          {diversity ? pat.diversityHigh : pat.diversityLow}
        </p>
      </div>
    </div>
  );
}

// ─── Grouped Results ──────────────────────────────────────────────────────────

interface GroupedResultsProps {
  items: GeneratedContentItem[];
  language: string;
}

function GroupedResults({ items, language }: GroupedResultsProps) {
  const { t } = useI18n();
  const isBoth = language === "both";
  const langs: Array<"danish" | "english"> = isBoth ? ["danish", "english"] : [language as "danish" | "english"];

  return (
    <div className="space-y-6">
      {langs.map((lang) => {
        const langItems = items.filter((i) => i.language === lang);
        const typeOrder = [...new Set(langItems.map((i) => i.type))];
        return (
          <div key={lang}>
            {isBoth && (
              <div className="flex items-center gap-2 mb-4">
                <span className="text-sm">{lang === "danish" ? "🇩🇰" : "🇬🇧"}</span>
                <h3 className="text-sm font-bold">
                  {lang === "danish" ? t.home.languageDanish : t.home.languageEnglish}
                </h3>
                <div className="flex-1 h-px bg-border/50" />
              </div>
            )}
            <div className="space-y-4">
              {typeOrder.map((type) => {
                const typeItems = langItems.filter((i) => i.type === type);
                return (
                  <div key={type}>
                    {typeOrder.length > 1 && (
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-semibold text-muted-foreground">
                          {TYPE_LABELS[type] ?? type}
                        </span>
                        <div className="flex-1 h-px bg-border/30" />
                      </div>
                    )}
                    <div
                      className={cn(
                        "grid gap-3",
                        type === "content_pack" || type === "linkedin_angles"
                          ? "grid-cols-1"
                          : "grid-cols-1 xl:grid-cols-2"
                      )}
                    >
                      {typeItems.map((item, i) => (
                        <ResultCard
                          key={`${lang}-${item.type}-${item.index}`}
                          item={item}
                          delay={i}
                          showLanguage={false}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Main Panel ───────────────────────────────────────────────────────────────

interface HistoryPanelProps {
  onClose: () => void;
  onReuseInput: (projectId: number, projectName: string, inputText: string) => void;
}

export function HistoryPanel({ onClose, onReuseInput }: HistoryPanelProps) {
  const { t, locale } = useI18n();
  const rt = t.history.relativeTime;
  const { data: generations, isLoading, refetch } = useListGenerations();
  const deleteGeneration = useDeleteGeneration();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [localPostTypes, setLocalPostTypes] = useState<Record<number, string>>({});
  const [localPerformance, setLocalPerformance] = useState<Record<number, string>>({});

  const gens = (generations as Generation[] | undefined) ?? [];
  const selected = gens.find((g) => g.id === selectedId) ?? null;
  const count = gens.length;

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteGeneration.mutateAsync({ id });
    if (selectedId === id) setSelectedId(null);
  };

  const handlePostTypeChange = async (genId: number, postType: string) => {
    setLocalPostTypes((prev) => ({ ...prev, [genId]: postType }));
    try {
      await fetch(`/api/generations/${genId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ postType }),
      });
    } catch {
      // silent — optimistic update already applied
    }
  };

  const handlePerformanceChange = async (genId: number, performanceSignal: string) => {
    setLocalPerformance((prev) => ({ ...prev, [genId]: performanceSignal }));
    try {
      await fetch(`/api/generations/${genId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ performanceSignal }),
      });
    } catch {
      // silent — optimistic update already applied
    }
  };

  const showPatterns = !selected && count >= PATTERNS_MIN;

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      {/* Header */}
      <div className="shrink-0 border-b border-border/50 px-6 py-3.5 bg-card/60 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <TrendingUp className="w-4 h-4 text-emerald-500 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-semibold text-sm">{t.history.title}</h2>
            {count > 0 && (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-px">
                <TrendingUp className="w-3 h-3 text-emerald-500" />
                {count} posts · {t.history.progressionLabel}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => refetch()}
            title={t.history.update}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            title={t.history.close}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: list */}
        <div className="w-[272px] shrink-0 border-r border-border/50 flex flex-col overflow-hidden bg-muted/[0.03]">
          {count > 0 && <ReadinessBar count={count} t={t} />}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="p-3 space-y-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-20 bg-muted/60 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : !gens.length ? (
              <div className="p-8 text-center">
                <Clock className="w-8 h-8 text-muted-foreground/20 mx-auto mb-3" />
                <p className="text-sm font-medium text-foreground/50">{t.history.empty}</p>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{t.history.emptyHint}</p>
              </div>
            ) : (
              <div className="p-2 space-y-1">
                {gens.map((gen) => {
                  const isActive = gen.id === selectedId;
                  const types = getOutputTypes(gen.outputs as GeneratedContentItem[]);
                  const effectivePostType = localPostTypes[gen.id] ?? gen.postType;
                  const effectivePerf = localPerformance[gen.id] ?? gen.performanceSignal;
                  return (
                    <div
                      key={gen.id}
                      onClick={() => setSelectedId(gen.id)}
                      className={cn(
                        "group relative flex flex-col gap-1.5 p-3 rounded-xl border cursor-pointer transition-all",
                        isActive
                          ? "border-primary/40 bg-primary/[0.05]"
                          : "border-transparent hover:border-border/60 hover:bg-muted/30"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={cn(
                            "text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 max-w-[130px] truncate",
                            isActive ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                          )}
                        >
                          {gen.projectName}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[10px] text-muted-foreground/60">
                            {formatRelativeTime(gen.createdAt, rt, locale)}
                          </span>
                          <button
                            onClick={(e) => handleDelete(gen.id, e)}
                            className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center text-muted-foreground hover:text-destructive transition-all rounded"
                            title={t.history.deleteLabel}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-foreground/65 leading-snug line-clamp-2">{gen.inputText}</p>
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {types.map((type) => (
                          <span
                            key={type}
                            className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-medium"
                          >
                            {TYPE_LABELS[type] ?? type}
                          </span>
                        ))}
                        {gen.language !== "english" && (
                          <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-medium">
                            {gen.language === "both" ? "DA+EN" : "DA"}
                          </span>
                        )}
                        <PostTypeBadge
                          genId={gen.id}
                          postType={effectivePostType}
                          onChange={handlePostTypeChange}
                          t={t}
                          size="xs"
                        />
                        <PerformanceBadge
                          genId={gen.id}
                          value={effectivePerf}
                          onChange={handlePerformanceChange}
                          t={t}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: detail or patterns */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {!selected ? (
            showPatterns ? (
              <div className="flex-1 overflow-y-auto">
                <PatternInsights
                  generations={gens}
                  localPostTypes={localPostTypes}
                  localPerformance={localPerformance}
                  t={t}
                />
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center p-12">
                <div className="text-center space-y-2">
                  <Clock className="w-10 h-10 text-muted-foreground/20 mx-auto" />
                  <p className="text-sm font-medium text-foreground/40">{t.history.selectPrompt}</p>
                </div>
              </div>
            )
          ) : (
            <>
              {/* Detail header */}
              <div className="shrink-0 border-b border-border/40 px-5 py-3 bg-card/50 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{selected.projectName}</p>
                  <div className="flex items-center gap-2 flex-wrap mt-px">
                    <p className="text-xs text-muted-foreground">
                      {formatRelativeTime(selected.createdAt, rt, locale)}
                      {" · "}
                      {selected.language === "both"
                        ? `${t.home.languageDanish} + ${t.home.languageEnglish}`
                        : selected.language === "danish"
                        ? t.home.languageDanish
                        : t.home.languageEnglish}
                    </p>
                    <div onClick={(e) => e.stopPropagation()}>
                      <PostTypeBadge
                        genId={selected.id}
                        postType={localPostTypes[selected.id] ?? selected.postType}
                        onChange={handlePostTypeChange}
                        t={t}
                      />
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Button
                    size="sm"
                    className="gap-1.5 text-xs h-8 rounded-lg"
                    onClick={() => onReuseInput(selected.projectId, selected.projectName, selected.inputText)}
                  >
                    <Repeat2 className="w-3.5 h-3.5" />
                    {t.history.reuseInput}
                  </Button>
                  <p className="text-[10px] text-muted-foreground">{t.history.reuseHint}</p>
                </div>
              </div>

              {/* Performance classifier */}
              <PerformanceSelector
                genId={selected.id}
                value={localPerformance[selected.id] ?? selected.performanceSignal}
                onChange={handlePerformanceChange}
                t={t}
              />

              {/* Source text preview */}
              <div className="shrink-0 px-5 py-3 border-b border-border/30 bg-muted/10">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/50 mb-1.5">
                  {t.history.sourceText}
                </p>
                <p className="text-xs text-foreground/55 leading-relaxed line-clamp-2">{selected.inputText}</p>
              </div>

              {/* Results */}
              <div className="flex-1 overflow-y-auto">
                <div className="p-5 max-w-4xl mx-auto">
                  <GroupedResults
                    items={selected.outputs as GeneratedContentItem[]}
                    language={selected.language}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
