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

    if (text.trim().length > 5000) {
      res.status(400).json({ error: "Text too long (max 5000 characters)" });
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
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a professional translator. Detect the language of the user's text. Respond with a JSON object:
- If the text is already in ${lang}, return: {"translated": false, "text": "<original text unchanged>"}
- Otherwise, translate it into ${lang} preserving the original meaning, tone, and style, and return: {"translated": true, "text": "<translated text>"}`,
        },
        { role: "user", content: text.trim() },
      ],
    });

    const raw = result.choices[0]?.message?.content?.trim() ?? "";
    try {
      const parsed = JSON.parse(raw) as { translated: boolean; text: string };
      res.json({ text: parsed.text || text.trim(), translated: !!parsed.translated });
    } catch {
      res.json({ text: raw || text.trim(), translated: true });
    }
  } catch (err) {
    console.error("Translation error:", err);
    res.status(500).json({ error: "Translation failed" });
  }
});

export default router;
