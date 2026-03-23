import { Router, type IRouter } from "express";
import { createRequire } from "node:module";
import { requireAuth } from "../middleware/auth";
import { openai } from "@workspace/integrations-openai-ai-server";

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

export default router;
