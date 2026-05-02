import type { DateRule } from "./types";

const COPENHAGEN_TZ = "Europe/Copenhagen";

export function nowInCopenhagen(): Date {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: COPENHAGEN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date());
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  return new Date(
    Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      get("hour"),
      get("minute"),
      get("second"),
    ),
  );
}

export function copenhagenDateOnly(date: Date): Date {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: COPENHAGEN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  return new Date(Date.UTC(get("year"), get("month") - 1, get("day")));
}

export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function nthWeekdayOfMonth(
  year: number,
  month: number,
  weekday: number,
  nth: number,
): Date {
  const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (nth > 0) {
    const first = new Date(Date.UTC(year, month - 1, 1));
    const firstWeekday = first.getUTCDay();
    const offset = (weekday - firstWeekday + 7) % 7;
    const day = 1 + offset + (nth - 1) * 7;
    if (day > lastDayOfMonth) {
      throw new Error(
        `nth-weekday out of range: nth=${nth} weekday=${weekday} ${year}-${month} (would be day ${day}, max ${lastDayOfMonth})`,
      );
    }
    return new Date(Date.UTC(year, month - 1, day));
  }
  const last = new Date(Date.UTC(year, month, 0));
  const lastWeekday = last.getUTCDay();
  const offset = (lastWeekday - weekday + 7) % 7;
  const day = last.getUTCDate() - offset - (Math.abs(nth) - 1) * 7;
  if (day < 1) {
    throw new Error(
      `nth-weekday out of range: nth=${nth} weekday=${weekday} ${year}-${month} (would be day ${day})`,
    );
  }
  return new Date(Date.UTC(year, month - 1, day));
}

export function resolveDateRule(
  rule: DateRule,
  year: number,
): { start: Date; end: Date } {
  switch (rule.type) {
    case "fixed": {
      const d = new Date(Date.UTC(year, rule.month - 1, rule.day));
      return { start: d, end: d };
    }
    case "easter-offset": {
      const easter = easterSunday(year);
      const d = new Date(easter);
      d.setUTCDate(d.getUTCDate() + rule.days);
      return { start: d, end: d };
    }
    case "nth-weekday": {
      const d = nthWeekdayOfMonth(year, rule.month, rule.weekday, rule.nth);
      return { start: d, end: d };
    }
    case "range": {
      const start = new Date(
        Date.UTC(year, rule.start.month - 1, rule.start.day),
      );
      const end = new Date(Date.UTC(year, rule.end.month - 1, rule.end.day));
      if (end < start) {
        end.setUTCFullYear(end.getUTCFullYear() + 1);
      }
      return { start, end };
    }
  }
}

export function isoWeekNumber(date: Date): number {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function daysBetween(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return Math.round(ms / 86400000);
}
