import { useMemo } from "react";
import { type Generation, type Project } from "@workspace/api-client-react";
import { useI18n } from "@/i18n/use-i18n";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Linkedin,
  Twitter,
  Instagram,
  Facebook,
  Presentation,
  BookOpen,
  BarChart2,
  Lightbulb,
  Rocket,
  Sparkles,
  User,
  Briefcase,
  Tag,
  FileText,
  MessageSquare,
  GraduationCap,
  Camera,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const READINESS_THRESHOLD = 25;
const PATTERNS_MIN = 5;

const CHANNEL_ICON: Record<string, React.ReactNode> = {
  linkedin_post:        <Linkedin className="w-3 h-3" />,
  x_post:               <Twitter className="w-3 h-3" />,
  instagram_caption:    <Instagram className="w-3 h-3" />,
  facebook_post:        <Facebook className="w-3 h-3" />,
  presentation_outline: <Presentation className="w-3 h-3" />,
  content_pack:         <BookOpen className="w-3 h-3" />,
  linkedin_angles:      <Linkedin className="w-3 h-3" />,
};

const CHANNEL_LABEL: Record<string, string> = {
  linkedin_post:        "LinkedIn",
  x_post:               "X",
  instagram_caption:    "Instagram",
  facebook_post:        "Facebook",
  presentation_outline: "Slides",
  content_pack:         "Pack",
  linkedin_angles:      "3 vinkler",
};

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

function formatRelativeDate(iso: string, locale: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (locale === "da") {
    if (days === 0) return "I dag";
    if (days === 1) return "I går";
    if (days < 7) return `${days} dage siden`;
    return `${Math.floor(days / 7)} uge${Math.floor(days / 7) > 1 ? "r" : ""} siden`;
  }
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return `${Math.floor(days / 7)} week${Math.floor(days / 7) > 1 ? "s" : ""} ago`;
}

function PanelHeader({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="shrink-0 px-4 py-2.5 border-b border-border/50 bg-card/40 flex items-center gap-2">
      <span className="text-muted-foreground shrink-0">{icon}</span>
      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
        {label}
      </span>
    </div>
  );
}

interface PanelsProps {
  postTypeScores: Record<string, number>;
  generationsHistory: Generation[] | undefined;
  activeProject: Project | null;
}

// ─── Panel 1: INDSIGT ─────────────────────────────────────────────────────────
// ReadinessBar (ANBEFALINGSPARATHED) + performance stats + recent activity

function InsightsPanel({ generationsHistory }: { generationsHistory: Generation[] | undefined }) {
  const { t, locale } = useI18n();
  const gens = generationsHistory ?? [];
  const total = gens.length;
  const rated = gens.filter((g) => g.performanceSignal).length;
  const top = gens.filter((g) => g.performanceSignal === "overperformer").length;

  const rd = t.history.readiness;
  const progress = Math.min(total / READINESS_THRESHOLD, 1);
  const pct = Math.round(progress * 100);
  const state: "early" | "building" | "ready" =
    total >= READINESS_THRESHOLD ? "ready" : total >= 10 ? "building" : "early";
  const barColor =
    state === "ready" ? "bg-emerald-500" : state === "building" ? "bg-brand/70" : "bg-muted-foreground/25";
  const stateColor =
    state === "ready"
      ? "text-emerald-600"
      : state === "building"
      ? "text-brand"
      : "text-muted-foreground/50";

  const recent = useMemo(
    () =>
      [...gens]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 4),
    [gens]
  );

  const ins = (t as unknown as Record<string, unknown>).insights as Record<string, string>;

  return (
    <div className="flex-1 min-w-0 flex flex-col overflow-hidden border-r border-border/60">
      <PanelHeader icon={<BarChart2 className="w-3.5 h-3.5" />} label={ins?.title ?? "Indsigt"} />
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {total === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-6 text-center gap-2">
            <Clock className="w-6 h-6 text-muted-foreground/20" />
            <p className="text-xs text-muted-foreground">
              {locale === "da" ? "Generer dit første indhold for at se indsigt" : "Generate your first content to see insights"}
            </p>
          </div>
        ) : (
          <>
            {/* Readiness bar (ANBEFALINGSPARATHED) */}
            <div className="border border-border/50 rounded-xl bg-card p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-foreground/60 uppercase tracking-wide">
                  {rd.title}
                </span>
                <span className={cn("text-[10px] font-semibold", stateColor)}>
                  {state === "ready" ? "✓ Ready" : `${pct}%`}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-border/50 overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all duration-700", barColor)}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {rd.count
                  .replace("{count}", String(total))
                  .replace("{threshold}", String(READINESS_THRESHOLD))}
              </p>
            </div>

            {/* Performance stats */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: ins?.total ?? "Total", value: total },
                { label: ins?.evaluated ?? "Vurderet", value: rated },
                { label: ins?.topPosts ?? "Top", value: top, highlight: top > 0 },
              ].map(({ label, value, highlight }) => (
                <div key={label} className="bg-card border border-border/50 rounded-xl px-2 py-2.5 text-center">
                  <p className={cn("text-base font-bold", highlight ? "text-emerald-600" : "text-foreground")}>
                    {value}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{label}</p>
                </div>
              ))}
            </div>

            {/* Recent activity */}
            {recent.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
                  {ins?.recentActivity ?? "Seneste aktivitet"}
                </p>
                <div className="space-y-1">
                  {recent.map((gen) => (
                    <div
                      key={gen.id}
                      className="flex items-center gap-2 bg-card border border-border/40 rounded-lg px-2.5 py-1.5"
                    >
                      <span className="text-muted-foreground/60 shrink-0">
                        {CHANNEL_ICON[gen.outputs[0]?.type ?? ""] ?? <Minus className="w-3 h-3" />}
                      </span>
                      <span className="text-[11px] text-foreground truncate flex-1">
                        {CHANNEL_LABEL[gen.outputs[0]?.type ?? ""] ?? "Post"}
                      </span>
                      <span className="text-[10px] text-muted-foreground/50 shrink-0">
                        {formatRelativeDate(gen.createdAt, locale)}
                      </span>
                      {gen.performanceSignal && (
                        <span
                          className={cn(
                            "text-[10px] font-bold shrink-0",
                            gen.performanceSignal === "overperformer"
                              ? "text-emerald-600"
                              : gen.performanceSignal === "underperformer"
                              ? "text-amber-600"
                              : "text-muted-foreground"
                          )}
                        >
                          {gen.performanceSignal === "overperformer"
                            ? "↑"
                            : gen.performanceSignal === "underperformer"
                            ? "↓"
                            : "→"}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─── Panel 2: ANBEFALINGER ────────────────────────────────────────────────────
// PatternInsights: post type distribution + performance analysis

function RecommendationsPanel({ generationsHistory }: { generationsHistory: Generation[] | undefined }) {
  const { t, locale } = useI18n();
  const gens = generationsHistory ?? [];
  const labels = t.history.postTypeLabels as Record<string, string>;
  const pat = t.history.patterns as Record<string, string>;
  const ins = (t as unknown as Record<string, unknown>).insights as Record<string, string>;

  const { sorted, perfByType, hasPerformanceData, performanceInsights, diversity } = useMemo(() => {
    const typeCounts: Record<string, number> = {};
    const perfByType: Record<string, { over: number; under: number; total: number }> = {};

    for (const gen of gens) {
      const pt = gen.postType ?? "Professional insight";
      const perf = gen.performanceSignal ?? null;
      typeCounts[pt] = (typeCounts[pt] ?? 0) + 1;
      if (!perfByType[pt]) perfByType[pt] = { over: 0, under: 0, total: 0 };
      perfByType[pt].total++;
      if (perf === "overperformer") perfByType[pt].over++;
      if (perf === "underperformer") perfByType[pt].under++;
    }

    const sorted = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
    const uniqueTypes = sorted.length;
    const diversity = uniqueTypes >= Math.min(4, Math.ceil(gens.length / 3));
    const hasPerformanceData = gens.some((g) => g.performanceSignal != null);

    const performanceInsights: string[] = [];
    if (hasPerformanceData) {
      for (const [type, ps] of Object.entries(perfByType)) {
        if (ps.total < 2) continue;
        const label = labels[type] ?? type;
        if (ps.over / ps.total >= 0.5)
          performanceInsights.push(`${label} ${(pat.performanceTitle ?? "tends to perform well").toLowerCase()}.`);
      }
      const dominantUnder = Object.entries(perfByType).find(
        ([, ps]) => ps.total >= 2 && ps.under / ps.total >= 0.5
      );
      if (dominantUnder) {
        const label = labels[dominantUnder[0]] ?? dominantUnder[0];
        performanceInsights.push(
          locale === "da"
            ? `${label} underpræsterer ofte — overvej at blande andre typer ind.`
            : `${label} often underperforms — consider mixing in other types.`
        );
      }
    }

    return { sorted, perfByType, hasPerformanceData, performanceInsights, diversity };
  }, [gens, labels, pat, locale]);

  const hasEnoughData = gens.length >= PATTERNS_MIN;

  return (
    <div className="flex-1 min-w-0 flex flex-col overflow-hidden border-r border-border/60">
      <PanelHeader icon={<Lightbulb className="w-3.5 h-3.5" />} label={ins?.recommendations ?? "Anbefalinger"} />
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {gens.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-6 text-center gap-2">
            <Lightbulb className="w-6 h-6 text-muted-foreground/20" />
            <p className="text-xs text-muted-foreground leading-relaxed max-w-[180px] mx-auto">
              {locale === "da"
                ? "Generer indhold for at se anbefalinger"
                : "Generate content to see recommendations"}
            </p>
          </div>
        ) : !hasEnoughData ? (
          <div className="flex flex-col items-center justify-center h-full py-6 text-center gap-2">
            <Lightbulb className="w-6 h-6 text-muted-foreground/20" />
            <p className="text-xs text-muted-foreground leading-relaxed max-w-[180px] mx-auto">
              {locale === "da"
                ? `Vi har brug for ${PATTERNS_MIN} posts for at vise mønstre. Du har ${gens.length}.`
                : `We need ${PATTERNS_MIN} posts to show patterns. You have ${gens.length}.`}
            </p>
          </div>
        ) : (
          <>
            {/* Performance insights (text summaries) */}
            {performanceInsights.length > 0 && (
              <div className="space-y-2">
                {performanceInsights.map((insight, i) => (
                  <div key={i} className="flex items-start gap-2 bg-card border border-border/40 rounded-xl px-3 py-2.5">
                    <Sparkles className="w-3 h-3 text-brand/60 shrink-0 mt-0.5" />
                    <p className="text-[11.5px] text-foreground/75 leading-snug">{insight}</p>
                  </div>
                ))}
                <p className="text-[11px] text-muted-foreground/70 italic px-1">
                  {diversity ? pat.diversityHigh : pat.diversityLow}
                </p>
              </div>
            )}

            {!hasPerformanceData && (
              <div className="flex items-start gap-2 bg-amber-50/80 border border-amber-200/60 rounded-xl px-3 py-2.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-[11px] text-amber-800 leading-snug">
                  {locale === "da"
                    ? "Vurder dine posts for at låse mønstre op"
                    : "Rate your posts to unlock pattern analysis"}
                </p>
              </div>
            )}

            {/* Post type bar chart */}
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-2">
                {t.history.postTypeLabel}
              </p>
              <div className="space-y-2">
                {sorted.slice(0, 5).map(([type, n]) => {
                  const pct = Math.round((n / gens.length) * 100);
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
                          {Icon && <Icon className="w-3 h-3 text-foreground/35 shrink-0" />}
                          <span className="text-[11px] text-foreground/70 font-medium truncate">
                            {labels[type] ?? type}
                          </span>
                        </div>
                        <span className="text-[11px] text-muted-foreground shrink-0">
                          {n} · {pct}%
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-border/40 overflow-hidden">
                        <div
                          className={cn("h-full rounded-full transition-all duration-500", barClass)}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {ps && ps.total >= 2 && (
                        <div className="flex items-center gap-1.5 pt-0.5">
                          {ps.over > 0 && (
                            <span className="flex items-center gap-0.5 text-[10px] text-emerald-600">
                              <TrendingUp className="w-2.5 h-2.5" />{ps.over}
                            </span>
                          )}
                          {ps.under > 0 && (
                            <span className="flex items-center gap-0.5 text-[10px] text-amber-600">
                              <TrendingDown className="w-2.5 h-2.5" />{ps.under}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Panel 3: UDVIKLING ───────────────────────────────────────────────────────
// Active project context + progress + next step hint

function DevelopmentPanel({
  generationsHistory,
  activeProject,
}: {
  generationsHistory: Generation[] | undefined;
  activeProject: Project | null;
}) {
  const { locale } = useI18n();
  const gens = generationsHistory ?? [];
  const total = gens.length;
  const rated = gens.filter((g) => g.performanceSignal).length;
  const unrated = total - rated;

  const suggestion = useMemo(() => {
    if (total === 0)
      return {
        icon: <Sparkles className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />,
        text:
          locale === "da"
            ? "Generer dit første indhold for at starte din rejse"
            : "Generate your first content to start your journey",
      };
    if (unrated >= 2)
      return {
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />,
        text:
          locale === "da"
            ? `Du har ${unrated} uvurderede posts — vurder dem for at låse anbefalinger op`
            : `You have ${unrated} unrated posts — rate them to unlock recommendations`,
      };
    if (total < 5)
      return {
        icon: <Rocket className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />,
        text:
          locale === "da"
            ? "Fortsæt med at generere for at bygge et stærkere mønster"
            : "Keep generating to build a stronger pattern",
      };
    return {
      icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />,
      text:
        locale === "da"
          ? "Du er godt i gang — eksperimenter med nye formater for at udvide dit repertoire"
          : "You're doing great — experiment with new formats to expand your repertoire",
    };
  }, [total, unrated, locale]);

  const devLabel = locale === "da" ? "Udvikling" : "Development";
  const readinessMax = READINESS_THRESHOLD;

  return (
    <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
      <PanelHeader icon={<Rocket className="w-3.5 h-3.5" />} label={devLabel} />
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {/* Active project */}
        {activeProject && (
          <div className="bg-card border border-border/50 rounded-xl px-3 py-2.5">
            <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-1">
              {locale === "da" ? "Aktivt projekt" : "Active project"}
            </p>
            <p className="text-sm font-semibold text-foreground truncate">{activeProject.name}</p>
            {activeProject.audience && (
              <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                {activeProject.audience}
              </p>
            )}
          </div>
        )}

        {/* Suggestion */}
        <div className="flex items-start gap-2.5 bg-card border border-border/50 rounded-xl px-3 py-2.5">
          {suggestion.icon}
          <p className="text-[11.5px] text-foreground/80 leading-snug">{suggestion.text}</p>
        </div>

        {/* Progress bar toward readiness */}
        {total > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
                {locale === "da" ? "Fremgang" : "Progress"}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {total}/{readinessMax}
              </p>
            </div>
            <div className="h-1.5 w-full rounded-full bg-border/40 overflow-hidden">
              <div
                className="h-full rounded-full bg-brand/60 transition-all duration-700"
                style={{ width: `${Math.min(100, (total / readinessMax) * 100)}%` }}
              />
            </div>
            <p className="text-[10.5px] text-muted-foreground/70">
              {locale === "da"
                ? `${readinessMax - Math.min(total, readinessMax)} posts tilbage for fuld anbefalingsparathed`
                : `${readinessMax - Math.min(total, readinessMax)} posts left for full recommendation readiness`}
            </p>
          </div>
        )}

        {/* Rated ratio */}
        {total > 0 && (
          <div className="border border-border/50 rounded-xl px-3 py-2.5 bg-card">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
                {locale === "da" ? "Vurderet" : "Rated"}
              </p>
              <p className="text-[11px] font-semibold text-foreground">{rated}/{total}</p>
            </div>
            <div className="h-1 w-full rounded-full bg-border/40 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500/60 transition-all duration-700"
                style={{ width: total > 0 ? `${(rated / total) * 100}%` : "0%" }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Export ───────────────────────────────────────────────────────────────────

export function HistoryBottomPanels({ postTypeScores: _postTypeScores, generationsHistory, activeProject }: PanelsProps) {
  return (
    <div className="flex h-full border-t border-border/60">
      <InsightsPanel generationsHistory={generationsHistory} />
      <RecommendationsPanel generationsHistory={generationsHistory} />
      <DevelopmentPanel generationsHistory={generationsHistory} activeProject={activeProject} />
    </div>
  );
}
