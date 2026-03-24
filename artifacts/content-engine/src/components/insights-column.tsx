import { useMemo } from "react";
import { type Generation } from "@workspace/api-client-react";
import { useI18n } from "@/i18n/use-i18n";
import { TrendingUp, TrendingDown, Minus, Linkedin, Twitter, Instagram, Facebook, Presentation, BookOpen, BarChart2 } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Project } from "@workspace/api-client-react";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const CHANNEL_ICON: Record<string, React.ReactNode> = {
  linkedin_post:         <Linkedin className="w-3 h-3" />,
  x_post:                <Twitter className="w-3 h-3" />,
  instagram_caption:     <Instagram className="w-3 h-3" />,
  facebook_post:         <Facebook className="w-3 h-3" />,
  presentation_outline:  <Presentation className="w-3 h-3" />,
  content_pack:          <BookOpen className="w-3 h-3" />,
  linkedin_angles:       <Linkedin className="w-3 h-3" />,
};

const CHANNEL_LABEL: Record<string, string> = {
  linkedin_post:         "LinkedIn",
  x_post:                "X",
  instagram_caption:     "Instagram",
  facebook_post:         "Facebook",
  presentation_outline:  "Presentation",
  content_pack:          "Content Pack",
  linkedin_angles:       "LinkedIn Angles",
};

const POST_TYPE_LABEL: Record<string, string> = {
  "Personal":               "Personlig",
  "Professional insight":   "Faglig indsigt",
  "Sales":                  "Salg",
  "Case":                   "Case",
  "Opinion":                "Holdning",
  "Behind the scenes":      "Behind the scenes",
  "Educational":            "Uddannende",
  "Offer / campaign":       "Tilbud / kampagne",
};

interface InsightsColumnProps {
  postTypeScores: Record<string, number>;
  generationsHistory: Generation[] | undefined;
  activeProject: Project | null;
}

function formatRelativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return "I dag";
  if (days === 1) return "I går";
  if (days < 7) return `${days} dage siden`;
  if (days < 30) return `${Math.floor(days / 7)} uge${Math.floor(days / 7) > 1 ? "r" : ""} siden`;
  return `${Math.floor(days / 30)} mdr. siden`;
}

export function InsightsColumn({ postTypeScores, generationsHistory, activeProject }: InsightsColumnProps) {
  const { t } = useI18n();

  const topType = useMemo(() => {
    const entries = Object.entries(postTypeScores).filter(([, s]) => s > 0.4);
    if (!entries.length) return null;
    return entries.sort(([, a], [, b]) => b - a)[0];
  }, [postTypeScores]);

  const bottomType = useMemo(() => {
    const entries = Object.entries(postTypeScores).filter(([, s]) => s < -0.2);
    if (!entries.length) return null;
    return entries.sort(([, a], [, b]) => a - b)[0];
  }, [postTypeScores]);

  const recentActivity = useMemo(() => {
    if (!generationsHistory) return [];
    return [...generationsHistory]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }, [generationsHistory]);

  const totalCount = generationsHistory?.length ?? 0;
  const evaluatedCount = generationsHistory?.filter(g => g.performanceSignal).length ?? 0;
  const overCount = generationsHistory?.filter(g => g.performanceSignal === "overperformer").length ?? 0;

  return (
    <div className="h-full flex flex-col overflow-y-auto bg-background">
      {/* Header */}
      <div className="px-5 py-3 border-b border-border/50 flex items-center gap-2 shrink-0">
        <BarChart2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
          {t.insights?.title ?? "Indsigt"}
        </span>
      </div>

      <div className="flex-1 px-5 py-4 space-y-6">

        {/* Active project context */}
        {activeProject && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-wider">
              {t.insights?.activeProject ?? "Aktivt projekt"}
            </p>
            <div className="bg-card border border-border/50 rounded-xl px-3.5 py-3">
              <p className="text-sm font-semibold text-foreground truncate">{activeProject.name}</p>
              {activeProject.audience && (
                <p className="text-[12px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                  {activeProject.audience}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Performance summary */}
        {totalCount > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-wider">
              {t.insights?.performance ?? "Performance"}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-card border border-border/50 rounded-xl px-2 py-2.5 text-center">
                <p className="text-lg font-bold text-foreground">{totalCount}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                  {t.insights?.total ?? "Total"}
                </p>
              </div>
              <div className="bg-card border border-border/50 rounded-xl px-2 py-2.5 text-center">
                <p className="text-lg font-bold text-foreground">{evaluatedCount}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                  {t.insights?.evaluated ?? "Vurderet"}
                </p>
              </div>
              <div className="bg-card border border-border/50 rounded-xl px-2 py-2.5 text-center">
                <p className={cn("text-lg font-bold", overCount > 0 ? "text-emerald-600" : "text-foreground")}>
                  {overCount}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                  {t.insights?.topPosts ?? "Top posts"}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Post type recommendations */}
        {(topType || bottomType) && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-wider">
              {t.insights?.recommendations ?? "Anbefalinger"}
            </p>
            <div className="space-y-2">
              {topType && (
                <div className="flex items-start gap-2.5 bg-emerald-50/70 border border-emerald-200/60 rounded-xl px-3.5 py-3">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-emerald-800">
                      {POST_TYPE_LABEL[topType[0]] ?? topType[0]}
                    </p>
                    <p className="text-[11px] text-emerald-700/70 leading-snug mt-0.5">
                      {t.insights?.topTypeHint ?? "Performer godt — brug mere af denne type"}
                    </p>
                  </div>
                </div>
              )}
              {bottomType && (
                <div className="flex items-start gap-2.5 bg-amber-50/70 border border-amber-200/60 rounded-xl px-3.5 py-3">
                  <TrendingDown className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-amber-800">
                      {POST_TYPE_LABEL[bottomType[0]] ?? bottomType[0]}
                    </p>
                    <p className="text-[11px] text-amber-700/70 leading-snug mt-0.5">
                      {t.insights?.bottomTypeHint ?? "Performer lavt — overvej at justere tilgangen"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Recent activity */}
        {recentActivity.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-wider">
              {t.insights?.recentActivity ?? "Seneste aktivitet"}
            </p>
            <div className="space-y-1.5">
              {recentActivity.map((gen) => (
                <div
                  key={gen.id}
                  className="flex items-start gap-2.5 bg-card border border-border/40 rounded-xl px-3 py-2.5"
                >
                  <span className="mt-0.5 text-muted-foreground/60 shrink-0">
                    {CHANNEL_ICON[gen.outputs[0]?.type ?? ""] ?? <Minus className="w-3 h-3" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-foreground truncate">
                      {CHANNEL_LABEL[gen.outputs[0]?.type ?? ""] ?? gen.outputs[0]?.type ?? "Post"}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10px] text-muted-foreground/60">
                        {formatRelativeDate(gen.createdAt)}
                      </span>
                      {gen.performanceSignal && (
                        <>
                          <span className="w-px h-2.5 bg-border/60" />
                          <span className={cn(
                            "text-[10px] font-semibold",
                            gen.performanceSignal === "overperformer" ? "text-emerald-600" :
                            gen.performanceSignal === "underperformer" ? "text-amber-600" :
                            "text-muted-foreground"
                          )}>
                            {gen.performanceSignal === "overperformer" ? "↑" :
                             gen.performanceSignal === "underperformer" ? "↓" : "→"}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {totalCount === 0 && (
          <div className="flex flex-col items-center justify-center py-10 text-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-muted flex items-center justify-center">
              <BarChart2 className="w-5 h-5 text-muted-foreground/50" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground/60">
                {t.insights?.emptyTitle ?? "Ingen data endnu"}
              </p>
              <p className="text-[12px] text-muted-foreground mt-1 leading-relaxed max-w-[180px] mx-auto">
                {t.insights?.emptyBody ?? "Generer dit første indhold for at se indsigt her"}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
