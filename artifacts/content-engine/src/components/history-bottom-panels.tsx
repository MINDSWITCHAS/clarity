import { useMemo } from "react";
import { type Generation, type Project } from "@workspace/api-client-react";
import { useI18n } from "@/i18n/use-i18n";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Linkedin,
  Twitter,
  Facebook,
  Presentation,
  Mail,
  BookOpen,
  BarChart2,
  Lightbulb,
  Rocket,
  Sparkles,
  CheckCircle2,
  Activity,
  Hash,
  Star,
  Send,
  Zap,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const READINESS_THRESHOLD = 25;

const CHANNEL_ICON: Record<string, React.ReactNode> = {
  linkedin_post:        <Linkedin className="w-3 h-3" />,
  x_post:               <Twitter className="w-3 h-3" />,
  facebook_post:        <Facebook className="w-3 h-3" />,
  presentation_outline: <Presentation className="w-3 h-3" />,
  content_pack:         <BookOpen className="w-3 h-3" />,
  linkedin_angles:      <Linkedin className="w-3 h-3" />,
  newsletter_post:      <Mail className="w-3 h-3" />,
};

function getChannelLabel(type: string, anglesLabel: string, channelLabels: Record<string, string>): string {
  if (type === "linkedin_angles") return anglesLabel;
  return channelLabels[type] ?? channelLabels.fallback ?? "Post";
}

function formatRelativeDate(iso: string, hp: { today: string; yesterday: string; daysAgo: string; weeksAgo: string }): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return hp.today;
  if (days === 1) return hp.yesterday;
  if (days < 7) return hp.daysAgo.replace("{n}", String(days));
  return hp.weeksAgo.replace("{n}", String(Math.floor(days / 7)));
}

interface PanelsProps {
  postTypeScores: Record<string, number>;
  generationsHistory: Generation[] | undefined;
  activeProject: Project | null;
}

function DevelopmentPanel({
  generationsHistory,
  activeProject,
}: {
  generationsHistory: Generation[] | undefined;
  activeProject: Project | null;
}) {
  const { t } = useI18n();
  const hp = t.historyPanels;
  const gens = generationsHistory ?? [];
  const total = gens.length;
  const rated = gens.filter((g) => g.performanceSignal).length;
  const unrated = total - rated;

  const published = gens.filter((g) => g.publishedAt).length;

  const progressPct = Math.min(100, Math.round((total / READINESS_THRESHOLD) * 100));
  const ratedPct = total > 0 ? Math.round((rated / total) * 100) : 0;
  const publishedPct = total > 0 ? Math.round((published / total) * 100) : 0;

  const progressBarColor =
    progressPct >= 100 ? "bg-emerald-500" : progressPct >= 40 ? "bg-amber-400" : "bg-rose-400";
  const ratedBarColor =
    ratedPct >= 80 ? "bg-emerald-500" : ratedPct >= 40 ? "bg-amber-400" : "bg-rose-400";
  const publishedBarColor =
    publishedPct >= 60 ? "bg-teal-500" : publishedPct >= 20 ? "bg-amber-400" : "bg-rose-400";

  const suggestion = useMemo(() => {
    if (total === 0)
      return {
        icon: <Sparkles className="w-4 h-4 text-brand shrink-0" />,
        text: hp.suggestions.first,
      };
    if (unrated >= 2)
      return {
        icon: <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0" />,
        text: hp.suggestions.unrated.replace("{count}", String(unrated)),
      };
    if (total < 5)
      return {
        icon: <Rocket className="w-4 h-4 text-brand shrink-0" />,
        text: hp.suggestions.keep,
      };
    return {
      icon: <TrendingUp className="w-4 h-4 text-emerald-500 shrink-0" />,
      text: hp.suggestions.great,
    };
  }, [total, unrated, hp]);

  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-5 space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-brand/10 flex items-center justify-center">
          <Rocket className="w-3.5 h-3.5 text-brand" />
        </div>
        <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wide">
          {hp.development}
        </h3>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        {activeProject && (
          <div className="shrink-0 min-w-0 max-w-[200px]">
            <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-0.5">
              {hp.activeProject}
            </p>
            <p className="text-sm font-bold text-foreground truncate">{activeProject.name}</p>
            {activeProject.audience && (
              <p className="text-xs leading-snug truncate text-muted-foreground/70 mt-0.5">{activeProject.audience}</p>
            )}
          </div>
        )}

        <div className="flex items-start gap-2.5 flex-1 min-w-0 bg-muted/30 border border-border/40 rounded-xl px-4 py-3">
          <span className="shrink-0 mt-0.5">{suggestion.icon}</span>
          <p className="text-xs text-foreground/80 leading-relaxed">{suggestion.text}</p>
        </div>

        {total > 0 && (
          <div className="shrink-0 w-full sm:w-40 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] text-muted-foreground/70 uppercase tracking-wider font-semibold">
                  {hp.progress}
                </p>
                <p className="text-xs font-bold text-foreground/70">{total}/{READINESS_THRESHOLD}</p>
              </div>
              <div className="h-2 w-full rounded-full bg-border/30 overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all duration-700", progressBarColor)}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] text-muted-foreground/70 uppercase tracking-wider font-semibold">
                  {hp.rated}
                </p>
                <p className="text-xs font-bold text-foreground/70">{rated}/{total}</p>
              </div>
              <div className="h-2 w-full rounded-full bg-border/30 overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all duration-700", ratedBarColor)}
                  style={{ width: total > 0 ? `${ratedPct}%` : "0%" }}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] text-muted-foreground/70 uppercase tracking-wider font-semibold">
                  Published
                </p>
                <p className="text-xs font-bold text-foreground/70">{published}/{total}</p>
              </div>
              <div className="h-2 w-full rounded-full bg-border/30 overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all duration-700", publishedBarColor)}
                  style={{ width: total > 0 ? `${publishedPct}%` : "0%" }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ReadinessPanel({ generationsHistory }: { generationsHistory: Generation[] | undefined }) {
  const { t } = useI18n();
  const gens = generationsHistory ?? [];
  const total = gens.length;

  const rd = t.history.readiness;
  const progress = Math.min(total / READINESS_THRESHOLD, 1);
  const pct = Math.round(progress * 100);
  const state: "early" | "building" | "ready" =
    total >= READINESS_THRESHOLD ? "ready" : total >= 10 ? "building" : "early";

  const barColor =
    state === "ready" ? "bg-emerald-500" : state === "building" ? "bg-amber-400" : "bg-rose-400";
  const stateColor =
    state === "ready" ? "text-emerald-600" : state === "building" ? "text-amber-600" : "text-rose-500";
  const stateBg =
    state === "ready" ? "bg-emerald-50 dark:bg-emerald-500/10" : state === "building" ? "bg-amber-50 dark:bg-amber-500/10" : "bg-rose-50 dark:bg-rose-500/10";

  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-5 space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center">
          <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
        </div>
        <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wide">
          {rd.title}
        </h3>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {rd.count
                .replace("{count}", String(total))
                .replace("{threshold}", String(READINESS_THRESHOLD))}
            </span>
            <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", stateColor, stateBg)}>
              {state === "ready" ? "✓ Ready" : `${pct}%`}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-border/30 overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-700", barColor)}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="shrink-0 max-w-xs">
          <p className="text-xs text-muted-foreground/80 leading-relaxed">
            {rd.states[state]}
          </p>
        </div>
      </div>
    </div>
  );
}

function InsightsPanel({ generationsHistory }: { generationsHistory: Generation[] | undefined }) {
  const { t } = useI18n();
  const hp = t.historyPanels;
  const ins = t.insights;
  const gens = generationsHistory ?? [];
  const total = gens.length;
  const rated = gens.filter((g) => g.performanceSignal).length;
  const top = gens.filter((g) => g.performanceSignal === "overperformer").length;

  const recent = useMemo(
    () =>
      [...gens]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5),
    [gens]
  );

  const published = gens.filter((g) => g.publishedAt).length;
  const withHook = gens.filter((g) => g.selectedHook).length;

  const statCards = [
    { label: ins.total, value: total, icon: Hash, bg: "bg-blue-50 dark:bg-blue-500/10", iconColor: "text-blue-500" },
    { label: ins.evaluated, value: rated, icon: Activity, bg: "bg-violet-50 dark:bg-violet-500/10", iconColor: "text-violet-500" },
    {
      label: ins.topPosts,
      value: top,
      icon: Star,
      bg: "bg-emerald-50 dark:bg-emerald-500/10",
      iconColor: "text-emerald-500",
      highlight: top > 0,
    },
    { label: "Published", value: published, icon: Send, bg: "bg-teal-50 dark:bg-teal-500/10", iconColor: "text-teal-500" },
    { label: "Hook set", value: withHook, icon: Zap, bg: "bg-amber-50 dark:bg-amber-500/10", iconColor: "text-amber-500" },
  ];

  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-5 space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-violet-500/10 flex items-center justify-center">
          <BarChart2 className="w-3.5 h-3.5 text-violet-500" />
        </div>
        <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wide">
          {ins.title}
        </h3>
      </div>

      {total === 0 ? (
        <p className="text-xs text-muted-foreground/60 py-2">
          {hp.emptyInsight}
        </p>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6">
          <div className="flex gap-3 shrink-0">
            {statCards.map(({ label, value, icon: Icon, bg, iconColor, highlight }) => (
              <div
                key={label}
                className={cn("rounded-xl px-4 py-3 text-center min-w-[72px]", bg)}
              >
                <div className="flex items-center justify-center gap-1.5 mb-1">
                  <Icon className={cn("w-3.5 h-3.5", iconColor)} />
                </div>
                <p className={cn("text-xl font-bold leading-none", highlight ? "text-emerald-600" : "text-foreground")}>
                  {value}
                </p>
                <p className="text-[10px] text-muted-foreground/70 mt-1 font-medium">{label}</p>
              </div>
            ))}
          </div>

          {recent.length > 0 && (
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-2">
                {ins.recentActivity}
              </p>
              <div className="flex gap-2 flex-wrap">
                {recent.map((gen) => (
                  <div
                    key={gen.id}
                    className="flex items-center gap-1.5 bg-muted/40 border border-border/30 rounded-full px-3 py-1.5 hover:bg-muted/70 hover:border-border/60 transition-all cursor-default"
                  >
                    <span className="text-muted-foreground/70 shrink-0">
                      {CHANNEL_ICON[gen.outputs[0]?.type ?? ""] ?? <Minus className="w-3 h-3" />}
                    </span>
                    <span className="text-[10.5px] font-medium text-foreground/70 max-w-[60px] truncate">
                      {getChannelLabel(gen.outputs[0]?.type ?? "", hp.channelAngles, hp.channelLabels)}
                    </span>
                    <span className="text-[10px] text-muted-foreground/40 shrink-0">
                      {formatRelativeDate(gen.createdAt, hp)}
                    </span>
                    {gen.performanceSignal && (
                      <span
                        className={cn(
                          "w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0",
                          gen.performanceSignal === "overperformer"
                            ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20"
                            : gen.performanceSignal === "underperformer"
                            ? "bg-rose-100 text-rose-600 dark:bg-rose-500/20"
                            : "bg-gray-100 text-gray-500 dark:bg-gray-500/20"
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

          <div className="shrink-0 space-y-1.5">
            {gens.some((g) => g.performanceSignal === "overperformer") && (
              <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-500/10 rounded-lg px-3 py-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 truncate max-w-[140px]">
                  {gens.find((g) => g.performanceSignal === "overperformer")?.postType ?? ""}
                </p>
              </div>
            )}
            {gens.some((g) => g.performanceSignal === "underperformer") && (
              <div className="flex items-center gap-2 bg-rose-50 dark:bg-rose-500/10 rounded-lg px-3 py-1.5">
                <TrendingDown className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <p className="text-[11px] font-medium text-rose-700 dark:text-rose-400 truncate max-w-[140px]">
                  {gens.find((g) => g.performanceSignal === "underperformer")?.postType ?? ""}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function HistoryBottomPanels({
  postTypeScores: _postTypeScores,
  generationsHistory,
  activeProject,
}: PanelsProps) {
  return (
    <div className="flex flex-col p-5 space-y-4">
      <DevelopmentPanel generationsHistory={generationsHistory} activeProject={activeProject} />
      <ReadinessPanel generationsHistory={generationsHistory} />
      <InsightsPanel generationsHistory={generationsHistory} />
    </div>
  );
}
