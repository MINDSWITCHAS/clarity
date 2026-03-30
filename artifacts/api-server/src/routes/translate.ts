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
      temperature: 0.3,
      messages: [
        {
          role: "system",
          content: `You are a professional translator. Translate the following text into ${lang}. If the text is already in ${lang}, return it unchanged. Preserve the original meaning, tone, and style. Output ONLY the translated text — no explanations, no quotes, no formatting.`,
        },
        { role: "user", content: text.trim() },
      ],
    });

    const translated = result.choices[0]?.message?.content?.trim() ?? text;
    res.json({ text: translated });
  } catch (err) {
    console.error("Translation error:", err);
    res.status(500).json({ error: "Translation failed" });
  }
});

export default router;
