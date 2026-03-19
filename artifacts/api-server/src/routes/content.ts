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

async function generateItem(
  systemPrompt: string,
  label: string,
  inputText: string,
  variationIndex: number,
  totalVariations: number
): Promise<string> {
  const userPrompt = `Based on the following content/transcript, write a ${label} (variation ${variationIndex} of ${totalVariations}).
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

  return response.choices[0]?.message?.content?.trim() ?? "Could not generate content.";
}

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

  const languages: Array<"danish" | "english"> =
    language === "both" ? ["danish", "english"] : [language as "danish" | "english"];

  const items: Array<{ type: string; index: number; content: string; language: "danish" | "english" }> = [];

  for (const lang of languages) {
    const systemPrompt = `You are a professional content writer for the brand "${project.name}".

Brand details:
- Purpose: ${project.purpose}
- Tone of voice: ${project.toneOfVoice}
- Target audience: ${project.audience}
- Brand guidelines: ${project.brandGuidelines}
- CTA style: ${project.ctaStyle}

Always write in the brand's tone, following brand guidelines, and include a CTA in the described style.
Write all output in ${lang === "danish" ? "Danish" : "English"}.`;

    for (const output of outputs) {
      const label = OUTPUT_TYPE_LABELS[output.type] || output.type;
      for (let i = 1; i <= output.count; i++) {
        const content = await generateItem(systemPrompt, label, inputText, i, output.count);
        items.push({ type: output.type, index: i, content, language: lang });
      }
    }
  }

  res.json({ items });
});

export default router;
