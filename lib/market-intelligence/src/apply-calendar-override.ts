import { copenhagenDateOnly, daysBetween } from "./date-rules";
import type {
  CadenceAdvice,
  CalendarEvent,
  Market,
  MarketCurrentContext,
  ResolvedEvent,
} from "./types";

export type CustomCalendarEvent = {
  name: string;
  date?: string;
  daysUntil?: number;
  note?: string;
  cadence?: CadenceAdvice;
};

export type CalendarOverrideMarket = {
  seasonLabel?: string;
  cadenceNote?: string;
  hideEvents?: string[];
  customEvents?: CustomCalendarEvent[];
};

export type CalendarOverrideMap = {
  danish?: CalendarOverrideMarket;
  international?: CalendarOverrideMarket;
};

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function safeStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .map((x) => x.trim());
}

function safeCadence(v: unknown): CadenceAdvice | undefined {
  return v === "normal" || v === "increase" || v === "reduce" || v === "pause"
    ? v
    : undefined;
}

function makeSyntheticEvent(
  custom: CustomCalendarEvent,
  today: Date,
): ResolvedEvent | null {
  const name = isNonEmptyString(custom.name) ? custom.name.trim() : null;
  if (!name) return null;
  const note = isNonEmptyString(custom.note) ? custom.note.trim() : "";
  const cadence: CadenceAdvice = safeCadence(custom.cadence) ?? "normal";

  let startDate: Date;
  let daysUntilStart: number;
  if (isNonEmptyString(custom.date)) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(custom.date.trim());
    let parsed: Date;
    if (m) {
      parsed = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    } else {
      parsed = new Date(custom.date);
    }
    if (Number.isNaN(parsed.getTime())) return null;
    startDate = copenhagenDateOnly(parsed);
    daysUntilStart = daysBetween(today, startDate);
  } else if (typeof custom.daysUntil === "number" && Number.isFinite(custom.daysUntil)) {
    const offset = Math.max(-365, Math.min(365, Math.round(custom.daysUntil)));
    startDate = new Date(today);
    startDate.setUTCDate(startDate.getUTCDate() + offset);
    daysUntilStart = offset;
  } else {
    return null;
  }

  if (daysUntilStart < -7 || daysUntilStart > 180) return null;

  const event: CalendarEvent = {
    id: `custom:${name}`,
    nameDa: name,
    nameEn: name,
    rule: { type: "fixed", month: startDate.getUTCMonth() + 1, day: startDate.getUTCDate() },
    category: "cultural",
    windowDaysBefore: 0,
    windowDaysAfter: 0,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "normal",
      cadenceAdvice: cadence,
      angleHints: [],
      avoid: [],
      noteDa: note,
      noteEn: note,
    },
  };

  return {
    event,
    startDate,
    endDate: startDate,
    daysUntilStart,
    daysUntilEnd: daysUntilStart,
    isActive: daysUntilStart === 0,
  };
}

export function applyCalendarOverride(
  ctx: MarketCurrentContext,
  override: CalendarOverrideMap | null | undefined,
  market: Market,
): MarketCurrentContext {
  if (!override || typeof override !== "object") return ctx;
  const ovRaw = (override as Record<string, unknown>)[market];
  if (!ovRaw || typeof ovRaw !== "object") return ctx;
  const ov = ovRaw as CalendarOverrideMarket;

  const hide = new Set(safeStringArray(ov.hideEvents).map((s) => s.toLowerCase()));
  const isHidden = (e: ResolvedEvent) =>
    hide.has(e.event.nameDa.toLowerCase()) ||
    hide.has(e.event.nameEn.toLowerCase()) ||
    hide.has(e.event.id.toLowerCase());

  const customRaw = Array.isArray(ov.customEvents) ? ov.customEvents : [];
  const customEvents = customRaw
    .map((c) => makeSyntheticEvent(c, ctx.today))
    .filter((e): e is ResolvedEvent => e !== null);

  const filteredActive = ctx.activeEvents.filter((e) => !isHidden(e));
  const filteredUpcoming = ctx.upcomingEvents.filter((e) => !isHidden(e));
  const filteredStrip = ctx.upcomingStrip.filter((e) => !isHidden(e));

  const customActive = customEvents.filter((e) => e.isActive);
  const customUpcoming = customEvents.filter((e) => !e.isActive && e.daysUntilStart > 0);

  const mergedActive = [...customActive, ...filteredActive].sort(
    (a, b) => a.daysUntilStart - b.daysUntilStart,
  );
  const mergedUpcoming = [...customUpcoming, ...filteredUpcoming].sort(
    (a, b) => a.daysUntilStart - b.daysUntilStart,
  );
  const mergedStrip = [...customEvents, ...filteredStrip].sort(
    (a, b) => a.startDate.getTime() - b.startDate.getTime(),
  );

  const seasonLabel = isNonEmptyString(ov.seasonLabel) ? ov.seasonLabel.trim() : undefined;
  const cadenceNote = isNonEmptyString(ov.cadenceNote) ? ov.cadenceNote.trim() : undefined;

  return {
    ...ctx,
    seasonLabelDa: seasonLabel ?? ctx.seasonLabelDa,
    seasonLabelEn: seasonLabel ?? ctx.seasonLabelEn,
    activeEvents: mergedActive,
    upcomingEvents: mergedUpcoming,
    upcomingStrip: mergedStrip,
    cadenceReasonDa: cadenceNote ?? ctx.cadenceReasonDa,
    cadenceReasonEn: cadenceNote ?? ctx.cadenceReasonEn,
  };
}
