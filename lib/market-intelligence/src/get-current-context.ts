import { DANISH_CALENDAR } from "./calendar-da";
import { INTERNATIONAL_CALENDAR } from "./calendar-intl";
import {
  copenhagenDateOnly,
  daysBetween,
  isoWeekNumber,
  resolveDateRule,
} from "./date-rules";
import type {
  CadenceAdvice,
  CalendarEvent,
  Market,
  MarketCurrentContext,
  ResolvedEvent,
} from "./types";

const DA_SEASON_LABELS: Record<number, string> = {
  0: "Januar — start på året, ny rytme",
  1: "Februar — vinter, fokus på substans",
  2: "Marts — overgang til forår, Q1-afslutning",
  3: "April — forår, påske-vindue",
  4: "Maj — forsommer, forberedelse til ferie",
  5: "Juni — sommer-optakt, halvår",
  6: "Juli — dyb sommerferie, lav opmærksomhed",
  7: "August — tilbage på arbejde, Q3-momentum",
  8: "September — efterårs-momentum, planlægning",
  9: "Oktober — efterår, kampagne-vindue",
  10: "November — Black Friday og opbygning til årsafslutning",
  11: "December — advent og årsafslutning, lav opmærksomhed efter midten",
};

const EN_SEASON_LABELS: Record<number, string> = {
  0: "January — fresh start, new rhythm",
  1: "February — winter, focus on substance",
  2: "March — transition to spring, Q1 close",
  3: "April — spring, Easter window",
  4: "May — early summer, holiday prep",
  5: "June — summer ramp, mid-year",
  6: "July — deep summer holidays, low attention",
  7: "August — back to work, Q3 momentum",
  8: "September — fall momentum, planning",
  9: "October — autumn, campaign window",
  10: "November — Black Friday and ramp to year-end",
  11: "December — advent and year-end, low attention after mid-month",
};

function calendarFor(market: Market): CalendarEvent[] {
  return market === "danish" ? DANISH_CALENDAR : INTERNATIONAL_CALENDAR;
}

function resolveEventForYear(
  event: CalendarEvent,
  year: number,
  today: Date,
): ResolvedEvent {
  const { start, end } = resolveDateRule(event.rule, year);
  const windowStart = new Date(start);
  windowStart.setUTCDate(windowStart.getUTCDate() - event.windowDaysBefore);
  const windowEnd = new Date(end);
  windowEnd.setUTCDate(windowEnd.getUTCDate() + event.windowDaysAfter);
  const isActive = today >= windowStart && today <= windowEnd;
  return {
    event,
    startDate: start,
    endDate: end,
    daysUntilStart: daysBetween(today, start),
    daysUntilEnd: daysBetween(today, end),
    isActive,
  };
}

function pickNearestOccurrences(
  event: CalendarEvent,
  today: Date,
): ResolvedEvent[] {
  const year = today.getUTCFullYear();
  const candidates: ResolvedEvent[] = [];
  for (const y of [year - 1, year, year + 1]) {
    candidates.push(resolveEventForYear(event, y, today));
  }
  return candidates;
}

export function getCurrentContext(
  market: Market,
  today: Date,
): MarketCurrentContext {
  const todayOnly = copenhagenDateOnly(today);
  const events = calendarFor(market);
  const allOccurrences: ResolvedEvent[] = [];

  for (const event of events) {
    const occurrences = pickNearestOccurrences(event, todayOnly);
    for (const occ of occurrences) {
      const windowStart = new Date(occ.startDate);
      windowStart.setUTCDate(
        windowStart.getUTCDate() - event.windowDaysBefore,
      );
      const windowEnd = new Date(occ.endDate);
      windowEnd.setUTCDate(windowEnd.getUTCDate() + event.windowDaysAfter);
      if (todayOnly >= windowStart && todayOnly <= windowEnd) {
        allOccurrences.push({ ...occ, isActive: true });
      } else if (occ.daysUntilStart >= 0 && occ.daysUntilStart <= 60) {
        allOccurrences.push({ ...occ, isActive: false });
      }
    }
  }

  const activeEvents = allOccurrences
    .filter((o) => o.isActive)
    .sort((a, b) => a.daysUntilStart - b.daysUntilStart);

  const upcomingEvents = allOccurrences
    .filter((o) => !o.isActive && o.daysUntilStart > 0)
    .sort((a, b) => a.daysUntilStart - b.daysUntilStart)
    .slice(0, 6);

  const stripCutoff = new Date(todayOnly);
  stripCutoff.setUTCDate(stripCutoff.getUTCDate() + 42);
  const upcomingStrip = allOccurrences
    .filter((o) => {
      if (o.daysUntilStart < 0 && o.daysUntilEnd >= 0) return true;
      return o.startDate >= todayOnly && o.startDate <= stripCutoff;
    })
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());

  let cadenceAdvice: CadenceAdvice = "normal";
  let cadenceReasonDa = "Normal kommunikations-rytme — ingen særlige vinduer aktive.";
  let cadenceReasonEn = "Normal communication rhythm — no special windows active.";

  const order: CadenceAdvice[] = ["pause", "reduce", "increase", "normal"];
  for (const target of order) {
    const match = activeEvents.find(
      (e) => e.event.relevance.cadenceAdvice === target,
    );
    if (match) {
      cadenceAdvice = target;
      cadenceReasonDa = `${match.event.nameDa} — ${match.event.relevance.noteDa}`;
      cadenceReasonEn = `${match.event.nameEn} — ${match.event.relevance.noteEn}`;
      break;
    }
  }

  const monthIndex = todayOnly.getUTCMonth();

  return {
    market,
    today: todayOnly,
    monthIndex,
    weekNumber: isoWeekNumber(todayOnly),
    seasonLabelDa: DA_SEASON_LABELS[monthIndex] ?? "",
    seasonLabelEn: EN_SEASON_LABELS[monthIndex] ?? "",
    activeEvents,
    upcomingEvents,
    upcomingStrip,
    cadenceAdvice,
    cadenceReasonDa,
    cadenceReasonEn,
  };
}
