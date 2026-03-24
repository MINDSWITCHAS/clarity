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

const CHANNEL_LABEL: Record<string, string> = {
  linkedin_post:        "LinkedIn",
  x_post:               "X",
  instagram_caption:    "Instagram",
  facebook_post:        "Facebook",
  presentation_outline: "Slides",
  content_pack:         "Pack",
  linkedin_angles:      "3 vinkler",
};

function formatRelativeDate(iso: string, locale: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (locale === "da") {
    if (days === 0) return "I dag";
    if (days === 1) return "I går";
    if (days < 7) return `${days}d`;
    return `${Math.floor(days / 7)}u`;
  }
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d`;
  return `${Math.floor(days / 7)}w`;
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

// ─── 1. DIN UDVIKLING ─────────────────────────────────────────────────────────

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
        icon: <Sparkles className="w-3.5 h-3.5 text-brand shrink-0" />,
        text: locale === "da"
          ? "Generer dit første indhold for at starte din rejse"
          : "Generate your first content to start your journey",
      };
    if (unrated >= 2)
      return {
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />,
        text: locale === "da"
          ? `${unrated} uvurderede posts — vurder dem for at låse anbefalinger op`
          : `${unrated} unrated posts — rate them to unlock recommendations`,
      };
    if (total < 5)
      return {
        icon: <Rocket className="w-3.5 h-3.5 text-brand shrink-0" />,
        text: locale === "da"
          ? "Fortsæt med at generere for at bygge et stærkere mønster"
          : "Keep generating to build a stronger pattern",
      };
    return {
      icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />,
      text: locale === "da"
        ? "Du er godt i gang — eksperimenter med nye formater"
        : "You're doing great — experiment with new formats",
    };
  }, [total, unrated, locale]);

  const devLabel = locale === "da" ? "Din udvikling" : "Development";

  return (
    <div className="flex-1 flex flex-col overflow-hidden border-b border-border/60">
      <PanelHeader icon={<Rocket className="w-3.5 h-3.5" />} label={devLabel} />
      <div className="flex-1 overflow-hidden px-5 py-0 flex items-center gap-6">
        {/* Active project */}
        {activeProject && (
          <div className="shrink-0 min-w-0 max-w-[200px]">
            <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-0.5">
              {locale === "da" ? "Aktivt projekt" : "Active project"}
            </p>
            <p className="text-sm font-semibold text-foreground truncate">{activeProject.name}</p>
            {activeProject.audience && (
              <p className="text-[10.5px] text-muted-foreground truncate">{activeProject.audience}</p>
            )}
          </div>
        )}

        {/* Suggestion */}
        <div className="flex items-center gap-2 flex-1 min-w-0 bg-card border border-border/50 rounded-xl px-3 py-2">
          <span className="shrink-0">{suggestion.icon}</span>
          <p className="text-[11px] text-foreground/80 truncate">{suggestion.text}</p>
        </div>

        {/* Progress bars */}
        {total > 0 && (
          <div className="shrink-0 w-36 space-y-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider font-semibold">
                  {locale === "da" ? "Fremgang" : "Progress"}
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
                  {locale === "da" ? "Vurderet" : "Rated"}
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

// ─── 2. ANBEFALINGSPARATHED ───────────────────────────────────────────────────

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
      <div className="flex-1 overflow-hidden px-5 py-0 flex items-center gap-8">
        {/* Progress bar */}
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

        {/* State description */}
        <div className="shrink-0 max-w-xs">
          <p className="text-[11.5px] text-muted-foreground/80 leading-relaxed">
            {rd.states[state]}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── 3. INDSIGT ───────────────────────────────────────────────────────────────

function InsightsPanel({ generationsHistory }: { generationsHistory: Generation[] | undefined }) {
  const { t, locale } = useI18n();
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

  const ins = (t as unknown as Record<string, unknown>).insights as Record<string, string>;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <PanelHeader icon={<BarChart2 className="w-3.5 h-3.5" />} label={ins?.title ?? "Indsigt"} />
      <div className="flex-1 overflow-hidden px-5 py-0 flex items-center gap-6">
        {total === 0 ? (
          <p className="text-xs text-muted-foreground">
            {locale === "da" ? "Generer indhold for at se indsigt" : "Generate content to see insights"}
          </p>
        ) : (
          <>
            {/* Performance stats */}
            <div className="flex gap-3 shrink-0">
              {[
                { label: ins?.total ?? "Total", value: total },
                { label: ins?.evaluated ?? "Vurderet", value: rated },
                {
                  label: ins?.topPosts ?? "Top",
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

            {/* Recent activity */}
            {recent.length > 0 && (
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-1.5">
                  {ins?.recentActivity ?? "Seneste aktivitet"}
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
                        {CHANNEL_LABEL[gen.outputs[0]?.type ?? ""] ?? "Post"}
                      </span>
                      <span className="text-[10px] text-muted-foreground/40 shrink-0">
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

            {/* Top/bottom type hints */}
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

// ─── Export ───────────────────────────────────────────────────────────────────

export function HistoryBottomPanels({
  postTypeScores: _postTypeScores,
  generationsHistory,
  activeProject,
}: PanelsProps) {
  return (
    <div className="flex flex-col h-full">
      {/* 1/6 — Din Udvikling */}
      <DevelopmentPanel generationsHistory={generationsHistory} activeProject={activeProject} />
      {/* 1/6 — Anbefalingsparathed */}
      <ReadinessPanel generationsHistory={generationsHistory} />
      {/* 1/6 — Indsigt */}
      <InsightsPanel generationsHistory={generationsHistory} />
    </div>
  );
}
