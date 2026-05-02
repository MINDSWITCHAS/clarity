import type { CalendarEvent } from "./types";

export const INTERNATIONAL_CALENDAR: CalendarEvent[] = [
  {
    id: "new-year",
    nameDa: "Nytår",
    nameEn: "New Year",
    rule: { type: "fixed", month: 1, day: 1 },
    category: "official-holiday",
    windowDaysBefore: 3,
    windowDaysAfter: 5,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "normal",
      cadenceAdvice: "increase",
      angleHints: [
        "annual planning",
        "year-in-review insight",
        "category predictions",
      ],
      avoid: ["empty resolution clichés", "generic motivational quotes"],
      noteDa:
        "Globalt januar-momentum. Stærk vinkel for prognoser, planlægning, kategori-takes.",
      noteEn:
        "Global January momentum. Strong window for forecasts, planning, category takes.",
    },
  },
  {
    id: "ces",
    nameDa: "CES Las Vegas",
    nameEn: "CES Las Vegas",
    rule: { type: "fixed", month: 1, day: 7 },
    category: "commercial",
    windowDaysBefore: 5,
    windowDaysAfter: 4,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "normal",
      cadenceAdvice: "normal",
      angleHints: [
        "tech & consumer-electronics commentary",
        "category trend analysis",
      ],
      avoid: ["pretending to be there if you're not", "vague 'trends' takes"],
      noteDa:
        "Relevant for tech og forbrugerelektronik. Skip hvis dit brand ikke har naturlig kobling.",
      noteEn:
        "Relevant for tech and consumer electronics. Skip if your brand has no natural angle.",
    },
  },
  {
    id: "q1-end",
    nameDa: "Q1 afslutning",
    nameEn: "Q1 end",
    rule: { type: "fixed", month: 3, day: 31 },
    category: "fiscal",
    windowDaysBefore: 14,
    windowDaysAfter: 7,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "high",
      cadenceAdvice: "increase",
      angleHints: [
        "quarter-end push",
        "Q2 planning",
        "category benchmarks",
      ],
      avoid: ["urgency-cliché overuse"],
      noteDa:
        "Globalt forretningsvindue — pipeline, planlægning, benchmarks.",
      noteEn:
        "Global business window — pipeline, planning, benchmarks.",
    },
  },
  {
    id: "sxsw",
    nameDa: "SXSW Austin",
    nameEn: "SXSW Austin",
    rule: { type: "fixed", month: 3, day: 7 },
    category: "commercial",
    windowDaysBefore: 5,
    windowDaysAfter: 8,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "normal",
      cadenceAdvice: "normal",
      angleHints: ["culture, tech, marketing commentary"],
      avoid: ["pretending to attend"],
      noteDa:
        "Relevant for marketing, kultur, kreativ industri.",
      noteEn:
        "Relevant for marketing, culture, creative industry.",
    },
  },
  {
    id: "easter-intl",
    nameDa: "Påske",
    nameEn: "Easter",
    rule: { type: "easter-offset", days: 0 },
    category: "official-holiday",
    windowDaysBefore: 4,
    windowDaysAfter: 2,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "reduce",
      angleHints: ["evergreen", "soft tone"],
      avoid: ["aggressive sales"],
      noteDa:
        "Lavere opmærksomhed på de fleste vestlige markeder.",
      noteEn:
        "Lower attention across most Western markets.",
    },
  },
  {
    id: "q2-end",
    nameDa: "Q2 afslutning",
    nameEn: "Q2 end",
    rule: { type: "fixed", month: 6, day: 30 },
    category: "fiscal",
    windowDaysBefore: 14,
    windowDaysAfter: 5,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "high",
      cadenceAdvice: "increase",
      angleHints: ["mid-year review", "H2 planning"],
      avoid: ["urgency clichés"],
      noteDa:
        "Stærkt B2B-vindue — review og halvårs-planlægning.",
      noteEn:
        "Strong B2B window — review and H2 planning.",
    },
  },
  {
    id: "summer-slowdown",
    nameDa: "Sommer slowdown",
    nameEn: "Summer slowdown",
    rule: {
      type: "range",
      start: { month: 7, day: 15 },
      end: { month: 8, day: 20 },
    },
    category: "rhythm",
    windowDaysBefore: 7,
    windowDaysAfter: 0,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "reduce",
      angleHints: ["evergreen", "thought-pieces"],
      avoid: ["big launches in late July", "deadlines"],
      noteDa:
        "B2B-momentum falder. Planlæg launches FØR (medio juli) eller EFTER (september).",
      noteEn:
        "B2B momentum drops. Schedule launches BEFORE (mid-July) or AFTER (September).",
    },
  },
  {
    id: "back-to-business",
    nameDa: "Back to business",
    nameEn: "Back to business",
    rule: { type: "fixed", month: 9, day: 5 },
    category: "rhythm",
    windowDaysBefore: 2,
    windowDaysAfter: 14,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "high",
      cadenceAdvice: "increase",
      angleHints: ["Q4 prep", "fall priorities", "industry events"],
      avoid: ["summer-tone leftovers"],
      noteDa:
        "Stærk opmærksomhed globalt. Et af årets bedste vinduer.",
      noteEn:
        "Strong global attention. One of the year's best windows.",
    },
  },
  {
    id: "q3-end",
    nameDa: "Q3 afslutning",
    nameEn: "Q3 end",
    rule: { type: "fixed", month: 9, day: 30 },
    category: "fiscal",
    windowDaysBefore: 10,
    windowDaysAfter: 5,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "high",
      cadenceAdvice: "increase",
      angleHints: ["Q4 planning", "year-end ramp"],
      avoid: ["panic sales tone"],
      noteDa:
        "Globalt review-vindue.",
      noteEn:
        "Global review window.",
    },
  },
  {
    id: "black-friday-intl",
    nameDa: "Black Friday",
    nameEn: "Black Friday",
    rule: { type: "nth-weekday", month: 11, weekday: 5, nth: 4 },
    category: "commercial",
    windowDaysBefore: 21,
    windowDaysAfter: 4,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "high",
      cadenceAdvice: "increase",
      angleHints: [
        "commercial offers",
        "category-positioning takes",
        "anti-Black-Friday angle",
      ],
      avoid: ["sales-only noise", "fake discounts"],
      noteDa:
        "Globalt kommercielt vindue. Højere tolerance for direkte salg end på dansk marked.",
      noteEn:
        "Global commercial window. Higher tolerance for direct sales than Danish market.",
    },
  },
  {
    id: "year-end",
    nameDa: "Årsafslutning + Q4 close",
    nameEn: "Year-end + Q4 close",
    rule: {
      type: "range",
      start: { month: 12, day: 10 },
      end: { month: 12, day: 22 },
    },
    category: "fiscal",
    windowDaysBefore: 7,
    windowDaysAfter: 0,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "reduce",
      angleHints: [
        "year-in-review",
        "annual themes",
        "Q1 preview",
      ],
      avoid: ["big launches", "complex sales motions"],
      noteDa:
        "B2B er stort set lukket fra den 15. december. Skift til wrap-up tone.",
      noteEn:
        "B2B is largely closed from December 15. Shift to wrap-up tone.",
    },
  },
  {
    id: "christmas-intl",
    nameDa: "Jul",
    nameEn: "Christmas",
    rule: { type: "fixed", month: 12, day: 25 },
    category: "official-holiday",
    windowDaysBefore: 3,
    windowDaysAfter: 6,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "pause",
      angleHints: ["short greeting", "year-end reflection"],
      avoid: ["sales push", "urgent CTAs", "controversial takes"],
      noteDa:
        "Pause på de fleste vestlige markeder.",
      noteEn:
        "Pause across most Western markets.",
    },
  },
];
