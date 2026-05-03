import { Component, type ReactNode, useEffect, useMemo, useState } from "react";

const HERO_COLLAPSE_SESSION_KEY = "ce-market-hero-collapsed";

function useSessionCollapsed(): [boolean, (next: boolean | ((prev: boolean) => boolean)) => void] {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem(HERO_COLLAPSE_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(HERO_COLLAPSE_SESSION_KEY, collapsed ? "1" : "0");
    } catch {
      /* noop */
    }
  }, [collapsed]);
  return [collapsed, setCollapsed];
}
import {
  getCurrentContext,
  nowInCopenhagen,
  applyCalendarOverride,
  DANISH_TONE_RULES,
  INTERNATIONAL_TONE_RULES,
  type Market,
  type MarketCurrentContext,
  type ResolvedEvent,
  type CadenceAdvice,
  type ToneOverrideMap,
  type ToneOverrideMarket,
  type CalendarOverrideMap,
  type CalendarOverrideMarket,
  type CustomCalendarEvent,
} from "@workspace/market-intelligence";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Compass,
  ChevronDown,
  ChevronUp,
  Sparkles,
  AlertCircle,
  Pause,
  TrendingDown,
  TrendingUp,
  Activity,
  ShieldAlert,
  ShieldCheck,
  Pencil,
  X,
  Plus,
  RotateCcw,
  Check,
  Loader2,
} from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";
import { useUpdateProject, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

function parseMarkets(raw: string | null | undefined): Market[] {
  if (!raw) return ["danish"];
  const parts = raw.split(",").map((s) => s.trim().toLowerCase());
  const out: Market[] = [];
  if (parts.includes("dansk") || parts.includes("danish")) out.push("danish");
  if (parts.includes("international")) out.push("international");
  return out.length > 0 ? out : ["danish"];
}

function cadenceTone(c: CadenceAdvice) {
  switch (c) {
    case "pause":
      return { Icon: Pause, color: "text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-950/40 dark:border-rose-900" };
    case "reduce":
      return { Icon: TrendingDown, color: "text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/40 dark:border-amber-900" };
    case "increase":
      return { Icon: TrendingUp, color: "text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-900" };
    default:
      return { Icon: Activity, color: "text-sky-700 bg-sky-50 border-sky-200 dark:text-sky-300 dark:bg-sky-950/40 dark:border-sky-900" };
  }
}

function fmtDateShort(d: Date, locale: string) {
  const lang = locale === "da" ? "da-DK" : "en-GB";
  return new Intl.DateTimeFormat(lang, {
    day: "numeric",
    month: "short",
    timeZone: "Europe/Copenhagen",
  }).format(d);
}

function timingLabel(e: ResolvedEvent, locale: string): string {
  if (e.isActive) return locale === "da" ? "Aktiv nu" : "Active now";
  if (e.daysUntilStart === 0) return locale === "da" ? "I dag" : "Today";
  if (e.daysUntilStart === 1) return locale === "da" ? "I morgen" : "Tomorrow";
  if (e.daysUntilStart > 0)
    return locale === "da"
      ? `Om ${e.daysUntilStart} dage`
      : `In ${e.daysUntilStart} days`;
  return locale === "da" ? "For nylig" : "Recently";
}

class HeroErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: unknown) {
    console.error("[MarketContextHero] render error:", error, info);
  }
  render() {
    if (this.state.error) return null;
    return this.props.children;
  }
}

type HeroProps = {
  marketsRaw: string | null | undefined;
  className?: string;
  projectId?: number;
  toneOverride?: ToneOverrideMap | null;
  calendarOverride?: CalendarOverrideMap | null;
};

export function MarketContextHero(props: HeroProps) {
  return (
    <HeroErrorBoundary>
      <MarketContextHeroInner {...props} />
    </HeroErrorBoundary>
  );
}

function resolveToneForDisplay(
  market: Market,
  locale: string,
  override?: ToneOverrideMap | null,
) {
  const base =
    market === "danish" ? DANISH_TONE_RULES : INTERNATIONAL_TONE_RULES;
  const ov = override?.[market];
  const baseSummary = locale === "da" ? base.toneSummaryDa : base.toneSummaryEn;
  const baseAvoid = [
    ...base.discourageWords.slice(0, 12),
    ...(locale === "da"
      ? base.discoursePhrasesDa.slice(0, 6)
      : base.discoursePhrasesEn.slice(0, 6)),
  ];
  const basePrefer =
    locale === "da" ? base.preferredAnglesDa : base.preferredAnglesEn;
  return {
    summary:
      ov?.summary && ov.summary.trim().length > 0 ? ov.summary : baseSummary,
    avoid: ov?.avoid && ov.avoid.length > 0 ? ov.avoid : baseAvoid,
    prefer: ov?.prefer && ov.prefer.length > 0 ? ov.prefer : basePrefer,
    isCustomSummary: !!(ov?.summary && ov.summary.trim().length > 0),
    isCustomAvoid: !!(ov?.avoid && ov.avoid.length > 0),
    isCustomPrefer: !!(ov?.prefer && ov.prefer.length > 0),
    hasAnyCustom: !!(
      (ov?.summary && ov.summary.trim().length > 0) ||
      (ov?.avoid && ov.avoid.length > 0) ||
      (ov?.prefer && ov.prefer.length > 0)
    ),
  };
}

function MarketContextHeroInner({
  marketsRaw,
  className,
  projectId,
  toneOverride,
  calendarOverride,
}: HeroProps) {
  const { t, locale } = useI18n();
  const [collapsed, setCollapsed] = useSessionCollapsed();
  const [tonePanelOpen, setTonePanelOpen] = useState<boolean>(false);
  const [editingMarket, setEditingMarket] = useState<Market | null>(null);
  const [draft, setDraft] = useState<{
    summary: string;
    avoid: string[];
    prefer: string[];
  }>({ summary: "", avoid: [], prefer: [] });
  const [newAvoid, setNewAvoid] = useState("");
  const [newPrefer, setNewPrefer] = useState("");

  const [calendarEditingMarket, setCalendarEditingMarket] =
    useState<Market | null>(null);
  const [calendarDraft, setCalendarDraft] = useState<{
    seasonLabel: string;
    cadenceNote: string;
    hideEvents: string[];
    customEvents: CustomCalendarEvent[];
  }>({ seasonLabel: "", cadenceNote: "", hideEvents: [], customEvents: [] });
  const [newCustomName, setNewCustomName] = useState("");
  const [newCustomDate, setNewCustomDate] = useState("");
  const [newCustomNote, setNewCustomNote] = useState("");

  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateMutation = useUpdateProject();

  const markets = useMemo(() => parseMarkets(marketsRaw), [marketsRaw]);
  const today = useMemo(() => nowInCopenhagen(), []);

  const contexts: { market: Market; ctx: MarketCurrentContext }[] = useMemo(
    () =>
      markets.map((m) => ({
        market: m,
        ctx: applyCalendarOverride(
          getCurrentContext(m, today),
          calendarOverride ?? null,
          m,
        ),
      })),
    [markets, today, calendarOverride],
  );

  const m = (t as any).marketHero;

  function startEdit(market: Market) {
    const resolved = resolveToneForDisplay(market, locale, toneOverride);
    setDraft({
      summary: resolved.summary,
      avoid: [...resolved.avoid],
      prefer: [...resolved.prefer],
    });
    setNewAvoid("");
    setNewPrefer("");
    setEditingMarket(market);
  }

  function cancelEdit() {
    setEditingMarket(null);
    setNewAvoid("");
    setNewPrefer("");
  }

  async function persistOverride(
    market: Market,
    nextMarketOverride: ToneOverrideMarket | null,
  ) {
    if (!projectId) return;
    // Read latest project from cache to avoid lost-update races between markets.
    const cachedProjects = queryClient.getQueryData<any[]>(
      getListProjectsQueryKey(),
    );
    const fresh = cachedProjects?.find((p) => p.id === projectId);
    const current =
      (fresh?.toneOverride ?? toneOverride ?? {}) as ToneOverrideMap;
    const next: ToneOverrideMap = { ...current };
    if (nextMarketOverride === null) {
      delete next[market];
    } else {
      next[market] = nextMarketOverride;
    }
    const cleaned = Object.keys(next).length === 0 ? null : next;
    try {
      await updateMutation.mutateAsync({
        id: projectId,
        data: { toneOverride: cleaned } as any,
      });
      await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      setEditingMarket(null);
    } catch (err) {
      console.error("[MarketContextHero] save tone failed:", err);
      toast({ title: m.toneSaveError, variant: "destructive" });
    }
  }

  async function saveEdit(market: Market) {
    const resolvedDefault = resolveToneForDisplay(market, locale, null);
    const summary = draft.summary.trim();
    const avoid = draft.avoid.map((s) => s.trim()).filter(Boolean);
    const prefer = draft.prefer.map((s) => s.trim()).filter(Boolean);
    const next: ToneOverrideMarket = {};
    if (summary.length > 0 && summary !== resolvedDefault.summary) {
      next.summary = summary;
    }
    const sameAvoid =
      avoid.length === resolvedDefault.avoid.length &&
      avoid.every((v, i) => v === resolvedDefault.avoid[i]);
    if (avoid.length > 0 && !sameAvoid) next.avoid = avoid;
    const samePrefer =
      prefer.length === resolvedDefault.prefer.length &&
      prefer.every((v, i) => v === resolvedDefault.prefer[i]);
    if (prefer.length > 0 && !samePrefer) next.prefer = prefer;
    await persistOverride(
      market,
      Object.keys(next).length === 0 ? null : next,
    );
  }

  async function resetMarket(market: Market) {
    await persistOverride(market, null);
  }

  function startCalendarEdit(market: Market) {
    const ov = calendarOverride?.[market];
    setCalendarDraft({
      seasonLabel: ov?.seasonLabel ?? "",
      cadenceNote: ov?.cadenceNote ?? "",
      hideEvents: Array.isArray(ov?.hideEvents) ? [...ov!.hideEvents!] : [],
      customEvents: Array.isArray(ov?.customEvents)
        ? ov!.customEvents!.map((e) => ({ ...e }))
        : [],
    });
    setNewCustomName("");
    setNewCustomDate("");
    setNewCustomNote("");
    setCalendarEditingMarket(market);
  }

  function cancelCalendarEdit() {
    setCalendarEditingMarket(null);
    setNewCustomName("");
    setNewCustomDate("");
    setNewCustomNote("");
  }

  async function persistCalendarOverride(
    market: Market,
    nextMarketOverride: CalendarOverrideMarket | null,
  ) {
    if (!projectId) return;
    const cachedProjects = queryClient.getQueryData<any[]>(
      getListProjectsQueryKey(),
    );
    const fresh = cachedProjects?.find((p) => p.id === projectId);
    const current =
      (fresh?.calendarOverride ?? calendarOverride ?? {}) as CalendarOverrideMap;
    const next: CalendarOverrideMap = { ...current };
    if (nextMarketOverride === null) {
      delete next[market];
    } else {
      next[market] = nextMarketOverride;
    }
    const cleaned = Object.keys(next).length === 0 ? null : next;
    try {
      await updateMutation.mutateAsync({
        id: projectId,
        data: { calendarOverride: cleaned } as any,
      });
      await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      setCalendarEditingMarket(null);
    } catch (err) {
      console.error("[MarketContextHero] save calendar failed:", err);
      toast({ title: m.calendarSaveError, variant: "destructive" });
    }
  }

  async function saveCalendarEdit(market: Market) {
    const next: CalendarOverrideMarket = {};
    const seasonLabel = calendarDraft.seasonLabel.trim();
    const cadenceNote = calendarDraft.cadenceNote.trim();
    if (seasonLabel.length > 0) next.seasonLabel = seasonLabel;
    if (cadenceNote.length > 0) next.cadenceNote = cadenceNote;
    const hide = calendarDraft.hideEvents
      .map((s) => s.trim())
      .filter(Boolean);
    if (hide.length > 0) next.hideEvents = hide;
    const customEvents = calendarDraft.customEvents
      .map((e) => ({
        name: (e.name ?? "").trim(),
        date: e.date && e.date.trim().length > 0 ? e.date.trim() : undefined,
        note: e.note && e.note.trim().length > 0 ? e.note.trim() : undefined,
        cadence: e.cadence,
      }))
      .filter((e) => e.name.length > 0 && !!e.date);
    if (customEvents.length > 0) next.customEvents = customEvents;
    await persistCalendarOverride(
      market,
      Object.keys(next).length === 0 ? null : next,
    );
  }

  async function resetCalendarMarket(market: Market) {
    await persistCalendarOverride(market, null);
  }

  function toggleHideEvent(name: string) {
    setCalendarDraft((d) => {
      const lower = name.toLowerCase();
      const exists = d.hideEvents.some((h) => h.toLowerCase() === lower);
      return {
        ...d,
        hideEvents: exists
          ? d.hideEvents.filter((h) => h.toLowerCase() !== lower)
          : [...d.hideEvents, name],
      };
    });
  }

  function isHidden(name: string): boolean {
    const lower = name.toLowerCase();
    return calendarDraft.hideEvents.some((h) => h.toLowerCase() === lower);
  }

  return (
    <div
      className={
        "rounded-xl border border-border/50 bg-card shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden " +
        (className ?? "")
      }
      data-testid="market-context-hero"
    >
      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/40 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-brand/15 text-brand flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-foreground">
                {m.title}
              </span>
              {contexts.map(({ market, ctx }) => (
                <span
                  key={market}
                  className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-brand/10 text-brand"
                >
                  {market === "danish" ? m.labelDansk : m.labelIntl} ·{" "}
                  {locale === "da" ? `uge ${ctx.weekNumber}` : `wk ${ctx.weekNumber}`}
                </span>
              ))}
            </div>
            <div className="text-[11px] text-muted-foreground truncate">
              {locale === "da"
                ? contexts[0]?.ctx.seasonLabelDa
                : contexts[0]?.ctx.seasonLabelEn}
            </div>
          </div>
        </div>
        <div className="text-muted-foreground shrink-0">
          {collapsed ? (
            <ChevronDown className="w-4 h-4" />
          ) : (
            <ChevronUp className="w-4 h-4" />
          )}
        </div>
      </button>

      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-4">
              {contexts.map(({ market, ctx }) => {
                const { Icon, color } = cadenceTone(ctx.cadenceAdvice);
                const resolved = resolveToneForDisplay(market, locale, toneOverride);
                const isEditing = editingMarket === market;
                const isSaving =
                  updateMutation.isPending && editingMarket === market;
                const cadenceText =
                  locale === "da" ? ctx.cadenceReasonDa : ctx.cadenceReasonEn;
                const cadenceWord = (m.cadenceWords as Record<string, string>)[
                  ctx.cadenceAdvice
                ] ?? ctx.cadenceAdvice;
                const activeAndUpcoming = [
                  ...ctx.activeEvents,
                  ...ctx.upcomingEvents.slice(0, 3 - ctx.activeEvents.length),
                ].slice(0, 3);

                return (
                  <div key={market} className="space-y-3">
                    {contexts.length > 1 && (
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {market === "danish" ? m.labelDansk : m.labelIntl}
                      </div>
                    )}

                    {/* Active + upcoming events */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {m.activeAndUpcomingTitle}
                      </div>
                      {activeAndUpcoming.length === 0 ? (
                        <div className="text-xs text-muted-foreground italic">
                          {m.noActiveEvents}
                        </div>
                      ) : (
                        <ul className="space-y-1.5">
                          {activeAndUpcoming.map((e) => (
                            <li
                              key={e.event.id + e.startDate.toISOString()}
                              className="flex items-start gap-2 text-xs"
                            >
                              <span
                                className={`mt-0.5 shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                                  e.isActive
                                    ? "bg-brand/15 text-brand"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {timingLabel(e, locale)}
                              </span>
                              <div className="min-w-0">
                                <span className="font-medium text-foreground">
                                  {locale === "da"
                                    ? e.event.nameDa
                                    : e.event.nameEn}
                                </span>
                                <span className="text-muted-foreground">
                                  {" — "}
                                  {locale === "da"
                                    ? e.event.relevance.noteDa
                                    : e.event.relevance.noteEn}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Cadence */}
                    <div
                      className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${color}`}
                    >
                      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                      <div className="text-xs leading-snug">
                        <span className="font-semibold uppercase tracking-wider mr-1.5">
                          {m.cadenceLabel}: {cadenceWord}
                        </span>
                        <span className="opacity-90">{cadenceText}</span>
                      </div>
                    </div>

                    {/* Calendar strip */}
                    {(() => {
                      const isCalEditing = calendarEditingMarket === market;
                      const isCalSaving =
                        updateMutation.isPending &&
                        calendarEditingMarket === market;
                      const hasCalCustom = !!calendarOverride?.[market];
                      return (
                        <div
                          className="space-y-1.5"
                          data-testid={`calendar-panel-${market}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                              <Calendar className="w-3 h-3" />
                              {m.next6Weeks}
                              {hasCalCustom && (
                                <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-brand/15 text-brand">
                                  {m.calendarCustomized}
                                </span>
                              )}
                            </div>
                            {projectId && !isCalEditing && (
                              <button
                                type="button"
                                onClick={() => startCalendarEdit(market)}
                                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                                aria-label={m.calendarEdit}
                                data-testid={`calendar-edit-${market}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {isCalEditing && (
                            <div className="space-y-2.5 rounded-lg border border-border/60 bg-muted/30 p-2.5">
                              <div>
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                  {m.calendarSeasonLabel}
                                </div>
                                <input
                                  value={calendarDraft.seasonLabel}
                                  onChange={(e) =>
                                    setCalendarDraft((d) => ({
                                      ...d,
                                      seasonLabel: e.target.value,
                                    }))
                                  }
                                  placeholder={
                                    locale === "da"
                                      ? ctx.seasonLabelDa
                                      : ctx.seasonLabelEn
                                  }
                                  className="w-full text-[11px] px-2 py-1.5 rounded border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                                  data-testid="calendar-season-input"
                                />
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                  {m.calendarCadenceLabel}
                                </div>
                                <textarea
                                  value={calendarDraft.cadenceNote}
                                  onChange={(e) =>
                                    setCalendarDraft((d) => ({
                                      ...d,
                                      cadenceNote: e.target.value,
                                    }))
                                  }
                                  rows={2}
                                  placeholder={
                                    locale === "da"
                                      ? ctx.cadenceReasonDa
                                      : ctx.cadenceReasonEn
                                  }
                                  className="w-full text-[11px] px-2 py-1.5 rounded border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                                  data-testid="calendar-cadence-input"
                                />
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                  {m.calendarCustomEvents}
                                </div>
                                {calendarDraft.customEvents.length > 0 && (
                                  <ul className="space-y-1 mb-1.5">
                                    {calendarDraft.customEvents.map((ev, idx) => (
                                      <li
                                        key={`${ev.name}-${idx}`}
                                        className="flex items-start gap-1.5 text-[11px] bg-background border border-border rounded px-2 py-1"
                                        data-testid={`calendar-custom-row-${idx}`}
                                      >
                                        <span className="font-semibold text-foreground">
                                          {ev.date ?? ""}
                                        </span>
                                        <span className="text-foreground">
                                          {ev.name}
                                        </span>
                                        {ev.note && (
                                          <span className="text-muted-foreground">
                                            — {ev.note}
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setCalendarDraft((d) => ({
                                              ...d,
                                              customEvents: d.customEvents.filter(
                                                (_, i) => i !== idx,
                                              ),
                                            }))
                                          }
                                          aria-label={m.toneRemove}
                                          className="ml-auto text-muted-foreground hover:text-foreground"
                                        >
                                          <X className="w-2.5 h-2.5" />
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    const name = newCustomName.trim();
                                    const date = newCustomDate.trim();
                                    if (!name || !date) return;
                                    setCalendarDraft((d) => ({
                                      ...d,
                                      customEvents: [
                                        ...d.customEvents,
                                        {
                                          name,
                                          date,
                                          note: newCustomNote.trim() || undefined,
                                          cadence: "normal",
                                        },
                                      ],
                                    }));
                                    setNewCustomName("");
                                    setNewCustomDate("");
                                    setNewCustomNote("");
                                  }}
                                  className="grid grid-cols-[1fr_auto] gap-1"
                                >
                                  <input
                                    value={newCustomName}
                                    onChange={(e) => setNewCustomName(e.target.value)}
                                    placeholder={m.calendarCustomNamePh}
                                    className="text-[11px] px-2 py-1 rounded border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                                    data-testid="calendar-custom-name"
                                  />
                                  <button
                                    type="submit"
                                    className="row-span-3 px-2 rounded border border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                                    aria-label={m.calendarAddCustom}
                                    data-testid="calendar-add-custom"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                  <input
                                    type="date"
                                    value={newCustomDate}
                                    onChange={(e) => setNewCustomDate(e.target.value)}
                                    className="text-[11px] px-2 py-1 rounded border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                                    data-testid="calendar-custom-date"
                                  />
                                  <input
                                    value={newCustomNote}
                                    onChange={(e) => setNewCustomNote(e.target.value)}
                                    placeholder={m.calendarCustomNotePh}
                                    className="text-[11px] px-2 py-1 rounded border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                                    data-testid="calendar-custom-note"
                                  />
                                </form>
                              </div>
                            </div>
                          )}

                          {ctx.upcomingStrip.length > 0 && (
                            <div className="flex gap-1.5 flex-wrap">
                              {ctx.upcomingStrip.slice(0, 8).map((e) => {
                                const name =
                                  locale === "da"
                                    ? e.event.nameDa
                                    : e.event.nameEn;
                                const hidden = isCalEditing && isHidden(name);
                                return (
                                  <div
                                    key={e.event.id + e.startDate.toISOString()}
                                    className={`text-[10px] px-2 py-1 rounded border inline-flex items-center gap-1 ${
                                      hidden
                                        ? "bg-muted/40 border-dashed border-border text-muted-foreground line-through opacity-60"
                                        : e.isActive
                                        ? "bg-brand/10 border-brand/30 text-brand"
                                        : e.event.relevance.cadenceAdvice === "increase"
                                        ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-300"
                                        : e.event.relevance.cadenceAdvice === "reduce" || e.event.relevance.cadenceAdvice === "pause"
                                        ? "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-300"
                                        : "bg-muted border-border text-muted-foreground"
                                    }`}
                                    title={
                                      locale === "da"
                                        ? e.event.relevance.noteDa
                                        : e.event.relevance.noteEn
                                    }
                                  >
                                    <span className="font-semibold">
                                      {fmtDateShort(e.startDate, locale)}
                                    </span>
                                    <span className="ml-1">{name}</span>
                                    {isCalEditing && !e.event.id.startsWith("custom:") && (
                                      <button
                                        type="button"
                                        onClick={() => toggleHideEvent(name)}
                                        className="ml-1 hover:text-foreground"
                                        aria-label={hidden ? m.calendarShow : m.calendarHide}
                                        data-testid={`calendar-hide-toggle-${name}`}
                                      >
                                        {hidden ? (
                                          <Plus className="w-2.5 h-2.5" />
                                        ) : (
                                          <X className="w-2.5 h-2.5" />
                                        )}
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {isCalEditing && (
                            <div className="flex items-center justify-between pt-1 gap-2 flex-wrap">
                              {hasCalCustom ? (
                                <button
                                  type="button"
                                  onClick={() => resetCalendarMarket(market)}
                                  disabled={isCalSaving}
                                  className="text-[11px] inline-flex items-center gap-1 text-muted-foreground hover:text-foreground disabled:opacity-50"
                                  data-testid={`calendar-reset-${market}`}
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  {m.toneReset}
                                </button>
                              ) : (
                                <span />
                              )}
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={cancelCalendarEdit}
                                  disabled={isCalSaving}
                                  className="text-[11px] px-2 py-1 rounded border border-border text-muted-foreground hover:bg-muted disabled:opacity-50"
                                >
                                  {m.toneCancel}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveCalendarEdit(market)}
                                  disabled={isCalSaving}
                                  className="text-[11px] px-2 py-1 rounded bg-brand text-brand-foreground inline-flex items-center gap-1 hover:opacity-90 disabled:opacity-50"
                                  data-testid={`calendar-save-${market}`}
                                >
                                  {isCalSaving ? (
                                    <>
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                      {m.toneSaving}
                                    </>
                                  ) : (
                                    <>
                                      <Check className="w-3 h-3" />
                                      {m.toneSave}
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Tone panel */}
                    <div
                      className="rounded-lg border border-border/60 bg-muted/30"
                      data-testid={`tone-panel-${market}`}
                    >
                      <div className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-foreground">
                        <button
                          type="button"
                          onClick={() => setTonePanelOpen((o) => !o)}
                          className="flex-1 flex items-center gap-1.5 text-left hover:opacity-80"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-brand" />
                          <span>{m.tonePanelTitle}</span>
                          {resolved.hasAnyCustom && (
                            <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-brand/15 text-brand ml-1">
                              {m.toneCustomized}
                            </span>
                          )}
                        </button>
                        <div className="flex items-center gap-1">
                          {tonePanelOpen && projectId && !isEditing && (
                            <button
                              type="button"
                              onClick={() => startEdit(market)}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                              aria-label={m.toneEdit}
                              data-testid={`tone-edit-${market}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setTonePanelOpen((o) => !o)}
                            className="p-1 rounded hover:bg-muted text-muted-foreground"
                            aria-label="toggle"
                          >
                            {tonePanelOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <AnimatePresence initial={false}>
                        {tonePanelOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.18 }}
                            className="overflow-hidden"
                          >
                            <div className="px-3 pb-3 pt-1 space-y-3">
                              {/* Summary */}
                              {isEditing ? (
                                <div>
                                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                    {m.toneSummaryLabel}
                                  </div>
                                  <textarea
                                    value={draft.summary}
                                    onChange={(e) =>
                                      setDraft((d) => ({
                                        ...d,
                                        summary: e.target.value,
                                      }))
                                    }
                                    rows={3}
                                    className="w-full text-[11px] px-2 py-1.5 rounded border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                                    data-testid={`tone-summary-input-${market}`}
                                  />
                                </div>
                              ) : (
                                <div className="text-[11px] text-muted-foreground italic">
                                  {resolved.summary}
                                </div>
                              )}

                              {/* Avoid pills */}
                              <div>
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400 flex items-center gap-1 mb-1.5">
                                  <ShieldAlert className="w-3 h-3" />
                                  {m.toneAvoid}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {(isEditing ? draft.avoid : resolved.avoid).map(
                                    (w, idx) => (
                                      <span
                                        key={`${w}-${idx}`}
                                        className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300"
                                      >
                                        <span>{w}</span>
                                        {isEditing && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setDraft((d) => ({
                                                ...d,
                                                avoid: d.avoid.filter(
                                                  (_, i) => i !== idx,
                                                ),
                                              }))
                                            }
                                            aria-label={m.toneRemove}
                                            className="hover:text-rose-900 dark:hover:text-rose-100"
                                          >
                                            <X className="w-2.5 h-2.5" />
                                          </button>
                                        )}
                                      </span>
                                    ),
                                  )}
                                </div>
                                {isEditing && (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      const v = newAvoid.trim();
                                      if (!v) return;
                                      setDraft((d) => ({
                                        ...d,
                                        avoid: [...d.avoid, v],
                                      }));
                                      setNewAvoid("");
                                    }}
                                    className="mt-1.5 flex gap-1"
                                  >
                                    <input
                                      value={newAvoid}
                                      onChange={(e) => setNewAvoid(e.target.value)}
                                      placeholder={m.toneAddPhrase}
                                      className="flex-1 text-[11px] px-2 py-1 rounded border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                                      data-testid={`tone-avoid-input-${market}`}
                                    />
                                    <button
                                      type="submit"
                                      className="px-2 rounded border border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                                      aria-label={m.toneAddPhrase}
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </form>
                                )}
                              </div>

                              {/* Prefer */}
                              <div>
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mb-1.5">
                                  <ShieldCheck className="w-3 h-3" />
                                  {m.tonePrefer}
                                </div>
                                <ul className="space-y-1">
                                  {(isEditing ? draft.prefer : resolved.prefer).map(
                                    (a, idx) => (
                                      <li
                                        key={`${a}-${idx}`}
                                        className="text-[11px] text-muted-foreground flex items-start gap-1.5"
                                      >
                                        <span className="mt-1 w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                                        <span className="flex-1">{a}</span>
                                        {isEditing && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setDraft((d) => ({
                                                ...d,
                                                prefer: d.prefer.filter(
                                                  (_, i) => i !== idx,
                                                ),
                                              }))
                                            }
                                            aria-label={m.toneRemove}
                                            className="text-muted-foreground hover:text-foreground"
                                          >
                                            <X className="w-2.5 h-2.5" />
                                          </button>
                                        )}
                                      </li>
                                    ),
                                  )}
                                </ul>
                                {isEditing && (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      const v = newPrefer.trim();
                                      if (!v) return;
                                      setDraft((d) => ({
                                        ...d,
                                        prefer: [...d.prefer, v],
                                      }));
                                      setNewPrefer("");
                                    }}
                                    className="mt-1.5 flex gap-1"
                                  >
                                    <input
                                      value={newPrefer}
                                      onChange={(e) =>
                                        setNewPrefer(e.target.value)
                                      }
                                      placeholder={m.toneAddAngle}
                                      className="flex-1 text-[11px] px-2 py-1 rounded border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                                      data-testid={`tone-prefer-input-${market}`}
                                    />
                                    <button
                                      type="submit"
                                      className="px-2 rounded border border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                                      aria-label={m.toneAddAngle}
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </form>
                                )}
                              </div>

                              {/* Edit mode action bar */}
                              {isEditing && (
                                <div className="flex items-center justify-between pt-1 gap-2 flex-wrap">
                                  {resolved.hasAnyCustom ? (
                                    <button
                                      type="button"
                                      onClick={() => resetMarket(market)}
                                      disabled={isSaving}
                                      className="text-[11px] inline-flex items-center gap-1 text-muted-foreground hover:text-foreground disabled:opacity-50"
                                      data-testid={`tone-reset-${market}`}
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      {m.toneReset}
                                    </button>
                                  ) : (
                                    <span />
                                  )}
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={cancelEdit}
                                      disabled={isSaving}
                                      className="text-[11px] px-2 py-1 rounded border border-border text-muted-foreground hover:bg-muted disabled:opacity-50"
                                    >
                                      {m.toneCancel}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => saveEdit(market)}
                                      disabled={isSaving}
                                      className="text-[11px] px-2 py-1 rounded bg-brand text-brand-foreground inline-flex items-center gap-1 hover:opacity-90 disabled:opacity-50"
                                      data-testid={`tone-save-${market}`}
                                    >
                                      {isSaving ? (
                                        <>
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                          {m.toneSaving}
                                        </>
                                      ) : (
                                        <>
                                          <Check className="w-3 h-3" />
                                          {m.toneSave}
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                );
              })}

              <div className="text-[10px] text-muted-foreground italic flex items-center gap-1.5 pt-1">
                <AlertCircle className="w-3 h-3" />
                {m.contextActiveNote}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type CompactProps = {
  market: "dansk" | "international";
};

export function MarketContextCompact(props: CompactProps) {
  return (
    <HeroErrorBoundary>
      <MarketContextCompactInner {...props} />
    </HeroErrorBoundary>
  );
}

function MarketContextCompactInner({ market }: CompactProps) {
  const { t, locale } = useI18n();
  const today = useMemo(() => nowInCopenhagen(), []);
  const m = (t as any).marketHero;

  const internalMarket: Market = market === "dansk" ? "danish" : "international";
  const ctx = useMemo(
    () => getCurrentContext(internalMarket, today),
    [internalMarket, today],
  );
  const tone =
    internalMarket === "danish"
      ? DANISH_TONE_RULES
      : INTERNATIONAL_TONE_RULES;
  const { Icon, color } = cadenceTone(ctx.cadenceAdvice);
  const cadenceWord = (m.cadenceWords as Record<string, string>)[
    ctx.cadenceAdvice
  ] ?? ctx.cadenceAdvice;
  const seasonLabel =
    locale === "da" ? ctx.seasonLabelDa : ctx.seasonLabelEn;
  const activeOrUpcoming = [
    ...ctx.activeEvents,
    ...ctx.upcomingEvents,
  ].slice(0, 1)[0];

  return (
    <div className="rounded-lg border border-border/60 bg-muted/30 px-3.5 py-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {seasonLabel}
        </span>
        <span className="text-[10px] text-muted-foreground">
          {locale === "da" ? `Uge ${ctx.weekNumber}` : `Week ${ctx.weekNumber}`}
        </span>
      </div>
      {activeOrUpcoming && (
        <div className="text-[11px] text-muted-foreground leading-snug">
          <span
            className={`inline-block mr-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
              activeOrUpcoming.isActive
                ? "bg-brand/15 text-brand"
                : "bg-background text-muted-foreground border border-border/60"
            }`}
          >
            {timingLabel(activeOrUpcoming, locale)}
          </span>
          <span className="font-medium text-foreground">
            {locale === "da"
              ? activeOrUpcoming.event.nameDa
              : activeOrUpcoming.event.nameEn}
          </span>
          <span> — </span>
          <span>
            {locale === "da"
              ? activeOrUpcoming.event.relevance.noteDa
              : activeOrUpcoming.event.relevance.noteEn}
          </span>
        </div>
      )}
      <div
        className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] ${color}`}
      >
        <Icon className="w-3 h-3" />
        <span className="font-semibold uppercase tracking-wider">
          {cadenceWord}
        </span>
        <span className="opacity-80 truncate">
          {locale === "da" ? ctx.cadenceReasonDa : ctx.cadenceReasonEn}
        </span>
      </div>
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
          {m.toneAvoid}
        </div>
        <div className="flex flex-wrap gap-1">
          {[
            ...tone.discourageWords.slice(0, 5),
            ...(locale === "da"
              ? tone.discoursePhrasesDa.slice(0, 2)
              : tone.discoursePhrasesEn.slice(0, 2)),
          ].map((w) => (
            <span
              key={w}
              className="text-[10px] px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300"
            >
              {w}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MarketContextActiveBadge({
  marketsRaw,
}: {
  marketsRaw: string | null | undefined;
}) {
  const { t } = useI18n();
  const markets = useMemo(() => parseMarkets(marketsRaw), [marketsRaw]);
  if (markets.length === 0) return null;
  const m = (t as any).marketHero;
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-brand/15 text-brand"
      title={m.contextActiveTitle}
    >
      <Sparkles className="w-2.5 h-2.5" />
      {m.badgeLabel}
    </span>
  );
}
