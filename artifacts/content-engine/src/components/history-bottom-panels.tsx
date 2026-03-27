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
  CheckCircle2,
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
  instagram_caption:    <Instagram className="w-3 h-3" />,
  facebook_post:        <Facebook className="w-3 h-3" />,
  presentation_outline: <Presentation className="w-3 h-3" />,
  content_pack:         <BookOpen className="w-3 h-3" />,
  linkedin_angles:      <Linkedin className="w-3 h-3" />,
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

function PanelHeader({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="shrink-0 px-5 py-2 border-b border-border/50 bg-card/40 flex items-center gap-2">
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

  const suggestion = useMemo(() => {
    if (total === 0)
      return {
        icon: <Sparkles className="w-3.5 h-3.5 text-brand shrink-0" />,
        text: hp.suggestions.first,
      };
    if (unrated >= 2)
      return {
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />,
        text: hp.suggestions.unrated.replace("{count}", String(unrated)),
      };
    if (total < 5)
      return {
        icon: <Rocket className="w-3.5 h-3.5 text-brand shrink-0" />,
        text: hp.suggestions.keep,
      };
    return {
      icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />,
      text: hp.suggestions.great,
    };
  }, [total, unrated, hp]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden border-b border-border/60">
      <PanelHeader icon={<Rocket className="w-3.5 h-3.5" />} label={hp.development} />
      <div className="flex-1 overflow-hidden px-4 sm:px-5 py-2 sm:py-0 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
        {activeProject && (
          <div className="shrink-0 min-w-0 max-w-[200px]">
            <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-0.5">
              {hp.activeProject}
            </p>
            <p className="text-sm font-semibold text-foreground truncate">{activeProject.name}</p>
            {activeProject.audience && (
              <p className="text-[11px] leading-tight truncate text-muted-foreground">{activeProject.audience}</p>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 flex-1 min-w-0 bg-card border border-border/50 rounded-xl px-3 py-2">
          <span className="shrink-0">{suggestion.icon}</span>
          <p className="text-[11px] text-foreground/80 truncate">{suggestion.text}</p>
        </div>

        {total > 0 && (
          <div className="shrink-0 w-full sm:w-36 space-y-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider font-semibold">
                  {hp.progress}
                </p>
                <p className="text-[10px] text-muted-foreground">{total}/{READINESS_THRESHOLD}</p>
              </div>
              <div className="h-1.5 w-full rounded-full bg-border/40 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand/60 transition-all duration-700"
                  style={{ width: `${Math.min(100, (total / READINESS_THRESHOLD) * 100)}%` }}
                />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider font-semibold">
                  {hp.rated}
                </p>
                <p className="text-[10px] text-muted-foreground">{rated}/{total}</p>
              </div>
              <div className="h-1 w-full rounded-full bg-border/40 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500/60 transition-all duration-700"
                  style={{ width: total > 0 ? `${(rated / total) * 100}%` : "0%" }}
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
    state === "ready" ? "bg-emerald-500" : state === "building" ? "bg-brand/70" : "bg-muted-foreground/25";
  const stateColor =
    state === "ready" ? "text-emerald-600" : state === "building" ? "text-brand" : "text-muted-foreground/50";

  return (
    <div className="flex-1 flex flex-col overflow-hidden border-b border-border/60">
      <PanelHeader icon={<Lightbulb className="w-3.5 h-3.5" />} label={rd.title} />
      <div className="flex-1 overflow-hidden px-4 sm:px-5 py-2 sm:py-0 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-8">
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {rd.count
                .replace("{count}", String(total))
                .replace("{threshold}", String(READINESS_THRESHOLD))}
            </span>
            <span className={cn("text-[11px] font-bold", stateColor)}>
              {state === "ready" ? "✓ Ready" : `${pct}%`}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-border/50 overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-700", barColor)}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="shrink-0 max-w-xs">
          <p className="text-[11.5px] text-muted-foreground/80 leading-relaxed">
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

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <PanelHeader icon={<BarChart2 className="w-3.5 h-3.5" />} label={ins.title} />
      <div className="flex-1 overflow-hidden px-4 sm:px-5 py-2 sm:py-0 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
        {total === 0 ? (
          <p className="text-xs text-muted-foreground">
            {hp.emptyInsight}
          </p>
        ) : (
          <>
            <div className="flex gap-3 shrink-0">
              {[
                { label: ins.total, value: total },
                { label: ins.evaluated, value: rated },
                {
                  label: ins.topPosts,
                  value: top,
                  highlight: top > 0,
                  down: gens.filter((g) => g.performanceSignal === "underperformer").length,
                },
              ].map(({ label, value, highlight }) => (
                <div
                  key={label}
                  className="bg-card border border-border/50 rounded-xl px-3 py-2 text-center min-w-[56px]"
                >
                  <p className={cn("text-base font-bold", highlight ? "text-emerald-600" : "text-foreground")}>
                    {value}
                  </p>
                  <p className="text-[10px] text-muted-foreground leading-tight">{label}</p>
                </div>
              ))}
            </div>

            {recent.length > 0 && (
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-1.5">
                  {ins.recentActivity}
                </p>
                <div className="flex gap-1.5 flex-wrap">
                  {recent.map((gen) => (
                    <div
                      key={gen.id}
                      className="flex items-center gap-1.5 bg-card border border-border/40 rounded-lg px-2 py-1"
                    >
                      <span className="text-muted-foreground/60 shrink-0">
                        {CHANNEL_ICON[gen.outputs[0]?.type ?? ""] ?? <Minus className="w-3 h-3" />}
                      </span>
                      <span className="text-[10px] text-foreground/70 max-w-[56px] truncate">
                        {getChannelLabel(gen.outputs[0]?.type ?? "", hp.channelAngles, hp.channelLabels)}
                      </span>
                      <span className="text-[10px] text-muted-foreground/40 shrink-0">
                        {formatRelativeDate(gen.createdAt, hp)}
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

            <div className="shrink-0 space-y-1">
              {gens.some((g) => g.performanceSignal === "overperformer") && (
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="w-3 h-3 text-emerald-500 shrink-0" />
                  <p className="text-[10.5px] text-emerald-700/80 truncate max-w-[140px]">
                    {gens.find((g) => g.performanceSignal === "overperformer")?.postType ?? ""}
                  </p>
                </div>
              )}
              {gens.some((g) => g.performanceSignal === "underperformer") && (
                <div className="flex items-center gap-1.5">
                  <TrendingDown className="w-3 h-3 text-amber-500 shrink-0" />
                  <p className="text-[10.5px] text-amber-700/80 truncate max-w-[140px]">
                    {gens.find((g) => g.performanceSignal === "underperformer")?.postType ?? ""}
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function HistoryBottomPanels({
  postTypeScores: _postTypeScores,
  generationsHistory,
  activeProject,
}: PanelsProps) {
  return (
    <div className="flex flex-col h-full">
      <DevelopmentPanel generationsHistory={generationsHistory} activeProject={activeProject} />
      <ReadinessPanel generationsHistory={generationsHistory} />
      <InsightsPanel generationsHistory={generationsHistory} />
    </div>
  );
}
