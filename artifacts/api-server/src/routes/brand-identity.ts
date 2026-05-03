import { Router, type IRouter } from "express";
import { createRequire } from "node:module";
import { requireAuth } from "../middleware/auth";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  DANISH_CALENDAR,
  INTERNATIONAL_CALENDAR,
  DANISH_TONE_RULES,
  INTERNATIONAL_TONE_RULES,
} from "@workspace/market-intelligence";

const require = createRequire(import.meta.url);
// pdf-parse v2 exports a class, not a function — must use { PDFParse }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { PDFParse } = require("pdf-parse") as {
  PDFParse: new (opts: { data: Buffer; verbosityLevel?: number }) => {
    getText: () => Promise<{ text: string }>;
  };
};

const router: IRouter = Router();

router.post(
  "/brand-identity/generate",
  requireAuth,
  async (req, res): Promise<void> => {
    const { linkedinUrl, locale, fileBase64, fileName } = req.body as {
      linkedinUrl?: string;
      locale?: string;
      fileBase64?: string;
      fileName?: string;
    };
    const lang = locale === "en" ? "en" : "da";

    let material = "";

    if (fileBase64) {
      try {
        const data = Buffer.from(fileBase64, "base64");
        console.log(`[brand-identity] base64 file received: name="${fileName}" decoded=${data.length} bytes`);

        if (data.length === 0) {
          res.status(422).json({ error: "The uploaded file appears to be empty. Please try uploading again." });
          return;
        }

        const isPdf = (fileName ?? "").toLowerCase().endsWith(".pdf");

        if (isPdf) {
          const parser = new PDFParse({ data, verbosityLevel: 0 });
          const parsed = await parser.getText();
          material = parsed.text?.trim() ?? "";
          if (!material) {
            res.status(422).json({ error: "PDF contains no readable text. Try a different file." });
            return;
          }
        } else {
          material = data.toString("utf-8").trim();
        }
      } catch (err) {
        console.error("[brand-identity] file parse error:", err);
        res.status(422).json({ error: "Could not read the uploaded file. Make sure it is a normal text-based PDF." });
        return;
      }
    }

    const urlRef = linkedinUrl?.trim();

    if (!material && !urlRef) {
      res.status(400).json({ error: "No material provided" });
      return;
    }

    if (material && material.length < 100) {
      res
        .status(422)
        .json({ error: "Not enough content in the uploaded file" });
      return;
    }

    const sourceBlock = [
      material ? `=== CV / DOCUMENT ===\n${material}` : "",
      urlRef ? `=== LINKEDIN URL (reference) ===\n${urlRef}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const langInstruction =
      lang === "da"
        ? "Write ALL output fields in natural, professional Danish."
        : "Write ALL output fields in natural, professional English.";

    const prompt = `You are a senior brand strategist and executive positioning writer.

Task: Analyze the provided material and generate a sharp, credible, professional brand identity for use in a content generation platform.

${langInstruction}

Source material:
${sourceBlock}

Generate JSON with exactly these 5 fields:

1. "purpose" — What this brand/person does. 2–4 lines. Clear value proposition, who they help and what they achieve. No generic language. No CV bullet points.
2. "toneOfVoice" — How this brand sounds. 3–6 short lines describing voice, style, and communication behavior concretely — not just adjectives, but how it actually behaves in writing.
3. "audience" — STRICTLY a short label. MAXIMUM 3 words per segment. No sentences, no explanations, no dashes, no bullet points, no descriptions. ONLY comma-separated labels like "Beslutningstagere, C-level executives" or "HR-ledere, B2B-virksomheder". Up to 3 segments. Each segment max 3 words. NOTHING else. If you write a sentence, you have failed this task.
4. "brandGuidelines" — What problems this brand solves. 4–8 concrete problem types. Include writing rules: what to always do, what to avoid, what is off-brand.
5. "ctaStyle" — How content closes. A default closing style: specific invitation, reflection, or call to next step. One clear approach, not multiple options.

Strict rules:
- Do NOT invent facts not present or clearly inferable from the material
- Do NOT use generic HR language or hollow phrases
- Write with market positioning, credibility, and differentiation in mind
- Reflect the seniority, patterns, results, and strengths visible in the material
- If the LinkedIn URL is provided without document text, generate the best identity you can from publicly available positioning signals at that profile reference
- Output ONLY valid JSON — no markdown, no explanation, no commentary outside the JSON

Return format (no other text):
{"purpose":"...","toneOfVoice":"...","audience":"...","brandGuidelines":"...","ctaStyle":"..."}`;

    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.55,
        response_format: { type: "json_object" },
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      let parsed: Record<string, string>;
      try {
        parsed = JSON.parse(raw);
      } catch {
        res.status(500).json({ error: "Failed to parse AI response" });
        return;
      }

      const result = {
        purpose: (parsed.purpose ?? "").trim(),
        toneOfVoice: (parsed.toneOfVoice ?? "").trim(),
        audience: (parsed.audience ?? "").trim(),
        brandGuidelines: (parsed.brandGuidelines ?? "").trim(),
        ctaStyle: (parsed.ctaStyle ?? "").trim(),
      };

      if (!result.purpose || !result.toneOfVoice) {
        res.status(422).json({
          error:
            "Not enough content to generate a brand identity. Add more material or write yourself.",
        });
        return;
      }

      res.json(result);
    } catch (err) {
      console.error("Brand identity generation error:", err);
      res.status(500).json({ error: "Generation failed. Please try again." });
    }
  }
);

router.post(
  "/brand-identity/industry-prefill",
  requireAuth,
  async (req, res): Promise<void> => {
    const startedAt = Date.now();
    const { industry, extraContext, market, locale } = req.body as {
      industry?: string;
      extraContext?: string;
      market?: string;
      locale?: string;
    };

    const industryTrim = (industry ?? "").trim();
    if (!industryTrim || industryTrim.length < 2) {
      res.status(400).json({ error: "Industry is required" });
      return;
    }
    if (industryTrim.length > 200) {
      res.status(400).json({ error: "Industry is too long" });
      return;
    }
    const extraTrim = (extraContext ?? "").trim().slice(0, 1000);
    const lang = locale === "en" ? "en" : "da";
    const marketKey = market === "international" ? "international" : "danish";
    const calendar = marketKey === "danish" ? DANISH_CALENDAR : INTERNATIONAL_CALENDAR;
    const toneRules = marketKey === "danish" ? DANISH_TONE_RULES : INTERNATIONAL_TONE_RULES;

    const calendarList = calendar
      .map((e) => `- ${e.id}: ${lang === "da" ? e.nameDa : e.nameEn}`)
      .join("\n");
    const avoidList = [
      ...toneRules.discourageWords,
      ...(lang === "da" ? toneRules.discoursePhrasesDa : toneRules.discoursePhrasesEn),
    ]
      .slice(0, 30)
      .join(", ");

    const langInstruction =
      lang === "da"
        ? "Write ALL output text fields in natural, professional Danish."
        : "Write ALL output text fields in natural, professional English.";

    const prompt = `You are a senior brand strategist preparing a content-project draft for a small business.

${langInstruction}

The user describes their business as:
"""${industryTrim}"""
${extraTrim ? `Extra context from the user:\n"""${extraTrim}"""\n` : ""}
Primary market: ${marketKey === "danish" ? "Denmark (Danish audience)" : "International (broad English audience)"}.

Avoid the following over-used words and clichéd phrases (do not use them in any output field): ${avoidList}.

Calendar events available for this market (id: name):
${calendarList}

Generate a JSON object with EXACTLY these fields:

1. "purpose" — 2–4 lines describing what this business does, who they help, and the value they create. Concrete, not generic.
2. "toneOfVoice" — 3–6 short lines describing how this brand should sound on social: voice, style, energy. Match the kind of business (e.g. a flower shop is warm and family-friendly; an HR consultant is measured and B2B).
3. "audience" — STRICTLY a short label list. MAXIMUM 3 segments, each MAX 3 words. Comma-separated only. NO sentences. NO descriptions.
4. "ctaStyle" — 1–2 short lines: a default closing style for posts (specific invitation, reflection, or next step) that fits this business.
5. "brandGuidelines" — 4–8 short bullet-style lines: what problems this brand solves, what to always do, what to avoid, what is off-brand. Plain text with line breaks; no markdown.
6. "postingCadence" — one of "low", "consistent", "high". Pick the cadence that realistically fits a business of this kind.
7. "calendarRelevance" — an object keyed by the calendar event ids above, with values "relevant", "not_relevant", or "neutral". Mark events the business would naturally activate around as "relevant" (e.g. flower shop → mors-dag relevant; HR consultant → mors-dag not_relevant). Cover EVERY id in the list. Default to "neutral" when unsure.

Strict rules:
- Do NOT invent specific facts about the business beyond what the user wrote.
- Do NOT use the avoid words/phrases above.
- Output ONLY valid JSON. No markdown. No commentary.

Return shape (no other text):
{"purpose":"...","toneOfVoice":"...","audience":"...","ctaStyle":"...","brandGuidelines":"...","postingCadence":"consistent","calendarRelevance":{"<id>":"relevant"}}`;

    const model = "gpt-4o";
    try {
      const completion = await openai.chat.completions.create({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.5,
        response_format: { type: "json_object" },
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(raw);
      } catch {
        console.error(
          `[industry-prefill] parse failed industry="${industryTrim}" market=${marketKey} model=${model} latencyMs=${Date.now() - startedAt}`,
        );
        res.status(500).json({ error: "Failed to parse AI response" });
        return;
      }

      const str = (k: string) => (typeof parsed[k] === "string" ? (parsed[k] as string).trim() : "");
      const cadenceRaw = str("postingCadence").toLowerCase();
      const cadence: "low" | "consistent" | "high" =
        cadenceRaw === "low" || cadenceRaw === "high" ? (cadenceRaw as "low" | "high") : "consistent";

      const validIds = new Set(calendar.map((e) => e.id));
      const relevanceIn =
        parsed.calendarRelevance && typeof parsed.calendarRelevance === "object"
          ? (parsed.calendarRelevance as Record<string, unknown>)
          : {};
      const calendarRelevance: Record<string, "relevant" | "not_relevant" | "neutral"> = {};
      for (const id of validIds) {
        const v = String(relevanceIn[id] ?? "neutral").toLowerCase();
        calendarRelevance[id] =
          v === "relevant" || v === "not_relevant" ? (v as "relevant" | "not_relevant") : "neutral";
      }

      const result = {
        purpose: str("purpose"),
        toneOfVoice: str("toneOfVoice"),
        audience: str("audience"),
        ctaStyle: str("ctaStyle"),
        brandGuidelines: str("brandGuidelines"),
        postingCadence: cadence,
        calendarRelevance,
      };

      if (!result.purpose || !result.toneOfVoice) {
        console.error(
          `[industry-prefill] empty result industry="${industryTrim}" market=${marketKey} model=${model} latencyMs=${Date.now() - startedAt}`,
        );
        res.status(422).json({ error: "Could not generate a draft for this industry. Try rephrasing." });
        return;
      }

      console.log(
        `[industry-prefill] success industry="${industryTrim}" market=${marketKey} model=${model} latencyMs=${Date.now() - startedAt}`,
      );
      res.json(result);
    } catch (err) {
      console.error(
        `[industry-prefill] error industry="${industryTrim}" market=${marketKey} model=${model} latencyMs=${Date.now() - startedAt}:`,
        err,
      );
      res.status(500).json({ error: "Generation failed. Please try again." });
    }
  },
);

export default router;
