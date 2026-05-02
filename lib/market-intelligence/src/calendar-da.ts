import type { CalendarEvent } from "./types";

export const DANISH_CALENDAR: CalendarEvent[] = [
  {
    id: "nytaar",
    nameDa: "Nytår",
    nameEn: "New Year",
    rule: { type: "fixed", month: 1, day: 1 },
    category: "official-holiday",
    windowDaysBefore: 5,
    windowDaysAfter: 7,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "normal",
      cadenceAdvice: "increase",
      angleHints: [
        "refleksion over året der gik",
        "konkrete prioriteter for det nye år",
        "hvad du dropper i år",
      ],
      avoid: [
        "tomme nytårsforsætter-klichéer",
        '"nyt år, nyt dig"-sprog',
        "generiske inspirations-citater",
      ],
      noteDa:
        "Januar-momentum er stærkt — folk vil høre om retning og fokus. Skip platituder, gå til substans.",
      noteEn:
        "January momentum is strong — people want direction and focus. Skip platitudes, go to substance.",
    },
  },
  {
    id: "fastelavn",
    nameDa: "Fastelavn",
    nameEn: "Fastelavn",
    rule: { type: "easter-offset", days: -49 },
    category: "cultural",
    windowDaysBefore: 3,
    windowDaysAfter: 1,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "normal",
      angleHints: ["familie-tone hvis brand passer", "let referencerammer"],
      avoid: ["B2B-aggressiv salgstale", "tunge faglige indlæg"],
      noteDa:
        "Familie- og børnefokuseret weekend. Hvis dit brand ikke har naturlig kobling, så lad det ligge.",
      noteEn:
        "Family- and kids-focused weekend. If your brand has no natural angle, leave it alone.",
    },
  },
  {
    id: "paaske",
    nameDa: "Påske",
    nameEn: "Easter",
    rule: { type: "easter-offset", days: -3 },
    category: "official-holiday",
    windowDaysBefore: 7,
    windowDaysAfter: 5,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "reduce",
      angleHints: ["pause-markør", "refleksion før forår"],
      avoid: ["aggressive CTAs", "salgsfokuseret indhold", "deadlines i ugen"],
      noteDa:
        "Lav opmærksomhed — mange er på ferie eller i familieflow. Reducér cadence eller planlæg evergreen.",
      noteEn:
        "Low attention — many are on holiday or in family mode. Reduce cadence or schedule evergreen content.",
    },
  },
  {
    id: "store-bededag",
    nameDa: "Store bededag (afskaffet)",
    nameEn: "Great Prayer Day (abolished)",
    rule: { type: "easter-offset", days: 26 },
    category: "cultural",
    windowDaysBefore: 2,
    windowDaysAfter: 1,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "normal",
      cadenceAdvice: "normal",
      angleHints: [
        "kulturel reference",
        "kommentar om afskaffelse hvis brand-relevant",
      ],
      avoid: [
        'at omtale det som fridag (det er det ikke længere)',
        "politisk debat medmindre brand er positioneret",
      ],
      noteDa:
        'Afskaffet som helligdag i 2024. Kan refereres kulturelt, men ikke som fridag. Følsomt emne — vær varsom.',
      noteEn:
        'Abolished as a public holiday in 2024. Can be referenced culturally but not as a day off. Sensitive topic — tread carefully.',
    },
  },
  {
    id: "kristi-himmelfart",
    nameDa: "Kristi Himmelfart + bro",
    nameEn: "Ascension + long weekend",
    rule: { type: "easter-offset", days: 39 },
    category: "official-holiday",
    windowDaysBefore: 3,
    windowDaysAfter: 2,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "reduce",
      angleHints: ["kort uge", "planlægning af lange weekender"],
      avoid: ["fredagspublikationer", "tunge launches"],
      noteDa:
        "Klassisk dansk fri-bro: torsdag fri, fredag tom. Planlæg kommunikation til mandag-onsdag.",
      noteEn:
        "Classic Danish bridge holiday: Thursday off, Friday empty. Plan communication for Monday-Wednesday.",
    },
  },
  {
    id: "pinse",
    nameDa: "Pinse",
    nameEn: "Whitsun",
    rule: { type: "easter-offset", days: 49 },
    category: "official-holiday",
    windowDaysBefore: 3,
    windowDaysAfter: 1,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "reduce",
      angleHints: ["sommer-optakt", "lange weekender"],
      avoid: ["mandags-launches (pinsemandag er fri)"],
      noteDa:
        "Lang weekend med pinsemandag fri. Lav opmærksomhed mandag — undgå mandags-launches.",
      noteEn:
        "Long weekend with Whit Monday off. Low attention Monday — avoid Monday launches.",
    },
  },
  {
    id: "grundlovsdag",
    nameDa: "Grundlovsdag",
    nameEn: "Constitution Day",
    rule: { type: "fixed", month: 6, day: 5 },
    category: "official-holiday",
    windowDaysBefore: 2,
    windowDaysAfter: 1,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "normal",
      cadenceAdvice: "normal",
      angleHints: [
        "demokrati og deltagelse",
        "værdier-vinkel hvis brand-relevant",
        "fars dag overlapper",
      ],
      avoid: [
        "salgsfokuseret indhold",
        "kommercielle kampagner",
        "politisk polarisering",
      ],
      noteDa:
        "Halvfri dag — værdier og demokrati er passende emner. Salgsindhold føles forkert.",
      noteEn:
        "Half-holiday — values and democracy are appropriate themes. Sales content feels off.",
    },
  },
  {
    id: "fars-dag",
    nameDa: "Fars dag",
    nameEn: "Father's Day",
    rule: { type: "fixed", month: 6, day: 5 },
    category: "family",
    windowDaysBefore: 5,
    windowDaysAfter: 1,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "normal",
      cadenceAdvice: "normal",
      angleHints: ["personligt kun hvis ægte"],
      avoid: ["tom hyldest", "generisk fars dag-marketing"],
      noteDa:
        "Falder samme dag som Grundlovsdag i Danmark. Brug kun hvis brand har ægte kobling.",
      noteEn:
        "Falls on the same day as Constitution Day in Denmark. Only use if your brand has a genuine connection.",
    },
  },
  {
    id: "sankt-hans",
    nameDa: "Sankt Hans Aften",
    nameEn: "Midsummer (Sankt Hans)",
    rule: { type: "fixed", month: 6, day: 23 },
    category: "cultural",
    windowDaysBefore: 3,
    windowDaysAfter: 1,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "normal",
      cadenceAdvice: "normal",
      angleHints: [
        "sommerstart",
        "midtvejs-refleksion (halvår)",
        "stemnings-billede",
      ],
      avoid: ["aggressivt salg", "FOMO-sprog"],
      noteDa:
        "Stemningsfuld sommermarkør — bruges bedst som blød kontekst, ikke som kampagne.",
      noteEn:
        "Atmospheric summer marker — best as soft context, not a campaign hook.",
    },
  },
  {
    id: "mors-dag",
    nameDa: "Mors dag",
    nameEn: "Mother's Day",
    rule: { type: "nth-weekday", month: 5, weekday: 0, nth: 2 },
    category: "family",
    windowDaysBefore: 5,
    windowDaysAfter: 1,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "normal",
      cadenceAdvice: "normal",
      angleHints: ["personligt kun hvis ægte kobling"],
      avoid: ["tom hyldest", "generisk mors dag-marketing"],
      noteDa:
        "Anden søndag i maj. Kun relevant hvis brand naturligt taler til familier eller kvinder.",
      noteEn:
        "Second Sunday in May. Only relevant if your brand naturally speaks to families or women.",
    },
  },
  {
    id: "sommerferie",
    nameDa: "Sommerferie (uge 27–32)",
    nameEn: "Summer holidays (weeks 27–32)",
    rule: {
      type: "range",
      start: { month: 7, day: 1 },
      end: { month: 8, day: 10 },
    },
    category: "rhythm",
    windowDaysBefore: 14,
    windowDaysAfter: 0,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "reduce",
      angleHints: [
        "evergreen-indhold",
        "planlægning før folk er tilbage",
        "lette refleksioner",
      ],
      avoid: [
        "store launches",
        "deadlines i juli",
        "salgs-pres",
        "vigtige beslutninger",
      ],
      noteDa:
        "Lavest opmærksomhed på året. Planlæg launches FØR (juni) eller EFTER (medio august). Reducér cadence.",
      noteEn:
        "Lowest attention period of the year. Schedule launches BEFORE (June) or AFTER (mid-August). Reduce cadence.",
    },
  },
  {
    id: "skolestart",
    nameDa: "Skolestart",
    nameEn: "Back to school / work",
    rule: { type: "fixed", month: 8, day: 12 },
    category: "rhythm",
    windowDaysBefore: 3,
    windowDaysAfter: 14,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "high",
      cadenceAdvice: "increase",
      angleHints: [
        "tilbage på arbejde",
        "Q3-momentum",
        "ny rytme",
        "efterårs-prioriteter",
      ],
      avoid: ["sommerferie-tone", "for relax-energi"],
      noteDa:
        "Stærk opmærksomhed — folk er tilbage og søger retning. Et af årets bedste vinduer for fagligt indhold.",
      noteEn:
        "Strong attention — people are back and seeking direction. One of the year's best windows for substantive content.",
    },
  },
  {
    id: "efteraarsferie",
    nameDa: "Efterårsferie (uge 42)",
    nameEn: "Autumn holiday (week 42)",
    rule: { type: "fixed", month: 10, day: 14 },
    category: "rhythm",
    windowDaysBefore: 2,
    windowDaysAfter: 6,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "reduce",
      angleHints: ["evergreen-indhold"],
      avoid: ["launches", "tunge faglige indlæg"],
      noteDa:
        "Familie-uge — mange forældre er off. Reducér cadence eller planlæg fremad.",
      noteEn:
        "Family week — many parents are off. Reduce cadence or schedule ahead.",
    },
  },
  {
    id: "mortensaften",
    nameDa: "Mortensaften",
    nameEn: "Mortensaften",
    rule: { type: "fixed", month: 11, day: 10 },
    category: "cultural",
    windowDaysBefore: 2,
    windowDaysAfter: 1,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "normal",
      cadenceAdvice: "normal",
      angleHints: ["hyggelig vinkel", "tradition og rytme"],
      avoid: ["B2B-salg på dagen"],
      noteDa:
        "Hyggelig dansk markør. Ikke en kampagnedag, men en god kontekst-reference.",
      noteEn:
        "Cosy Danish marker. Not a campaign day, but a good context reference.",
    },
  },
  {
    id: "black-friday",
    nameDa: "Black Friday",
    nameEn: "Black Friday",
    rule: { type: "nth-weekday", month: 11, weekday: 5, nth: 4 },
    category: "commercial",
    windowDaysBefore: 14,
    windowDaysAfter: 3,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "high",
      cadenceAdvice: "increase",
      angleHints: [
        "kommerciel vinkel",
        "kontrarian: hvorfor vi IKKE gør Black Friday",
        "værdi før rabat",
      ],
      avoid: ["copy-paste amerikansk hype", "FOMO-overload", "falske rabatter"],
      noteDa:
        "Kommercielt vindue. Dansk publikum reagerer bedre på substans + rabat end ren rabat-larm.",
      noteEn:
        "Commercial window. Danish audiences respond better to substance + discount than pure discount noise.",
    },
  },
  {
    id: "advent",
    nameDa: "Advent (1.–24. december)",
    nameEn: "Advent (Dec 1–24)",
    rule: {
      type: "range",
      start: { month: 12, day: 1 },
      end: { month: 12, day: 24 },
    },
    category: "rhythm",
    windowDaysBefore: 7,
    windowDaysAfter: 0,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "reduce",
      angleHints: [
        "årsafslutnings-refleksion",
        "taknemmelighed (hvis ægte)",
        "planlægning for nyt år",
      ],
      avoid: [
        "aggressive CTAs",
        "tunge launches uge 49–51",
        "B2B salgs-pres efter den 15.",
      ],
      noteDa:
        "Skift mod refleksion og afslutning. Uge 49–51 er stille for B2B. Kalibrér tonen ned.",
      noteEn:
        "Shift towards reflection and wrap-up. Weeks 49–51 are quiet for B2B. Calibrate tone down.",
    },
  },
  {
    id: "jul",
    nameDa: "Jul",
    nameEn: "Christmas",
    rule: { type: "fixed", month: 12, day: 24 },
    category: "official-holiday",
    windowDaysBefore: 3,
    windowDaysAfter: 7,
    relevance: {
      campaignFriendly: false,
      attentionLevel: "low",
      cadenceAdvice: "pause",
      angleHints: ["årsafslutning", "stille refleksion"],
      avoid: [
        "alt salgsfokuseret",
        "deadlines",
        "vigtig kommunikation",
        "controversial takes",
      ],
      noteDa:
        "Pause-vindue. Mest relevante: en kort hilsen eller stille årsafslutning. Ellers ingen posts.",
      noteEn:
        "Pause window. Most relevant: a short greeting or quiet year-end reflection. Otherwise no posts.",
    },
  },
  {
    id: "skat-tilbage",
    nameDa: "Skat tilbage (marts–april)",
    nameEn: "Tax refund window (March–April)",
    rule: {
      type: "range",
      start: { month: 3, day: 10 },
      end: { month: 4, day: 30 },
    },
    category: "fiscal",
    windowDaysBefore: 0,
    windowDaysAfter: 0,
    relevance: {
      campaignFriendly: true,
      attentionLevel: "normal",
      cadenceAdvice: "normal",
      angleHints: [
        "økonomi-vinkel hvis brand-relevant",
        "forbrug og prioritering",
        "investering i selvudvikling",
      ],
      avoid: [
        "snyd-os-for-skat-fis",
        "uærlige løfter om refund",
      ],
      noteDa:
        "Dansk forbrugsvindue. Relevant for brands i økonomi, opsparing, uddannelse, sundhed, bolig.",
      noteEn:
        "Danish consumer-spending window. Relevant for brands in finance, savings, education, health, housing.",
    },
  },
];
