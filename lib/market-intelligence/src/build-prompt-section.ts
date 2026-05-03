import { getCurrentContext } from "./get-current-context";
import {
  applyCalendarOverride,
  type CalendarOverrideMap,
} from "./apply-calendar-override";
import {
  DANISH_TONE_RULES,
  INTERNATIONAL_TONE_RULES,
} from "./tone-rules";
import type { Market, MarketCurrentContext, ToneRules } from "./types";

export type ToneOverrideMarket = {
  summary?: string;
  avoid?: string[];
  prefer?: string[];
};

export type ToneOverrideMap = {
  danish?: ToneOverrideMarket;
  international?: ToneOverrideMarket;
};

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function safeStringArray(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const cleaned = v
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .map((x) => x.trim());
  return cleaned.length > 0 ? cleaned : null;
}

function resolveTone(
  market: Market,
  lang: "danish" | "english",
  override?: ToneOverrideMap | null,
): { summary: string; discouraged: string[]; preferred: string[] } {
  const base: ToneRules =
    market === "danish" ? DANISH_TONE_RULES : INTERNATIONAL_TONE_RULES;
  const ovRaw =
    override && typeof override === "object" ? (override as any)[market] : null;
  const ov = ovRaw && typeof ovRaw === "object" ? ovRaw : null;

  const baseSummary = lang === "danish" ? base.toneSummaryDa : base.toneSummaryEn;
  const baseDiscouraged = [
    ...base.discourageWords,
    ...(lang === "danish" ? base.discoursePhrasesDa : base.discoursePhrasesEn),
  ].slice(0, 14);
  const basePreferred =
    lang === "danish" ? base.preferredAnglesDa : base.preferredAnglesEn;

  const ovAvoid = safeStringArray(ov?.avoid);
  const ovPrefer = safeStringArray(ov?.prefer);

  return {
    summary: isNonEmptyString(ov?.summary) ? (ov.summary as string).trim() : baseSummary,
    discouraged: ovAvoid ? ovAvoid.slice(0, 30) : baseDiscouraged,
    preferred: ovPrefer ? ovPrefer.slice(0, 12) : basePreferred,
  };
}

function formatEventLine(
  e: { event: { nameDa: string; nameEn: string; relevance: { noteDa: string; noteEn: string } }; daysUntilStart: number; isActive: boolean },
  lang: "danish" | "english",
): string {
  const name = lang === "danish" ? e.event.nameDa : e.event.nameEn;
  const note = lang === "danish" ? e.event.relevance.noteDa : e.event.relevance.noteEn;
  let timing: string;
  if (e.isActive) {
    timing = lang === "danish" ? "AKTIV NU" : "ACTIVE NOW";
  } else if (e.daysUntilStart === 0) {
    timing = lang === "danish" ? "i dag" : "today";
  } else if (e.daysUntilStart === 1) {
    timing = lang === "danish" ? "i morgen" : "tomorrow";
  } else if (e.daysUntilStart > 0) {
    timing =
      lang === "danish"
        ? `om ${e.daysUntilStart} dage`
        : `in ${e.daysUntilStart} days`;
  } else {
    timing = lang === "danish" ? "for nylig" : "recently";
  }
  return `- ${name} (${timing}): ${note}`;
}

export function buildMarketIntelligencePromptSection(
  markets: Array<"danish" | "international">,
  lang: "danish" | "english",
  today: Date,
  toneOverride?: ToneOverrideMap | null,
  calendarOverride?: CalendarOverrideMap | null,
): string {
  if (markets.length === 0) return "";

  const sections: string[] = [];

  for (const market of markets) {
    const ctx = applyCalendarOverride(
      getCurrentContext(market as Market, today),
      calendarOverride,
      market as Market,
    );
    const resolved = resolveTone(market as Market, lang, toneOverride);

    const labelDa = market === "danish" ? "Dansk" : "International";
    const labelEn = market === "danish" ? "Danish" : "International";

    const headerDa = `\n— Markedskontekst (${labelDa}) — ${ctx.seasonLabelDa} · uge ${ctx.weekNumber}`;
    const headerEn = `\n— Market context (${labelEn}) — ${ctx.seasonLabelEn} · week ${ctx.weekNumber}`;
    sections.push(lang === "danish" ? headerDa : headerEn);

    const activeAndUpcoming = [
      ...ctx.activeEvents,
      ...ctx.upcomingEvents.slice(0, 3),
    ].slice(0, 5);

    if (activeAndUpcoming.length > 0) {
      sections.push(
        lang === "danish"
          ? "Aktive og kommende vinduer:"
          : "Active and upcoming windows:",
      );
      for (const e of activeAndUpcoming) {
        sections.push(formatEventLine(e, lang));
      }
    }

    const cadenceLabel =
      lang === "danish"
        ? `Kadence-anbefaling: ${ctx.cadenceAdvice.toUpperCase()} — ${ctx.cadenceReasonDa}`
        : `Cadence advice: ${ctx.cadenceAdvice.toUpperCase()} — ${ctx.cadenceReasonEn}`;
    sections.push(cadenceLabel);

    sections.push(
      lang === "danish"
        ? `Tone-rammer (${labelDa}): ${resolved.summary}`
        : `Tone guardrails (${labelEn}): ${resolved.summary}`,
    );

    sections.push(
      lang === "danish"
        ? `Undgå særligt: ${resolved.discouraged.join(", ")}.`
        : `Avoid in particular: ${resolved.discouraged.join(", ")}.`,
    );

    sections.push(
      lang === "danish"
        ? `Foretræk: ${resolved.preferred.slice(0, 8).join("; ")}.`
        : `Prefer: ${resolved.preferred.slice(0, 8).join("; ")}.`,
    );

    const activeAngles = ctx.activeEvents
      .flatMap((e) => e.event.relevance.angleHints)
      .slice(0, 5);
    if (activeAngles.length > 0) {
      sections.push(
        lang === "danish"
          ? `Mulige vinkler lige nu: ${activeAngles.join("; ")}.`
          : `Possible angles right now: ${activeAngles.join("; ")}.`,
      );
    }

    const activeAvoid = ctx.activeEvents
      .flatMap((e) => e.event.relevance.avoid)
      .slice(0, 5);
    if (activeAvoid.length > 0) {
      sections.push(
        lang === "danish"
          ? `Undgå netop nu: ${activeAvoid.join("; ")}.`
          : `Avoid right now: ${activeAvoid.join("; ")}.`,
      );
    }
  }

  return sections.join("\n");
}

export function buildSuggestTopicSeeds(
  markets: Array<"danish" | "international">,
  lang: "danish" | "english",
  today: Date,
  calendarOverride?: CalendarOverrideMap | null,
): string[] {
  const seeds: string[] = [];
  for (const market of markets) {
    const ctx = applyCalendarOverride(
      getCurrentContext(market as Market, today),
      calendarOverride,
      market as Market,
    );
    for (const e of [...ctx.activeEvents, ...ctx.upcomingEvents.slice(0, 2)]) {
      const name = lang === "danish" ? e.event.nameDa : e.event.nameEn;
      const angles = e.event.relevance.angleHints.slice(0, 2).join(" / ");
      seeds.push(
        lang === "danish"
          ? `Vinkel relateret til "${name}": ${angles}`
          : `Angle related to "${name}": ${angles}`,
      );
    }
  }
  return seeds;
}

export type { MarketCurrentContext };
