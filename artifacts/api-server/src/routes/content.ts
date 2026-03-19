import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, projectsTable, projectFilesTable } from "@workspace/db";
import { GenerateContentBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

const OUTPUT_TYPE_INSTRUCTIONS: Record<string, string> = {
  linkedin_post: `Write a LinkedIn post. Format:
- Open with a single line that is either a sharp observation, a counterintuitive claim, or a short story hook — something that stops the scroll
- Follow with 3–6 short paragraphs or punchy lines (1–3 sentences each) that build the argument or tension
- Use contrast and rhythm: alternate between longer setup sentences and short knockout lines
- Do not use bullet points
- End with a statement, not a question — leave the reader thinking, not clicking
- No generic CTAs like "Let me know your thoughts" or "Drop a comment"`,

  x_post: `Write an X (Twitter) post. Format:
- Single tweet, max 280 characters
- Must be a sharp, standalone statement — a provocative claim, uncomfortable truth, or surprising reframe
- No hashtags, no emojis, no filler
- It should feel like something a confident expert says out loud, not something a brand would post`,

  instagram_caption: `Write an Instagram caption. Format:
- First line is the hook — bold, direct, makes you stop scrolling
- Body: 3–5 short paragraphs with rhythm and contrast
- End with something that lingers — a challenge, a reframe, or a quietly devastating observation
- 3–5 relevant hashtags at the end, separated by a line break
- No generic engagement bait`,

  facebook_post: `Write a Facebook post. Format:
- Open with a real, specific observation or scenario — not a question, not "ever wonder why..."
- Build with 2–4 short paragraphs
- End with a statement that earns a reaction, not one that begs for it
- Conversational but confident — peer to peer, not brand to audience`,

  presentation_outline: `Write a presentation outline. Format:
- Title: provocative and specific — make it sound like a session people fight to get a seat at
- 5–7 slides, each with a title and 2–3 bullet points
- Slide titles should sound like arguments or reveals, not topics ("The problem isn't what you think" not "Overview")
- Bullet points: concise and specific — no vague frameworks
- Final slide: a single clear point of tension or a call to change — not a summary`,
};

async function generateItem(
  systemPrompt: string,
  outputType: string,
  inputText: string,
  variationIndex: number,
  totalVariations: number
): Promise<string> {
  const typeInstructions = OUTPUT_TYPE_INSTRUCTIONS[outputType] || `Write the content directly. Output only the final text, no labels or explanations.`;

  const variationNote = totalVariations > 1
    ? `\n\nThis is variation ${variationIndex} of ${totalVariations}. Make it meaningfully different from what variation ${variationIndex - 1} would be — different angle, different hook, different structure.`
    : "";

  const userPrompt = `${typeInstructions}${variationNote}

Source material:
${inputText}

Output only the finished content. No labels, no "Here's your post:", no explanations.`;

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

  // Fetch reference documents for this project
  const projectFiles = await db
    .select()
    .from(projectFilesTable)
    .where(eq(projectFilesTable.projectId, projectId));

  const referenceContext = projectFiles
    .filter((f) => f.textContent)
    .map((f) => `--- Reference document: ${f.filename} ---\n${f.textContent}`)
    .join("\n\n");

  const languages: Array<"danish" | "english"> =
    language === "both" ? ["danish", "english"] : [language as "danish" | "english"];

  const items: Array<{ type: string; index: number; content: string; language: "danish" | "english" }> = [];

  for (const lang of languages) {
    const systemPrompt = `You are a sharp, opinionated content writer for the brand "${project.name}". You write like a confident expert who has earned the right to say uncomfortable things — not like a marketer trying to please everyone.

Brand context:
- What this brand does: ${project.purpose}
- Voice: ${project.toneOfVoice}
- Who reads this: ${project.audience}
- Brand principles: ${project.brandGuidelines}
- How to close: ${project.ctaStyle}
${referenceContext ? `\nBrand reference material (use this to inform the content but do not copy it verbatim):\n${referenceContext}` : ""}
Writing rules you follow without exception:
- Every piece of content must earn its place. If a sentence doesn't add tension, insight, or momentum — cut it.
- Lead with the sharpest thing you have. Never bury the point.
- Use contrast and rhythm. Mix long setup sentences with short, decisive ones. Short sentences land hard.
- Challenge the reader's assumptions — don't confirm what they already think.
- Say the thing most people in this space are too careful to say.
- Never use: "game-changer", "in today's world", "at the end of the day", "leverage", "synergy", "empower", "it's time to", "let's be honest", "the truth is", "unlock your potential", or any phrase that sounds like it came from a consulting deck.
- CTAs must feel like a natural conclusion, not a sales push. Use the brand's CTA style: ${project.ctaStyle}
- When writing in Danish: write like a native speaker who thinks in Danish, not a translation.

Write all output in ${lang === "danish" ? "Danish" : "English"}.`;

    for (const output of outputs) {
      for (let i = 1; i <= output.count; i++) {
        const content = await generateItem(systemPrompt, output.type, inputText, i, output.count);
        items.push({ type: output.type, index: i, content, language: lang });
      }
    }
  }

  res.json({ items });
});

export default router;
