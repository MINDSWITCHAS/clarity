export type Market = "danish" | "international";

export type EventCategory =
  | "official-holiday"
  | "cultural"
  | "commercial"
  | "family"
  | "rhythm"
  | "fiscal";

export type AttentionLevel = "low" | "normal" | "high";
export type CadenceAdvice = "pause" | "reduce" | "normal" | "increase";

export type CommunicationRelevance = {
  campaignFriendly: boolean;
  attentionLevel: AttentionLevel;
  cadenceAdvice: CadenceAdvice;
  angleHints: string[];
  avoid: string[];
  noteDa: string;
  noteEn: string;
};

export type FixedDateRule = {
  type: "fixed";
  month: number;
  day: number;
};

export type EasterOffsetRule = {
  type: "easter-offset";
  days: number;
};

export type NthWeekdayRule = {
  type: "nth-weekday";
  month: number;
  weekday: number;
  nth: number;
};

export type RangeRule = {
  type: "range";
  start: { month: number; day: number };
  end: { month: number; day: number };
};

export type DateRule =
  | FixedDateRule
  | EasterOffsetRule
  | NthWeekdayRule
  | RangeRule;

export type CalendarEvent = {
  id: string;
  nameDa: string;
  nameEn: string;
  rule: DateRule;
  category: EventCategory;
  windowDaysBefore: number;
  windowDaysAfter: number;
  relevance: CommunicationRelevance;
};

export type ResolvedEvent = {
  event: CalendarEvent;
  startDate: Date;
  endDate: Date;
  daysUntilStart: number;
  daysUntilEnd: number;
  isActive: boolean;
};

export type MarketCurrentContext = {
  market: Market;
  today: Date;
  monthIndex: number;
  weekNumber: number;
  seasonLabelDa: string;
  seasonLabelEn: string;
  activeEvents: ResolvedEvent[];
  upcomingEvents: ResolvedEvent[];
  upcomingStrip: ResolvedEvent[];
  cadenceAdvice: CadenceAdvice;
  cadenceReasonDa: string;
  cadenceReasonEn: string;
};

export type ToneRules = {
  marketLabelDa: string;
  marketLabelEn: string;
  discourageWords: string[];
  discoursePhrasesDa: string[];
  discoursePhrasesEn: string[];
  preferredAnglesDa: string[];
  preferredAnglesEn: string[];
  toneSummaryDa: string;
  toneSummaryEn: string;
};
