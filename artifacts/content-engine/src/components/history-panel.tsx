import { useState } from "react";
import {
  useListGenerations,
  useDeleteGeneration,
  type GeneratedContentItem,
  type Generation,
} from "@workspace/api-client-react";
import { ResultCard } from "@/components/result-card";
import { Button } from "@/components/ui/button";
import { Repeat2, Clock, Trash2, RefreshCw, X, TrendingUp, MousePointerClick } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useI18n } from "@/i18n/use-i18n";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type TimeStrings = {
  timeJustNow: string;
  timeMinsAgo: string;
  timeHoursAgo: string;
  timeYesterday: string;
  timeDaysAgo: string;
};

function formatRelativeTime(dateStr: string, ts: TimeStrings, locale: string): string {
  const date = new Date(dateStr);
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);
  if (mins < 1) return ts.timeJustNow;
  if (mins < 60) return ts.timeMinsAgo.replace("{n}", String(mins));
  if (hours < 24) return ts.timeHoursAgo.replace("{n}", String(hours));
  if (days === 1) return ts.timeYesterday;
  if (days < 7) return ts.timeDaysAgo.replace("{n}", String(days));
  return date.toLocaleDateString(locale === "da" ? "da-DK" : "en-GB", { day: "numeric", month: "short" });
}

function getOutputTypes(outputs: GeneratedContentItem[]): string[] {
  return [...new Set(outputs.map((o) => o.type))];
}

interface GroupedResultsProps {
  items: GeneratedContentItem[];
  language: string;
}

function GroupedResults({ items, language }: GroupedResultsProps) {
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
                          {(t.home.typeLabels as Record<string, string>)[type] ?? type}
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

interface HistoryPanelProps {
  onClose: () => void;
  onReuseInput: (projectId: number, projectName: string, inputText: string) => void;
}

export function HistoryPanel({ onClose, onReuseInput }: HistoryPanelProps) {
  const { t, locale } = useI18n();
  const { data: generations, isLoading, refetch } = useListGenerations();
  const deleteGeneration = useDeleteGeneration();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const selected = (generations as Generation[] | undefined)?.find(
    (g) => g.id === selectedId
  ) ?? null;

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteGeneration.mutateAsync({ id });
    if (selectedId === id) setSelectedId(null);
  };

  const count = (generations as Generation[] | undefined)?.length ?? 0;

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      {/* Header */}
      <div className="shrink-0 border-b border-border/50 px-6 py-3.5 bg-card/60 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <TrendingUp className="w-4 h-4 text-success shrink-0" />
          <div className="min-w-0">
            <h2 className="font-semibold text-sm">{t.history.title}</h2>
            {count > 0 && (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-px">
                <TrendingUp className="w-3 h-3 text-success" />
                {count} outputs · {t.history.progressionLabel}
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
        <div className="w-[272px] shrink-0 border-r border-border/50 overflow-y-auto bg-muted/[0.03]">
          {isLoading ? (
            <div className="p-3 space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-20 bg-muted/60 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : !generations?.length ? (
            <div className="p-8 text-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-muted/60 flex items-center justify-center mx-auto">
                <Clock className="w-5 h-5 text-muted-foreground/30" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground/50 mb-1">{t.history.empty}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t.history.emptyHint}
                </p>
              </div>
              <button
                onClick={onClose}
                className="text-xs font-semibold text-brand hover:text-brand/80 transition-colors"
              >
                {t.history.emptyCta} →
              </button>
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {(generations as Generation[]).map((gen) => {
                const isActive = gen.id === selectedId;
                const types = getOutputTypes(gen.outputs as GeneratedContentItem[]);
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
                          "text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 max-w-[150px] truncate",
                          isActive
                            ? "bg-primary/15 text-primary"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        {gen.projectName}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[10px] text-muted-foreground/60">
                          {formatRelativeTime(gen.createdAt, t.history, locale)}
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
                    <p className="text-xs text-foreground/65 leading-snug line-clamp-2">
                      {gen.inputText}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {types.map((type) => (
                        <span
                          key={type}
                          className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-medium"
                        >
                          {(t.home.typeLabels as Record<string, string>)[type] ?? type}
                        </span>
                      ))}
                      {gen.language !== "english" && (
                        <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-medium">
                          {gen.language === "both" ? "DA+EN" : "DA"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: detail */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center p-12">
              <div className="text-center space-y-3">
                <div className="w-10 h-10 rounded-xl bg-muted/50 flex items-center justify-center mx-auto">
                  <MousePointerClick className="w-5 h-5 text-muted-foreground/30" />
                </div>
                <p className="text-sm font-medium text-foreground/35">
                  {t.history.selectPrompt}
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Detail header */}
              <div className="shrink-0 border-b border-border/40 px-5 py-3 bg-card/50 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{selected.projectName}</p>
                  <p className="text-xs text-muted-foreground mt-px">
                    {formatRelativeTime(selected.createdAt, t.history, locale)}
                    {" · "}
                    {selected.language === "both"
                      ? `${t.home.languageDanish} + ${t.home.languageEnglish}`
                      : selected.language === "danish"
                      ? t.home.languageDanish
                      : t.home.languageEnglish}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Button
                    size="sm"
                    className="gap-1.5 text-xs h-8 rounded-lg"
                    onClick={() =>
                      onReuseInput(selected.projectId, selected.projectName, selected.inputText)
                    }
                  >
                    <Repeat2 className="w-3.5 h-3.5" />
                    {t.history.reuseInput}
                  </Button>
                  <p className="text-[10px] text-muted-foreground">{t.history.reuseHint}</p>
                </div>
              </div>

              {/* Source text preview */}
              <div className="shrink-0 px-5 py-3 border-b border-border/30 bg-muted/10">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/50 mb-1.5">
                  {t.history.sourceText}
                </p>
                <p className="text-xs text-foreground/55 leading-relaxed line-clamp-2">
                  {selected.inputText}
                </p>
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
