import { Router, type IRouter } from "express";
import { requireAuth } from "../middleware/auth";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  DANISH_CALENDAR,
  INTERNATIONAL_CALENDAR,
  DANISH_TONE_RULES,
  INTERNATIONAL_TONE_RULES,
} from "@workspace/market-intelligence";

const router: IRouter = Router();

type Relevance = "relevant" | "not_relevant" | "neutral";

interface Suggestion {
  inferredIndustry: string;
  inferredSubIndustry?: string;
  audience: string[];
  businessModel: "b2b" | "b2c" | "mixed";
  geography: "local-da" | "danish" | "international" | "mixed";
  recommendedMarket: "danish" | "international";
  recommendedContentLanguage: "danish" | "english";
  toneSummary: string;
  preferWords: string[];
  avoidWords: string[];
  calendarRelevance: Record<string, Relevance>;
  customEventSuggestions: { name: string; note?: string; cadence?: string }[];
  seasonalNote?: string;
  postingCadence: "low" | "consistent" | "high";
  contentAngles: string[];
  confidence: number;
  explanation: string;
  purpose: string;
  toneOfVoice: string;
  brandGuidelines: string;
  ctaStyle: string;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function str(v: unknown, max: number, fallback = ""): string {
  if (typeof v !== "string") return fallback;
  return v.trim().slice(0, max);
}
function strArr(v: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const item of v) {
    if (typeof item !== "string") continue;
    const s = item.trim();
    if (!s) continue;
    out.push(s.slice(0, maxLen));
    if (out.length >= maxItems) break;
  }
  return out;
}
function pickEnum<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}
function pickRelevance(v: unknown): Relevance {
  return v === "relevant" || v === "not_relevant" ? v : "neutral";
}
function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

router.post(
  "/projects/suggest",
  requireAuth,
  async (req, res): Promise<void> => {
    const startedAt = Date.now();
    const body = isObj(req.body) ? req.body : {};
    const description = typeof body.description === "string" ? body.description.trim() : "";
    if (description.length < 10 || description.length > 2000) {
      res.status(400).json({ error: "INVALID_INPUT" });
      return;
    }
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    const lang: "da" | "en" = body.locale === "en" ? "en" : "da";

    const sourceRaw = isObj(body.sourceMaterial) ? body.sourceMaterial : {};
    const sourceWebsite = typeof sourceRaw.website === "string" ? sourceRaw.website.trim().slice(0, 300) : "";
    const sourceLinkedin = typeof sourceRaw.linkedin === "string" ? sourceRaw.linkedin.trim().slice(0, 300) : "";
    const sourceExtra = typeof sourceRaw.extra === "string" ? sourceRaw.extra.trim().slice(0, 300) : "";
    const sourceLines: string[] = [];
    if (sourceWebsite) sourceLines.push(`- Website: ${sourceWebsite}`);
    if (sourceLinkedin) sourceLines.push(`- LinkedIn / profile: ${sourceLinkedin}`);
    if (sourceExtra) sourceLines.push(`- Other relevant link: ${sourceExtra}`);
    const sourceBlock = sourceLines.length > 0
      ? `\n\nOptional source material the user provided (treat as soft signals — do NOT invent facts beyond the URLs/labels themselves; do not fetch them):\n${sourceLines.join("\n")}`
      : "";

    const daList = DANISH_CALENDAR
      .map((e) => `- ${e.id}: ${lang === "da" ? e.nameDa : e.nameEn}`)
      .join("\n");
    const intlList = INTERNATIONAL_CALENDAR
      .map((e) => `- ${e.id}: ${lang === "da" ? e.nameDa : e.nameEn}`)
      .join("\n");

    const avoidDa = [
      ...DANISH_TONE_RULES.discourageWords,
      ...(lang === "da"
        ? DANISH_TONE_RULES.discoursePhrasesDa
        : DANISH_TONE_RULES.discoursePhrasesEn),
    ]
      .slice(0, 30)
      .join(", ");
    const avoidIntl = [
      ...INTERNATIONAL_TONE_RULES.discourageWords,
      ...(lang === "da"
        ? INTERNATIONAL_TONE_RULES.discoursePhrasesDa
        : INTERNATIONAL_TONE_RULES.discoursePhrasesEn),
    ]
      .slice(0, 30)
      .join(", ");

    const langInstruction =
      lang === "da"
        ? "Write ALL natural-language fields (toneSummary, explanation, seasonalNote, preferWords, avoidWords, audience, contentAngles, purpose, toneOfVoice, brandGuidelines, ctaStyle, inferredIndustry, inferredSubIndustry, customEventSuggestions[].name and .note) in natural, professional Danish."
        : "Write ALL natural-language fields in natural, professional English.";

    const prompt = `You are a senior brand strategist preparing a content-project draft for a small business or solo professional.

${langInstruction}

The user wrote this short description${name ? ` (project name: "${name}")` : ""}:
"""${description}"""${sourceBlock}

Your job is to infer a complete project setup. Pick exactly ONE dominant market — "danish" or "international". A Danish business serving local Danish customers is "danish". A Danish business with strong international/foreign-client focus where the audience is mostly outside Denmark is "international". For mixed cases, pick the dominant one and mention the secondary in "explanation".

DANISH calendar event ids (id: name):
${daList}

INTERNATIONAL calendar event ids (id: name):
${intlList}

Avoid (Danish market) — never use these clichés in any text field: ${avoidDa}.
Avoid (International market) — never use these clichés in any text field: ${avoidIntl}.

Return ONE JSON object with EXACTLY these fields:

{
  "purpose": "REQUIRED 2–4 lines: what this brand does, who it helps, value created",
  "toneOfVoice": "REQUIRED 3–6 short lines describing voice and behavior in writing",
  "brandGuidelines": "REQUIRED 4–8 short bullet-style lines: problems solved, what to always do, what to avoid",
  "ctaStyle": "REQUIRED 1–2 short lines: default closing style for posts",
  "inferredIndustry": "short label",
  "inferredSubIndustry": "optional finer label",
  "audience": ["max 3 short labels, max 3 words each"],
  "businessModel": "b2b" | "b2c" | "mixed",
  "geography": "local-da" | "danish" | "international" | "mixed",
  "recommendedMarket": "danish" | "international",
  "recommendedContentLanguage": "danish" | "english",
  "toneSummary": "3–6 short lines describing how this brand should sound",
  "preferWords": ["3–10 words/phrases this brand should lean into"],
  "avoidWords": ["3–10 words/phrases this brand should avoid (in addition to canonical lists above)"],
  "calendarRelevance": { "<event_id>": "relevant" | "not_relevant" | "neutral" },
  "customEventSuggestions": [{ "name": "...", "note": "...", "cadence": "increase" }],
  "seasonalNote": "1–2 short lines on seasonality / cadence context",
  "postingCadence": "low" | "consistent" | "high",
  "contentAngles": ["4–8 short angle phrases this brand should write about"],
  "confidence": 0.0–1.0,
  "explanation": "2–4 short lines explaining the recommendation, including any secondary market relevance",
}

The four REQUIRED identity fields (purpose, toneOfVoice, brandGuidelines, ctaStyle) MUST be present and non-empty — they go into the project record directly. Never omit them.

Strict rules:
- "calendarRelevance" MUST cover EVERY id from the calendar of the chosen recommendedMarket. Use "neutral" when unsure. You may include other-market ids too — they will be ignored server-side.
- Do NOT invent specific facts not implied by the description.
- Do NOT use the avoid clichés in any text field.
- Output ONLY valid JSON. No markdown. No commentary.`;

    const model = "gpt-4o";
    try {
      const completion = await openai.chat.completions.create({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.5,
        response_format: { type: "json_object" },
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        console.error(
          `[project-suggest] parse failed desc="${description.slice(0, 80)}" model=${model} latencyMs=${Date.now() - startedAt}`,
        );
        res.status(502).json({ error: "AI_PARSE_FAILED" });
        return;
      }

      if (!isObj(parsed)) {
        res.status(502).json({ error: "AI_SCHEMA_INVALID" });
        return;
      }

      const recommendedMarket = pickEnum(
        parsed.recommendedMarket,
        ["danish", "international"] as const,
        "danish",
      );

      const inputCalRel = isObj(parsed.calendarRelevance) ? parsed.calendarRelevance : {};
      const chosenCal =
        recommendedMarket === "international" ? INTERNATIONAL_CALENDAR : DANISH_CALENDAR;
      const filteredRelevance: Record<string, Relevance> = {};
      for (const ev of chosenCal) {
        filteredRelevance[ev.id] = pickRelevance(inputCalRel[ev.id]);
      }

      const customRaw = Array.isArray(parsed.customEventSuggestions)
        ? parsed.customEventSuggestions
        : [];
      const customEventSuggestions = customRaw
        .filter(isObj)
        .slice(0, 5)
        .map((e) => ({
          name: str(e.name, 80),
          note: str(e.note, 200) || undefined,
          cadence: typeof e.cadence === "string" ? e.cadence.slice(0, 20) : undefined,
        }))
        .filter((e) => e.name.length > 0);

      const data: Suggestion = {
        inferredIndustry: str(parsed.inferredIndustry, 120),
        inferredSubIndustry: str(parsed.inferredSubIndustry, 120) || undefined,
        audience: strArr(parsed.audience, 3, 40),
        businessModel: pickEnum(parsed.businessModel, ["b2b", "b2c", "mixed"] as const, "mixed"),
        geography: pickEnum(
          parsed.geography,
          ["local-da", "danish", "international", "mixed"] as const,
          "danish",
        ),
        recommendedMarket,
        recommendedContentLanguage: pickEnum(
          parsed.recommendedContentLanguage,
          ["danish", "english"] as const,
          recommendedMarket === "international" ? "english" : "danish",
        ),
        toneSummary: str(parsed.toneSummary, 800),
        preferWords: strArr(parsed.preferWords, 10, 60),
        avoidWords: strArr(parsed.avoidWords, 10, 60),
        calendarRelevance: filteredRelevance,
        customEventSuggestions,
        seasonalNote: str(parsed.seasonalNote, 400) || undefined,
        postingCadence: pickEnum(
          parsed.postingCadence,
          ["low", "consistent", "high"] as const,
          "consistent",
        ),
        contentAngles: strArr(parsed.contentAngles, 8, 120),
        confidence: clampNum(parsed.confidence, 0, 1, 0.6),
        explanation: str(parsed.explanation, 800),
        purpose: str(parsed.purpose, 2000),
        toneOfVoice: str(parsed.toneOfVoice, 1500),
        brandGuidelines: str(parsed.brandGuidelines, 3000),
        ctaStyle: str(parsed.ctaStyle, 800),
      };

      // Identity completeness — these are NOT NULL on the projects table.
      // Fill any missing fields with safe fallbacks so the user is never blocked.
      const audienceText = data.audience.length > 0 ? data.audience.join(", ") : "small business audience";
      const industryText = data.inferredIndustry || "small business";
      if (!data.purpose) {
        data.purpose = `A ${industryText} serving ${audienceText}. ${data.explanation || description.slice(0, 240)}`.slice(0, 2000);
      }
      if (!data.toneOfVoice) {
        data.toneOfVoice = data.toneSummary || `Clear, professional, helpful tone aimed at ${audienceText}.`;
      }
      if (!data.brandGuidelines) {
        const angles = data.contentAngles.length > 0 ? data.contentAngles.slice(0, 6).join("\n- ") : "Be specific and useful";
        const avoid = data.avoidWords.length > 0 ? `\n- Avoid: ${data.avoidWords.slice(0, 6).join(", ")}` : "";
        data.brandGuidelines = `- ${angles}${avoid}`.slice(0, 3000);
      }
      if (!data.ctaStyle) {
        data.ctaStyle = "Close with a clear, low-pressure next step relevant to the post.";
      }

      const result = data;

      console.log(
        `[project-suggest] success desc="${description.slice(0, 80)}" market=${result.recommendedMarket} cadence=${result.postingCadence} confidence=${result.confidence} model=${model} latencyMs=${Date.now() - startedAt}`,
      );
      res.json(result);
    } catch (err) {
      console.error(
        `[project-suggest] error desc="${description.slice(0, 80)}" model=${model} latencyMs=${Date.now() - startedAt}:`,
        err,
      );
      res.status(500).json({ error: "AI_GENERATION_FAILED" });
    }
  },
);

export default router;
