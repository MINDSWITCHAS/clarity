import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, projectsTable } from "@workspace/db";
import { GenerateContentBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

const OUTPUT_TYPE_LABELS: Record<string, string> = {
  linkedin_post: "LinkedIn post",
  x_post: "X (Twitter) post",
  instagram_caption: "Instagram caption",
  presentation_outline: "presentation outline",
  facebook_post: "Facebook post",
};

const LANGUAGE_LABELS: Record<string, string> = {
  danish: "Danish",
  english: "English",
  both: "Danish and English (provide both versions)",
};

router.post("/content/generate", async (req, res): Promise<void> => {
  const parsed = GenerateContentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { projectId, inputText, language, outputs } = parsed.data;

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, projectId));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const systemPrompt = `You are a professional content writer for the brand "${project.name}".

Brand details:
- Purpose: ${project.purpose}
- Tone of voice: ${project.toneOfVoice}
- Target audience: ${project.audience}
- Brand guidelines: ${project.brandGuidelines}
- CTA style: ${project.ctaStyle}

Always write in the brand's tone, following brand guidelines, and include a CTA in the described style.
Write output in ${LANGUAGE_LABELS[language]}.`;

  const items: Array<{ type: string; index: number; content: string }> = [];

  for (const output of outputs) {
    const label = OUTPUT_TYPE_LABELS[output.type] || output.type;

    for (let i = 1; i <= output.count; i++) {
      const userPrompt = `Based on the following content/transcript, write a ${label} (variation ${i} of ${output.count}).
Only output the post/content itself, no explanations or labels.

Content/transcript:
${inputText}`;

      const response = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_completion_tokens: 8192,
      });

      const content =
        response.choices[0]?.message?.content?.trim() ??
        "Could not generate content.";

      items.push({ type: output.type, index: i, content });
    }
  }

  res.json({ items });
});

export default router;
