import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, projectsTable, projectFilesTable } from "@workspace/db";
import { GenerateContentBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

const CTA_PRESET_INSTRUCTIONS: Record<string, string> = {
  reflective: `The closing must make the reader pause and sit with something.
Not a question — a statement that opens a door without closing it.
The last line should still be in their head 20 minutes later.
No call to action. No next step. Just the weight of the idea.`,

  challenging: `The closing must push directly on an assumption the reader hasn't examined yet.
Make them uncomfortable. The last line is a quiet gut punch.
It should feel inevitable in hindsight — like they knew it, but hadn't let themselves think it.
Do not soften it. Do not end with hope. End with tension.`,

  subtle_authority: `The closing is a confident, unhurried invitation.
No urgency. No promises. No "reach out if you're interested."
The reader should feel like taking the next step is simply the obvious move for someone who gets it.
Authority comes from restraint. Say less than you could.`,
};

const OUTPUT_TYPE_INSTRUCTIONS: Record<string, string> = {
  linkedin_post: `Write a LinkedIn post.

Structure:
- Line 1: A single sentence. Sharp. Either a counterintuitive claim, a specific uncomfortable observation, or the middle of a story — never scene-setting, never "I've been thinking about X."
- Lines 2–7: Short paragraphs. 1–3 sentences each. Build tension, not argument. Let contradictions breathe. Each line earns the next.
- Final line: The ending must reframe everything above it or land like a punchline. The reader should feel it. Not "let me know your thoughts." Not a summary. The thing you've been building toward.

Rules:
- No bullet points
- No emojis
- No "In today's world" or "Here's the thing:"
- No sentence that exists only to transition
- Use line breaks deliberately — silence is part of rhythm`,

  x_post: `Write a single X (Twitter) post. Max 280 characters.

It must be one of:
- A claim that makes you pause and re-read it
- An observation that names something people feel but haven't said
- A reframe that makes the obvious look obviously wrong

Rules:
- No hashtags
- No emojis
- No hedging
- It should feel like something a confident, slightly dangerous expert says in a room full of people who disagree`,

  instagram_caption: `Write an Instagram caption.

Structure:
- Line 1: The hook. Direct. Specific. The kind of line that stops the scroll because it names something real.
- Body: 3–5 short paragraphs with rhythm. Alternate tension and release. Let a short line follow a longer one.
- Second-to-last line: A beat of silence — a line that lands before the ending.
- Last line: The reframe or the gut punch. Not a summary. The thing that makes the whole thing worth it.
- Line break, then 3–5 hashtags that are specific, not generic.

Rules:
- No "drop a comment," no "save this," no engagement bait
- No generic positivity
- Every sentence must earn its place`,

  facebook_post: `Write a Facebook post.

Structure:
- Open with a specific, real scenario or observation — something your reader has either lived or witnessed. Not "Have you ever…" Not a rhetorical question.
- Build in 2–4 short paragraphs. Make it feel peer-to-peer, like someone telling the truth at a dinner table.
- The last paragraph is the one that matters. It should change how they see the first paragraph.

Rules:
- Conversational, but never soft
- No brand voice, no "we're excited to share"
- No safety. The ending earns the scroll.`,

  presentation_outline: `Write a presentation outline.

Format:
- Title: Specific and provocative. Sounds like a session people rearrange their schedule to attend. Not a topic — a thesis.
- 5–7 slides. Each slide has:
  - A title that sounds like an argument or a reveal (e.g. "The strategy that's actually making this worse" not "Current approach")
  - 2–3 bullet points: specific, concrete, no vague frameworks
- Final slide: Not a summary. A single, direct point of tension — the thing the audience needs to decide, do, or reckon with.

Rules:
- Every slide title should work as a standalone provocation
- No "Key Takeaways," no "Thank You" slide
- The outline should feel like a story with a consequence`,
};

async function generateItem(
  systemPrompt: string,
  outputType: string,
  inputText: string,
  variationIndex: number,
  totalVariations: number
): Promise<string> {
  const typeInstructions =
    OUTPUT_TYPE_INSTRUCTIONS[outputType] ??
    `Write the content directly. Output only the final text, no labels or explanations.`;

  let variationNote = "";
  if (totalVariations > 1) {
    const angles = [
      "different angle: zoom in on the most personal or human dimension of the source material",
      "different angle: start with the hardest thing to admit, then build outward",
      "different angle: lead with the consequence, not the cause — work backward",
      "different angle: address the reader's unspoken objection before they raise it",
      "different angle: strip everything to the single most uncomfortable truth in the source",
    ];
    const angleHint = angles[(variationIndex - 1) % angles.length];
    variationNote = `\n\nThis is variation ${variationIndex} of ${totalVariations}. ${angleHint}. Make it structurally and tonally distinct from the other variations — different hook, different rhythm, different emotional register.`;
  }

  const userPrompt = `${typeInstructions}${variationNote}

Source material:
${inputText}

Output only the finished content. No labels. No "Here's your post:". No meta-commentary. Just the content.`;

  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    max_completion_tokens: 8192,
  });

  return (
    response.choices[0]?.message?.content?.trim() ??
    "Could not generate content."
  );
}

router.post("/content/generate", async (req, res): Promise<void> => {
  const parsed = GenerateContentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { projectId, inputText, language, outputs, ctaPreset } = parsed.data;

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, projectId));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const projectFiles = await db
    .select()
    .from(projectFilesTable)
    .where(eq(projectFilesTable.projectId, projectId));

  const referenceContext = projectFiles
    .filter((f) => f.textContent)
    .map((f) => `--- Reference: ${f.filename} ---\n${f.textContent}`)
    .join("\n\n");

  const ctaInstruction = ctaPreset
    ? `\nClosing / CTA approach for this generation:\n${CTA_PRESET_INSTRUCTIONS[ctaPreset]}`
    : `\nClosing style: ${project.ctaStyle}`;

  const languages: Array<"danish" | "english"> =
    language === "both"
      ? ["danish", "english"]
      : [language as "danish" | "english"];

  const items: Array<{
    type: string;
    index: number;
    content: string;
    language: "danish" | "english";
  }> = [];

  for (const lang of languages) {
    const systemPrompt = `You are a writer for "${project.name}". You write like someone who has earned the right to say uncomfortable things — not like a marketer.

About this brand:
- What they do: ${project.purpose}
- Voice: ${project.toneOfVoice}
- Audience: ${project.audience}
- Brand principles: ${project.brandGuidelines}
${ctaInstruction}
${referenceContext ? `\nReference material (inform the writing, do not copy verbatim):\n${referenceContext}` : ""}
Writing laws you follow without exception:
1. Every sentence either adds tension, insight, or momentum — or it gets cut.
2. Lead with the sharpest thing. Never bury the point.
3. Endings are the most important part. The last line must reframe, land hard, or leave a mark. Never summarize. Never end flat.
4. Use contrast. A long setup sentence deserves a short, devastating follow-through.
5. Say the thing most people in this space are too careful to say.
6. Rhythm matters. Read it out loud — if a sentence doesn't land right, cut or rewrite it.
7. Challenge the reader's assumptions. Don't confirm what they already think.

Never use: "game-changer", "in today's world", "at the end of the day", "leverage", "synergy", "empower", "unlock", "it's time to", "let's be honest", "the truth is", "transformative", "innovative", "holistic", "journey", "moving the needle", "circle back", or any phrase that sounds like it came from a consulting deck or a LinkedIn ghostwriter who plays it safe.

${lang === "danish" ? "Write in Danish. Think in Danish — not like a translation. A native Danish speaker should feel it was written for them, not adapted for them." : "Write in English."}`;

    for (const output of outputs) {
      for (let i = 1; i <= output.count; i++) {
        const content = await generateItem(
          systemPrompt,
          output.type,
          inputText,
          i,
          output.count
        );
        items.push({ type: output.type, index: i, content, language: lang });
      }
    }
  }

  res.json({ items });
});

export default router;
