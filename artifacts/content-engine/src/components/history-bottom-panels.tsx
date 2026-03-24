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
  presentation_outline: "Presentation",
  content_pack:         "Content Pack",
  linkedin_angles:      "LinkedIn Angles",
};

const POST_TYPE_LABEL_DA: Record<string, string> = {
  "Personal":              "Personlig",
  "Professional insight":  "Faglig indsigt",
  "Sales":                 "Salg",
  "Case":                  "Case",
  "Opinion":               "Holdning",
  "Behind the scenes":     "Behind the scenes",
  "Educational":           "Uddannende",
  "Offer / campaign":      "Tilbud / kampagne",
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
    <div className="shrink-0 px-4 py-3 border-b border-border/50 flex items-center gap-2">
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

function InsightsPanel({ generationsHistory }: { generationsHistory: Generation[] | undefined }) {
  const { t, locale } = useI18n();
  const total = generationsHistory?.length ?? 0;
  const rated = generationsHistory?.filter(g => g.performanceSignal).length ?? 0;
  const top = generationsHistory?.filter(g => g.performanceSignal === "overperformer").length ?? 0;

  const recent = useMemo(() => {
    if (!generationsHistory) return [];
    return [...generationsHistory]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 4);
  }, [generationsHistory]);

  const ins = (t as unknown as Record<string, unknown>).insights as Record<string, string>;

  return (
    <div className="flex-1 min-w-0 flex flex-col overflow-hidden border-r border-border/60">
      <PanelHeader icon={<BarChart2 className="w-3.5 h-3.5" />} label={ins?.title ?? "Indsigt"} />
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {total === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-6 text-center gap-2">
            <BarChart2 className="w-6 h-6 text-muted-foreground/20" />
            <p className="text-xs text-muted-foreground">{ins?.emptyTitle ?? "Ingen data endnu"}</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: ins?.total ?? "Total", value: total },
                { label: ins?.evaluated ?? "Vurderet", value: rated },
                { label: ins?.topPosts ?? "Top posts", value: top, highlight: top > 0 },
              ].map(({ label, value, highlight }) => (
                <div key={label} className="bg-card border border-border/50 rounded-xl px-2 py-2.5 text-center">
                  <p className={cn("text-base font-bold", highlight ? "text-emerald-600" : "text-foreground")}>
                    {value}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{label}</p>
                </div>
              ))}
            </div>

            {recent.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
                  {ins?.recentActivity ?? "Seneste aktivitet"}
                </p>
                <div className="space-y-1">
                  {recent.map((gen) => (
                    <div key={gen.id} className="flex items-center gap-2 bg-card border border-border/40 rounded-lg px-2.5 py-1.5">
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
                        <span className={cn(
                          "text-[10px] font-bold shrink-0",
                          gen.performanceSignal === "overperformer" ? "text-emerald-600" :
                          gen.performanceSignal === "underperformer" ? "text-amber-600" :
                          "text-muted-foreground"
                        )}>
                          {gen.performanceSignal === "overperformer" ? "↑" :
                           gen.performanceSignal === "underperformer" ? "↓" : "→"}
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

function RecommendationsPanel({ postTypeScores }: { postTypeScores: Record<string, number> }) {
  const { t, locale } = useI18n();
  const ins = (t as unknown as Record<string, unknown>).insights as Record<string, string>;

  const entries = Object.entries(postTypeScores);
  const topType = useMemo(() => {
    const filtered = entries.filter(([, s]) => s > 0.3);
    return filtered.length ? filtered.sort(([, a], [, b]) => b - a)[0] : null;
  }, [entries]);

  const bottomType = useMemo(() => {
    const filtered = entries.filter(([, s]) => s < -0.15);
    return filtered.length ? filtered.sort(([, a], [, b]) => a - b)[0] : null;
  }, [entries]);

  const hasData = topType || bottomType;
  const labelKey = (type: string) =>
    locale === "da" ? (POST_TYPE_LABEL_DA[type] ?? type) : type;

  return (
    <div className="flex-1 min-w-0 flex flex-col overflow-hidden border-r border-border/60">
      <PanelHeader icon={<Lightbulb className="w-3.5 h-3.5" />} label={ins?.recommendations ?? "Anbefalinger"} />
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {!hasData ? (
          <div className="flex flex-col items-center justify-center h-full py-6 text-center gap-2">
            <Lightbulb className="w-6 h-6 text-muted-foreground/20" />
            <p className="text-xs text-muted-foreground leading-relaxed max-w-[160px] mx-auto">
              {locale === "da"
                ? "Vurder dine posts for at få anbefalinger"
                : "Rate your posts to get recommendations"}
            </p>
          </div>
        ) : (
          <>
            {topType && (
              <div className="flex items-start gap-2.5 bg-emerald-50/80 border border-emerald-200/60 rounded-xl px-3 py-2.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-semibold text-emerald-800">{labelKey(topType[0])}</p>
                  <p className="text-[11px] text-emerald-700/70 leading-snug mt-0.5">
                    {ins?.topTypeHint ?? "Performer godt — brug mere af denne type"}
                  </p>
                </div>
              </div>
            )}
            {bottomType && (
              <div className="flex items-start gap-2.5 bg-amber-50/80 border border-amber-200/60 rounded-xl px-3 py-2.5">
                <TrendingDown className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-semibold text-amber-800">{labelKey(bottomType[0])}</p>
                  <p className="text-[11px] text-amber-700/70 leading-snug mt-0.5">
                    {ins?.bottomTypeHint ?? "Performer lavt — overvej at justere tilgangen"}
                  </p>
                </div>
              </div>
            )}
            {!topType && !bottomType && (
              <div className="flex items-start gap-2.5 bg-card border border-border/50 rounded-xl px-3 py-2.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0 mt-0.5" />
                <p className="text-[11px] text-muted-foreground">
                  {locale === "da"
                    ? "Alle post-typer performer som forventet"
                    : "All post types are performing as expected"}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function DevelopmentPanel({
  generationsHistory,
  activeProject,
}: {
  generationsHistory: Generation[] | undefined;
  activeProject: Project | null;
}) {
  const { locale } = useI18n();
  const total = generationsHistory?.length ?? 0;
  const rated = generationsHistory?.filter(g => g.performanceSignal).length ?? 0;
  const unrated = total - rated;

  const suggestion = useMemo(() => {
    if (total === 0) {
      return locale === "da"
        ? { icon: <Sparkles className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />, text: "Generer dit første indhold for at starte din rejse" }
        : { icon: <Sparkles className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />, text: "Generate your first content to start your journey" };
    }
    if (unrated >= 2) {
      return locale === "da"
        ? { icon: <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />, text: `Du har ${unrated} uvurderede posts. Vurder dem for at låse anbefalinger op.` }
        : { icon: <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />, text: `You have ${unrated} unrated posts. Rate them to unlock recommendations.` };
    }
    if (total < 5) {
      return locale === "da"
        ? { icon: <Rocket className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />, text: "Fortsæt med at generere for at bygge et stærkere mønster" }
        : { icon: <Rocket className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />, text: "Keep generating to build a stronger pattern" };
    }
    return locale === "da"
      ? { icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />, text: "Du er godt i gang — eksperimenter med nye formater for at udvide dit repertoire" }
      : { icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />, text: "You're doing great — experiment with new formats to expand your repertoire" };
  }, [total, unrated, locale]);

  const devLabel = locale === "da" ? "Udvikling" : "Development";

  return (
    <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
      <PanelHeader icon={<Rocket className="w-3.5 h-3.5" />} label={devLabel} />
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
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

        <div className="flex items-start gap-2.5 bg-card border border-border/50 rounded-xl px-3 py-2.5">
          {suggestion.icon}
          <p className="text-[11px] text-foreground/80 leading-snug">{suggestion.text}</p>
        </div>

        {total > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
              {locale === "da" ? "Fremgang" : "Progress"}
            </p>
            <div className="relative h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-brand rounded-full transition-all duration-700"
                style={{ width: `${Math.min(100, (total / 10) * 100)}%` }}
              />
            </div>
            <p className="text-[10px] text-muted-foreground">
              {locale === "da"
                ? `${total} af 10 posts for fuld indsigt`
                : `${total} of 10 posts for full insights`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function HistoryBottomPanels({ postTypeScores, generationsHistory, activeProject }: PanelsProps) {
  return (
    <div className="flex h-full">
      <InsightsPanel generationsHistory={generationsHistory} />
      <RecommendationsPanel postTypeScores={postTypeScores} />
      <DevelopmentPanel generationsHistory={generationsHistory} activeProject={activeProject} />
    </div>
  );
}
