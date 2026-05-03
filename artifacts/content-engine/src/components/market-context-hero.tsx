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
  type CalendarOverrideMap,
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
} from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";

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
  toneOverride,
  calendarOverride,
}: HeroProps) {
  const { t, locale } = useI18n();
  const [collapsed, setCollapsed] = useSessionCollapsed();
  const [tonePanelOpen, setTonePanelOpen] = useState<boolean>(false);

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

                    {/* Calendar strip — read-only; editing lives in the project dialog */}
                    {(() => {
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
                          </div>

                          {ctx.upcomingStrip.length > 0 && (
                            <div className="flex gap-1.5 flex-wrap">
                              {ctx.upcomingStrip.slice(0, 8).map((e) => {
                                const name =
                                  locale === "da"
                                    ? e.event.nameDa
                                    : e.event.nameEn;
                                return (
                                  <div
                                    key={e.event.id + e.startDate.toISOString()}
                                    className={`text-[10px] px-2 py-1 rounded border inline-flex items-center gap-1 ${
                                      e.isActive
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
                                  </div>
                                );
                              })}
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
                              <div className="text-[11px] text-muted-foreground italic">
                                {resolved.summary}
                              </div>

                              {/* Avoid pills */}
                              <div>
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400 flex items-center gap-1 mb-1.5">
                                  <ShieldAlert className="w-3 h-3" />
                                  {m.toneAvoid}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {resolved.avoid.map((w, idx) => (
                                    <span
                                      key={`${w}-${idx}`}
                                      className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300"
                                    >
                                      <span>{w}</span>
                                    </span>
                                  ))}
                                </div>
                              </div>

                              {/* Prefer */}
                              <div>
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mb-1.5">
                                  <ShieldCheck className="w-3 h-3" />
                                  {m.tonePrefer}
                                </div>
                                <ul className="space-y-1">
                                  {resolved.prefer.map((a, idx) => (
                                    <li
                                      key={`${a}-${idx}`}
                                      className="text-[11px] text-muted-foreground flex items-start gap-1.5"
                                    >
                                      <span className="mt-1 w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                                      <span className="flex-1">{a}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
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
