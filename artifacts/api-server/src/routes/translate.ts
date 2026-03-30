import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

router.post("/translate", requireAuth, async (req, res) => {
  try {
    const { text, targetLanguage } = req.body as {
      text?: string;
      targetLanguage?: string;
    };

    if (!text?.trim()) {
      res.status(400).json({ error: "No text provided" });
      return;
    }

    const allowedLanguages = ["english", "danish"] as const;
    if (!targetLanguage || !allowedLanguages.includes(targetLanguage as typeof allowedLanguages[number])) {
      res.status(400).json({ error: "Invalid target language" });
      return;
    }

    const lang = targetLanguage === "english" ? "English" : "Danish";

    const result = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.1,
      messages: [
        {
          role: "system",
          content: `Detect the language of the user's text. If it is already ${lang}, respond with exactly: SAME_LANGUAGE\nOtherwise, translate it into ${lang} preserving the original meaning, tone, and style. Output ONLY the translated text — no explanations, no quotes, no formatting.`,
        },
        { role: "user", content: text.trim() },
      ],
    });

    const output = result.choices[0]?.message?.content?.trim() ?? text;
    const skipped = output === "SAME_LANGUAGE";
    res.json({ text: skipped ? text.trim() : output, translated: !skipped });
  } catch (err) {
    console.error("Translation error:", err);
    res.status(500).json({ error: "Translation failed" });
  }
});

export default router;
