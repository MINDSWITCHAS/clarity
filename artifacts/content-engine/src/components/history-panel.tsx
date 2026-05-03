import { useState } from "react";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  ArrowLeft,
  BarChart2,
  Eye,
  Send,
  CheckCircle,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useI18n } from "@/i18n/use-i18n";
import { useProjectSetup } from "@/components/project-chooser";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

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

const PERFORMANCE_VALUES = [
  "underperformer",
  "expected",
  "overperformer",
] as const;
type PerformanceValue = (typeof PERFORMANCE_VALUES)[number];

const READINESS_THRESHOLD = 25;
const PATTERNS_MIN = 5;

type RelativeTimeT = {
  justNow: string;
  minutesAgo: string;
  hoursAgo: string;
  yesterday: string;
  daysAgo: string;
};

function formatRelativeTime(
  dateStr: string,
  rt: RelativeTimeT,
  locale: string,
): string {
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
  return date.toLocaleDateString(locale === "da" ? "da-DK" : "en-GB", {
    day: "numeric",
    month: "short",
  });
}

function getOutputTypes(outputs: GeneratedContentItem[]): string[] {
  return [...new Set(outputs.map((o) => o.type))];
}

// ─── Readiness Bar ────────────────────────────────────────────────────────────

function ReadinessBar({
  count,
  t,
}: {
  count: number;
  t: ReturnType<typeof useI18n>["t"];
}) {
  const rd = t.history.readiness;
  const progress = Math.min(count / READINESS_THRESHOLD, 1);
  const pct = Math.round(progress * 100);
  const state: "early" | "building" | "ready" =
    count >= READINESS_THRESHOLD ? "ready" : count >= 10 ? "building" : "early";

  const barColor =
    state === "ready"
      ? "bg-emerald-500"
      : state === "building"
        ? "bg-brand/70"
        : "bg-muted-foreground/25";
  const stateColor =
    state === "ready"
      ? "text-emerald-600 dark:text-emerald-400"
      : state === "building"
        ? "text-brand"
        : "text-muted-foreground/50";

  return (
    <div className="border border-border/50 rounded-2xl bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <BarChart2 className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
          <span className="text-[11px] font-semibold text-foreground/60 uppercase tracking-wide">
            {rd.title}
          </span>
        </div>
        <InfoModal title={rd.infoTitle} body={rd.infoBody} />
      </div>
      <div className="space-y-1.5">
        <div className="h-1.5 w-full rounded-full bg-border/50 overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-700",
              barColor,
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-muted-foreground">
            {rd.count
              .replace("{count}", String(count))
              .replace("{threshold}", String(READINESS_THRESHOLD))}
          </span>
          <span className={cn("text-[11px] font-semibold", stateColor)}>
            {state === "ready" ? "✓ Ready" : `${pct}%`}
          </span>
        </div>
      </div>
      <p className="text-[11.5px] text-muted-foreground/80 leading-relaxed">
        {rd.states[state]}
      </p>
    </div>
  );
}

// ─── Post Type Badge ──────────────────────────────────────────────────────────

function PostTypeBadge({
  genId,
  postType,
  onChange,
  t,
}: {
  genId: number;
  postType: string | null | undefined;
  onChange: (id: number, type: string) => void;
  t: ReturnType<typeof useI18n>["t"];
}) {
  const [open, setOpen] = useState(false);
  const labels = t.history.postTypeLabels as Record<string, string>;
  const display = postType ? (labels[postType] ?? postType) : "—";
  const Icon = postType ? (POST_TYPE_ICONS[postType] ?? FileText) : null;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          title={t.history.postTypeChange}
          className="flex items-center gap-1 text-[11px] font-medium bg-muted/60 text-foreground/70 px-2 py-1 rounded-lg hover:bg-muted hover:text-foreground transition-colors border border-border/40"
        >
          {Icon && <Icon className="w-3 h-3 shrink-0 text-foreground/50" />}
          <span>{display}</span>
          <ChevronDown className="w-2.5 h-2.5 shrink-0 opacity-40" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="min-w-[140px]"
        onClick={(e) => e.stopPropagation()}
      >
        {ALL_POST_TYPES.map((pt) => {
          const PtIcon = POST_TYPE_ICONS[pt] ?? FileText;
          return (
            <DropdownMenuItem
              key={pt}
              onClick={() => {
                onChange(genId, pt);
                setOpen(false);
              }}
              className={cn(
                "text-xs gap-2 cursor-pointer",
                pt === postType && "bg-muted font-medium",
              )}
            >
              <PtIcon className="w-3.5 h-3.5 shrink-0" />
              {labels[pt] ?? pt}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ─── Card Performance Toggle ──────────────────────────────────────────────────

function CardPerformanceToggle({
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
  const perf = (t.history as Record<string, unknown>).performance as Record<
    string,
    string
  >;

  const options: Array<{ val: PerformanceValue; label: string }> = [
    { val: "underperformer", label: perf.underperformer },
    { val: "expected", label: perf.expected },
    { val: "overperformer", label: perf.overperformer },
  ];

  const activeColors: Record<string, string> = {
    underperformer: "bg-rose-500 text-white border-rose-500",
    expected: "bg-gray-500 text-white border-gray-500",
    overperformer: "bg-emerald-500 text-white border-emerald-500",
  };

  return (
    <div className="flex items-center rounded-lg border border-border/50 overflow-hidden min-w-0">
      {options.map(({ val, label }, i) => (
        <button
          key={val}
          type="button"
          title={label}
          onClick={(e) => {
            e.stopPropagation();
            onChange(genId, val);
          }}
          className={cn(
            "flex-1 min-w-0 px-2 py-1.5 text-[10px] font-medium transition-all leading-none truncate text-center",
            i > 0 && "border-l border-border/50",
            value === val
              ? activeColors[val]
              : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
          )}
        >
          {label}
        </button>
      ))}
    </div>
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
  const perf = (t.history as Record<string, unknown>).performance as Record<
    string,
    string
  >;

  const options: Array<{ val: PerformanceValue; icon: IconComponent }> = [
    { val: "underperformer", icon: TrendingDown },
    { val: "expected", icon: Minus },
    { val: "overperformer", icon: TrendingUp },
  ];

  const activeDetailColors: Record<string, string> = {
    underperformer: "border-rose-400 bg-rose-500 text-white",
    expected: "border-gray-400 bg-gray-500 text-white",
    overperformer: "border-emerald-400 bg-emerald-500 text-white",
  };

  return (
    <div className="shrink-0 px-6 py-4 border-b border-border/30 bg-muted/[0.04]">
      <div className="flex items-center gap-1.5 mb-3">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/50">
          {perf.label}
        </p>
        <InfoModal title={perf.infoTitle} body={perf.infoBody} />
      </div>
      <div className="flex gap-2">
        {options.map(({ val, icon: Icon }) => (
          <button
            key={val}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange(genId, val);
            }}
            className={cn(
              "flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-lg border transition-all",
              value === val
                ? activeDetailColors[val]
                : "border-border/40 text-muted-foreground hover:border-border hover:text-foreground/70",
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
  const perfByType: Record<
    string,
    { over: number; under: number; total: number }
  > = {};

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
  const uniqueTypes = sorted.length;
  const count = generations.length;
  const diversity = uniqueTypes >= Math.min(4, Math.ceil(count / 3));

  const hasPerformanceData = generations.some(
    (g) => (localPerformance[g.id] ?? g.performanceSignal) != null,
  );

  const performanceInsights: string[] = [];
  if (hasPerformanceData) {
    for (const [type, ps] of Object.entries(perfByType)) {
      if (ps.total < 2) continue;
      const label = labels[type] ?? type;
      if (ps.over / ps.total >= 0.5) {
        performanceInsights.push(
          `${label} ${pat.performanceTitle?.toLowerCase() ?? "tends to perform well"}.`,
        );
      }
    }
    const dominantUnder = Object.entries(perfByType).find(
      ([, ps]) => ps.total >= 2 && ps.under / ps.total >= 0.5,
    );
    if (dominantUnder) {
      const label = labels[dominantUnder[0]] ?? dominantUnder[0];
      performanceInsights.push(
        `${label} often underperforms — consider mixing in other types.`,
      );
    }
  }

  return (
    <div className="border border-border/50 rounded-2xl bg-card p-4 space-y-4">
      <div>
        <h3 className="text-[11px] font-bold text-foreground/60 uppercase tracking-wide">
          {pat.title}
        </h3>
        <p className="text-[11.5px] text-muted-foreground mt-0.5">
          {pat.subtitle.replace("{count}", String(count))}
        </p>
      </div>

      {performanceInsights.length > 0 && (
        <div className="space-y-2">
          {performanceInsights.map((insight, i) => (
            <div key={i} className="flex items-start gap-2">
              <Sparkles className="w-3 h-3 text-brand/60 shrink-0 mt-0.5" />
              <p className="text-[12.5px] text-foreground/75 leading-snug">
                {insight}
              </p>
            </div>
          ))}
          <p className="text-[12px] text-muted-foreground/70 leading-relaxed italic pt-0.5">
            {diversity ? pat.diversityHigh : pat.diversityLow}
          </p>
        </div>
      )}

      {hasPerformanceData && performanceInsights.length === 0 && (
        <p className="text-[12px] text-muted-foreground/60 italic">
          {pat.performanceEmpty}
        </p>
      )}

      {!hasPerformanceData && (
        <p className="text-[12px] text-muted-foreground/60 italic">
          {pat.performanceEmpty}
        </p>
      )}

      <div className="space-y-2 pt-1 border-t border-border/30">
        {sorted.slice(0, 5).map(([type, n]) => {
          const pct = Math.round((n / count) * 100);
          const ps = perfByType[type];
          const barClass =
            ps && ps.total >= 2 && ps.over / ps.total >= 0.5
              ? "bg-emerald-500/50"
              : ps && ps.total >= 2 && ps.under / ps.total >= 0.5
                ? "bg-muted-foreground/30"
                : "bg-brand/35";
          const Icon = POST_TYPE_ICONS[type];
          return (
            <div key={type} className="space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {Icon && (
                    <Icon className="w-3 h-3 text-foreground/35 shrink-0" />
                  )}
                  <span className="text-[11.5px] text-foreground/70 font-medium truncate">
                    {labels[type] ?? type}
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground shrink-0">
                  {n} · {pct}%
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-border/40 overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    barClass,
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Grouped Results ──────────────────────────────────────────────────────────

interface GroupedResultsProps {
  items: GeneratedContentItem[];
  language: string;
  onUpgrade?: () => void;
  constrainHeight?: boolean;
  persistedHook?: string | null;
  onHookSelect?: (hookText: string, hookType: string) => void;
}

function GroupedResults({
  items,
  language,
  onUpgrade,
  constrainHeight,
  persistedHook,
  onHookSelect,
}: GroupedResultsProps) {
  const { t } = useI18n();
  const isBoth = language === "both";
  const langs: Array<"danish" | "english"> = isBoth
    ? ["danish", "english"]
    : [language as "danish" | "english"];

  return (
    <div className="space-y-6">
      {langs.map((lang) => {
        const langItems = items.filter((i) => i.language === lang);
        const typeOrder = [...new Set(langItems.map((i) => i.type))];
        return (
          <div key={lang}>
            {isBoth && (
              <div className="flex items-center gap-2 mb-4">
                <span className="text-sm">
                  {lang === "danish" ? "🇩🇰" : "🇬🇧"}
                </span>
                <h3 className="text-sm font-bold">
                  {lang === "danish"
                    ? t.home.languageDanish
                    : t.home.languageEnglish}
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
                          {(t.historyPanels.channelLabels as Record<string, string>)[type] ?? type}
                        </span>
                        <div className="flex-1 h-px bg-border/30" />
                      </div>
                    )}
                    <div
                      className={cn(
                        "grid gap-3",
                        type === "content_pack" || type === "linkedin_angles"
                          ? "grid-cols-1"
                          : "grid-cols-1 xl:grid-cols-1",
                      )}
                    >
                      {typeItems.map((item, i) => (
                        <ResultCard
                          key={`${lang}-${item.type}-${item.index}`}
                          item={item}
                          delay={i}
                          showLanguage={false}
                          onUpgrade={onUpgrade}
                          constrainHeight={constrainHeight}
                          persistedHook={persistedHook}
                          onHookSelect={onHookSelect}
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

// ─── History Card ─────────────────────────────────────────────────────────────

interface HistoryCardProps {
  gen: Generation;
  localPostType: string | undefined;
  localPerf: string | undefined;
  onPostTypeChange: (id: number, type: string) => void;
  onPerformanceChange: (id: number, val: string) => void;
  onDelete: (id: number, e: React.MouseEvent) => void;
  onView: (id: number) => void;
  onReuse: (projectId: number, projectName: string, inputText: string) => void;
  t: ReturnType<typeof useI18n>["t"];
  rt: RelativeTimeT;
  locale: string;
}

function HistoryCard({
  gen,
  localPostType,
  localPerf,
  onPostTypeChange,
  onPerformanceChange,
  onDelete,
  onView,
  onReuse,
  t,
  rt,
  locale,
}: HistoryCardProps) {
  const types = getOutputTypes(gen.outputs as GeneratedContentItem[]);
  const effectivePostType = localPostType ?? gen.postType;
  const effectivePerf = localPerf ?? gen.performanceSignal;
  const perf = (t.history as Record<string, unknown>).performance as Record<
    string,
    string
  >;

  const PLATFORM_BADGE_COLORS: Record<string, string> = {
    linkedin_post: "bg-[#0A66C2]/10 text-[#0A66C2] border-[#0A66C2]/20",
    x_post: "bg-foreground/5 text-foreground/70 border-foreground/10",
    facebook_post: "bg-[#1877F2]/10 text-[#1877F2] border-[#1877F2]/20",
    presentation_outline: "bg-amber-500/10 text-amber-600 border-amber-500/20",
    content_pack: "bg-violet-500/10 text-violet-600 border-violet-500/20",
    linkedin_angles: "bg-[#0A66C2]/10 text-[#0A66C2] border-[#0A66C2]/20",
    newsletter_post: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  };

  const perfBadge = effectivePerf
    ? effectivePerf === "overperformer"
      ? "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/30"
      : effectivePerf === "underperformer"
        ? "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/30"
        : "bg-gray-50 text-gray-500 border-gray-200 dark:bg-gray-500/10 dark:border-gray-500/30"
    : null;

  return (
    <div className="group bg-card border border-border/50 rounded-xl p-5 flex flex-col gap-3.5 hover:border-border/80 hover:shadow-md transition-all overflow-hidden">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {types.map((type) => (
            <span
              key={type}
              className={cn(
                "text-[10.5px] font-semibold px-2.5 py-1 rounded-full border",
                PLATFORM_BADGE_COLORS[type] ??
                  "bg-muted text-muted-foreground border-border/40",
              )}
            >
              {(t.historyPanels.channelLabels as Record<string, string>)[type] ?? type}
            </span>
          ))}
          {gen.language !== "english" && (
            <span className="text-[10.5px] font-semibold bg-muted/60 text-muted-foreground px-2.5 py-1 rounded-full border border-border/40">
              {gen.language === "both" ? "DA+EN" : "DA"}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {gen.publishedAt && (
            <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
              <CheckCircle className="w-2.5 h-2.5" />
              Published
            </span>
          )}
          <span className="text-[11px] text-muted-foreground/50 font-medium">
            {formatRelativeTime(gen.createdAt, rt, locale)}
          </span>
          <button
            onClick={(e) => onDelete(gen.id, e)}
            className="opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center text-muted-foreground/40 hover:text-destructive hover:bg-destructive/10 transition-all rounded-md"
            title={t.history.deleteLabel}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <p className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-widest">
        {gen.projectName}
      </p>

      <p className="text-[13.5px] text-foreground/75 leading-relaxed line-clamp-2 flex-1 max-w-prose">
        {gen.inputText}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <PostTypeBadge
          genId={gen.id}
          postType={effectivePostType}
          onChange={onPostTypeChange}
          t={t}
        />
        {perfBadge && (
          <span
            className={cn(
              "text-[10px] font-semibold px-2 py-0.5 rounded-full border",
              perfBadge,
            )}
          >
            {perf[effectivePerf!]}
          </span>
        )}
      </div>

      <CardPerformanceToggle
        genId={gen.id}
        value={effectivePerf}
        onChange={onPerformanceChange}
        t={t}
      />

      <div className="flex items-center gap-3 pt-3 border-t border-border/30">
        <button
          type="button"
          onClick={() => onView(gen.id)}
          className="flex items-center gap-1.5 text-[11.5px] font-semibold text-brand hover:text-brand/80 hover:bg-brand/5 px-2.5 py-1.5 rounded-lg transition-all"
        >
          <Eye className="w-3.5 h-3.5" />
          {t.history.viewPost}
        </button>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => onReuse(gen.projectId, gen.projectName, gen.inputText)}
          className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 px-2.5 py-1.5 rounded-lg transition-all"
          title={t.history.reuseHint}
        >
          <Repeat2 className="w-3.5 h-3.5" />
          {t.history.reuseInput}
        </button>
      </div>
    </div>
  );
}

// ─── Main Panel ───────────────────────────────────────────────────────────────

interface HistoryPanelProps {
  onClose: () => void;
  onReuseInput: (
    projectId: number,
    projectName: string,
    inputText: string,
  ) => void;
  hideAnalysisSections?: boolean;
  onDetailViewChange?: (isDetailOpen: boolean) => void;
  onUpgrade?: () => void;
}

export function HistoryPanel({
  onClose,
  onReuseInput,
  hideAnalysisSections = false,
  onDetailViewChange,
  onUpgrade,
}: HistoryPanelProps) {
  const { t, locale } = useI18n();
  const rt = t.history.relativeTime;
  const { getStoredProject } = useProjectSetup();
  const activeRole = getStoredProject() ?? undefined;
  const {
    data: generations,
    isLoading,
    refetch,
  } = useListGenerations(activeRole ? { roleSlug: activeRole } : undefined);
  const deleteGeneration = useDeleteGeneration();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [localPostTypes, setLocalPostTypes] = useState<Record<number, string>>(
    {},
  );
  const [localPerformance, setLocalPerformance] = useState<
    Record<number, string>
  >({});

  const gens = (generations as Generation[] | undefined) ?? [];
  const selected = gens.find((g) => g.id === selectedId) ?? null;
  const count = gens.length;

  const setSelectedIdWithCallback = (id: number | null) => {
    setSelectedId(id);
    onDetailViewChange?.(id !== null);
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteGeneration.mutateAsync({ id });
    if (selectedId === id) setSelectedIdWithCallback(null);
  };

  const handlePostTypeChange = async (genId: number, postType: string) => {
    setLocalPostTypes((prev) => ({ ...prev, [genId]: postType }));
    try {
      const res = await fetch(`/api/generations/${genId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ postType }),
      });
      if (res.ok) refetch();
    } catch {
      // silent — optimistic update already applied
    }
  };

  const handlePerformanceChange = async (
    genId: number,
    performanceSignal: string,
  ) => {
    setLocalPerformance((prev) => ({ ...prev, [genId]: performanceSignal }));
    try {
      const res = await fetch(`/api/generations/${genId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ performanceSignal }),
      });
      if (res.ok) refetch();
    } catch {
      // silent — optimistic update already applied
    }
  };

  const handleHookSelect = async (genId: number, hookText: string, hookType: string) => {
    try {
      await fetch(`/api/generations/${genId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          selectedHook: hookText || null,
          selectedHookType: hookType || null,
        }),
      });
      refetch();
    } catch {
      // silent
    }
  };

  const handleMarkPublished = async (genId: number) => {
    try {
      await fetch(`/api/generations/${genId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ publishedAt: new Date().toISOString() }),
      });
      refetch();
    } catch {
      // silent
    }
  };

  const perf = (t.history as Record<string, unknown>).performance as Record<
    string,
    string
  >;
  const postTypeInfo = (t.history as Record<string, unknown>).postTypeInfo as {
    title: string;
    body: string;
  };

  return (
    <div className="flex flex-col bg-background">
      {/* Header */}
      <div className="shrink-0 border-b border-border/50 px-6 py-3.5 bg-card/60 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          {selected ? (
            <button
              type="button"
              onClick={() => setSelectedIdWithCallback(null)}
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {t.history.backToHistory}
            </button>
          ) : (
            <>
              <TrendingUp className="w-4 h-4 text-emerald-500 shrink-0" />
              <div className="min-w-0">
                <h2 className="font-semibold text-sm">{t.history.title}</h2>
                {count > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-px">
                    {count} {count === 1 ? "post" : "posts"} ·{" "}
                    {t.history.progressionLabel}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
        <div className="flex items-center gap-1">
          {!selected && (
            <button
              onClick={() => refetch()}
              title={t.history.update}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
          {!selected && (
            <button
              onClick={onClose}
              data-testid="history-back-to-editor"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-brand text-white text-xs font-medium hover:bg-brand/90 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {(t.history as unknown as Record<string, string>).backToEditor}
            </button>
          )}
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
      {selected ? (
        /* ── Detail view ── */
        <div className="flex flex-col">
          {/* Detail header */}
          <div className="border-b border-border/40 px-6 py-4 bg-card/50 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-base font-semibold">{selected.projectName}</p>
              <div className="flex items-center gap-2 flex-wrap mt-1">
                <p className="text-xs text-muted-foreground">
                  {formatRelativeTime(selected.createdAt, rt, locale)}
                  {" · "}
                  {selected.language === "both"
                    ? `${t.home.languageDanish} + ${t.home.languageEnglish}`
                    : selected.language === "danish"
                      ? t.home.languageDanish
                      : t.home.languageEnglish}
                </p>
                <PostTypeBadge
                  genId={selected.id}
                  postType={localPostTypes[selected.id] ?? selected.postType}
                  onChange={handlePostTypeChange}
                  t={t}
                />
              </div>
            </div>
            <Button
              size="sm"
              className="gap-1.5 text-xs h-8 rounded-lg shrink-0"
              onClick={() =>
                onReuseInput(
                  selected.projectId,
                  selected.projectName,
                  selected.inputText,
                )
              }
            >
              <Repeat2 className="w-3.5 h-3.5" />
              {t.history.reuseInput}
            </Button>
          </div>

          {/* Performance classifier */}
          <PerformanceSelector
            genId={selected.id}
            value={localPerformance[selected.id] ?? selected.performanceSignal}
            onChange={handlePerformanceChange}
            t={t}
          />

          {/* Publish action */}
          <div className="shrink-0 px-6 py-3 border-b border-border/30 bg-muted/[0.04] flex items-center justify-between">
            {selected.publishedAt ? (
              <div className="flex items-center gap-2">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Published
                </span>
                <span className="text-[10px] text-muted-foreground/60">
                  {new Date(selected.publishedAt).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleMarkPublished(selected.id)}
                className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 px-3 py-1.5 rounded-lg border border-border/40 transition-all"
              >
                <Send className="w-3 h-3" />
                Mark as published
              </button>
            )}
          </div>

          {/* Source text */}
          <div className="px-6 py-4 border-b border-border/30 bg-muted/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/50 mb-1.5">
              {t.history.sourceText}
            </p>
            <p className="text-sm text-foreground/60 leading-relaxed line-clamp-3 max-w-prose">
              {selected.inputText}
            </p>
          </div>

          {/* Results */}
          <div className="p-6 w-full">
            <GroupedResults
              items={selected.outputs as GeneratedContentItem[]}
              language={selected.language}
              onUpgrade={onUpgrade}
              persistedHook={selected.selectedHook}
              onHookSelect={(hookText, hookType) => handleHookSelect(selected.id, hookText, hookType)}
            />
          </div>
        </div>
      ) : (
        /* ── Card grid view ── */
        <div>
          {isLoading ? (
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="h-52 bg-muted/60 rounded-2xl animate-pulse"
                />
              ))}
            </div>
          ) : !gens.length ? (
            <div className="flex-1 flex items-center justify-center p-16">
              <div className="text-center space-y-3">
                <Clock className="w-10 h-10 text-muted-foreground/20 mx-auto" />
                <p className="text-sm font-medium text-foreground/50">
                  {t.history.empty}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed max-w-xs">
                  {t.history.emptyHint}
                </p>
              </div>
            </div>
          ) : (
            <div className="p-6 space-y-6 w-full">
              {!hideAnalysisSections && (
                <>
                  <div
                    className={cn(
                      "grid gap-5",
                      count >= PATTERNS_MIN
                        ? "grid-cols-1 lg:grid-cols-2"
                        : "grid-cols-1",
                    )}
                  >
                    <ReadinessBar count={count} t={t} />
                    {count >= PATTERNS_MIN && (
                      <PatternInsights
                        generations={gens}
                        localPostTypes={localPostTypes}
                        localPerformance={localPerformance}
                        t={t}
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-4 px-1">
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground/40">
                        {t.history.postTypeLabel}
                      </span>
                      <InfoModal
                        title={postTypeInfo.title}
                        body={postTypeInfo.body}
                      />
                    </div>
                    <span className="text-muted-foreground/20">·</span>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground/40">
                        {perf.label}
                      </span>
                      <InfoModal title={perf.infoTitle} body={perf.infoBody} />
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {gens.map((gen) => (
                  <HistoryCard
                    key={gen.id}
                    gen={gen}
                    localPostType={localPostTypes[gen.id]}
                    localPerf={localPerformance[gen.id]}
                    onPostTypeChange={handlePostTypeChange}
                    onPerformanceChange={handlePerformanceChange}
                    onDelete={handleDelete}
                    onView={(id) => setSelectedIdWithCallback(id)}
                    onReuse={onReuseInput}
                    t={t}
                    rt={rt}
                    locale={locale}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
