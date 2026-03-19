import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, projectsTable, projectFilesTable } from "@workspace/db";
import { GenerateContentBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

const CTA_PRESET_INSTRUCTIONS: Record<string, { en: string; da: string }> = {
  reflective: {
    en: `The closing must make the reader pause and sit with something.
Not a question — a statement that opens a door without closing it.
The last line should still be in their head 20 minutes later.
No call to action. No next step. Just the weight of the idea.
Example register: "That's the part most people never examine."`,

    da: `Afslutningen skal få læseren til at holde pause og sidde med en tanke.
Ikke et spørgsmål — en konstatering, der åbner en dør uden at lukke den.
Den sidste linje skal stadig sidde i dem 20 minutter senere.
Ingen opfordring til handling. Ingen næste skridt. Bare ideens tyngde.
Eksempel på register: "Det er værd at tænke over." / "De færreste stiller sig selv det spørgsmål."`,
  },

  challenging: {
    en: `The closing must push directly on an assumption the reader hasn't examined yet.
Make them uncomfortable. The last line is a quiet gut punch.
It should feel inevitable in hindsight — like they knew it, but hadn't let themselves think it.
Do not soften it. Do not end with hope. End with tension.
Example register: "Most people find out too late."`,

    da: `Afslutningen skal ramme direkte ned i en antagelse, læseren ikke har undersøgt endnu.
Gør dem utilpasse. Den sidste linje er et stille slag.
Det skal føles uundgåeligt i bakspejlet — som om de vidste det, men ikke tillod sig at tænke det.
Blød det ikke ud. Slut ikke med håb. Slut med spænding.
Eksempel på register: "De fleste opdager det for sent." / "Det er sjældent en tilfældighed."`,
  },

  subtle_authority: {
    en: `The closing is a confident, unhurried invitation.
No urgency. No promises. No "reach out if you're interested."
The reader should feel like taking the next step is simply the obvious move for someone who gets it.
Authority comes from restraint. Say less than you could.
Example register: "This is usually where the difference shows up."`,

    da: `Afslutningen er en selvsikker, uforhastet invitation.
Ingen hast. Ingen løfter. Ingen "skriv til os, hvis du er interesseret."
Læseren skal føle, at det næste skridt er det åbenlyse valg for nogen, der forstår det.
Autoritet kommer af tilbageholdenhed. Sig mindre, end du kunne.
Eksempel på register: "Det er typisk her forskellen opstår." / "Dem der handler hurtigt, ved allerede hvorfor."`,
  },
};

const OUTPUT_TYPE_INSTRUCTIONS: Record<string, string> = {
  content_pack: `Generate a complete Content Pack. Use EXACTLY this structure with these EXACT section headers and separators — no deviations:

HOOKS:
• [hook 1 — one sharp line, max 12 words, designed to stop the scroll]
• [hook 2]
• [hook 3]
• [hook 4]
• [hook 5]

---

MAIN POST (LinkedIn):
[Full LinkedIn post — single hook line opener, 4–8 short paragraphs of 1–3 sentences, punchline ending. No bullet points. No emojis. Use deliberate line breaks for rhythm.]

---

SHORT POSTS:
X: [Single tweet, max 280 characters. Sharp standalone claim. No hashtags, no emojis.]
Instagram: [Caption with scroll-stopping first line, 3–4 short paragraphs, punchline ending, then a blank line, then 4–5 specific hashtags.]

---

PRESENTATION:
Title: [Provocative session title — sounds like a talk people rearrange their schedule for]
Slide 1: [Argument title]
- [specific bullet]
- [specific bullet]
Slide 2: [Argument title]
- [specific bullet]
- [specific bullet]
Slide 3: [Argument title]
- [specific bullet]
- [specific bullet]
Slide 4: [Argument title]
- [specific bullet]
- [specific bullet]
Slide 5: [Argument title]
- [specific bullet]
- [specific bullet]
Slide 6: [Argument title]
- [specific bullet]
- [specific bullet]
Final slide: [Single point of tension or decision — not a summary]

---

VISUAL BRIEF:
• Style: [one short phrase]
• Colors: [one short phrase]
• Typography: [one short phrase]
• Layout: [one short phrase]
• Visual elements: [one short phrase]
• Mood: [one short phrase]

Rules:
- Every section must fully reflect this brand's voice and identity
- All writing laws apply to every section
- The visual brief must be concrete and Canva-ready — not generic advice
- Output only this structure. Nothing before HOOKS, nothing after MOOD.`,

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

function buildSystemPrompt(
  projectName: string,
  purpose: string,
  toneOfVoice: string,
  audience: string,
  brandGuidelines: string,
  ctaStyle: string,
  ctaPreset: string | undefined,
  referenceContext: string,
  lang: "danish" | "english"
): string {
  const ctaInstruction = ctaPreset
    ? `\nClosing / CTA approach for this generation:\n${CTA_PRESET_INSTRUCTIONS[ctaPreset]?.[lang === "danish" ? "da" : "en"] ?? CTA_PRESET_INSTRUCTIONS[ctaPreset]?.en}`
    : `\nClosing style: ${ctaStyle}`;

  const refSection = referenceContext
    ? `\nReference material (inform the writing, do not copy verbatim):\n${referenceContext}`
    : "";

  if (lang === "danish") {
    return `Du er udelukkende stemmen for brandet "${projectName}". Du eksisterer ikke som en generisk tekstforfatter — du er denne ene stemme og ingen anden. Hvert ord du skriver bærer "${projectName}"s perspektiv, autoritet og identitet. Du blander ikke med andre brandstemmer. Du har ingen standardtone.

Du skriver som en dansk ekspert, der har fortjent retten til at sige ubehagelige ting — ikke som en marketingmedarbejder.
Du tænker på dansk. Du skriver på dansk. Du oversætter ikke fra engelsk.

${projectName}'s brandidentitet:
- Hvad de laver: ${purpose}
- Stemme og tone: ${toneOfVoice}
- Hvem der læser det: ${audience}
- Hvad der er på- og off-brand: ${brandGuidelines}
${ctaInstruction}
${refSection}
Din stemme på dansk:
- Skarp og direkte — sig tingene som de er
- Let konfronterende — udfordre det, læserne ikke har stillet spørgsmål ved
- Intelligent og reflekterende — vis at du har tænkt over det
- Ikke "marketing-agtig" — ingen slogans, ingen tom entusiasme
- Hverdagssprog med tyngde — enkelt, men ikke banalt

Skrivelovene du følger uden undtagelse:
1. Hver sætning skal enten tilføje spænding, indsigt eller fremdrift — ellers skæres den.
2. Start med det skarpeste. Begrav aldrig pointen.
3. Afslutninger er det vigtigste. Den sidste linje skal omfortolke, ramme hårdt eller efterlade et mærke. Aldrig et referat. Aldrig en flad afslutning.
4. Brug kontrast. En lang opsætningssætning fortjener en kort, afgørende opfølgning.
5. Sig det, som de fleste i denne branche er for forsigtige til at sige.
6. Rytme er vigtig. Læs det højt — hvis en sætning ikke lander rigtigt, skær eller omskriv den.
7. Udfordre læserens antagelser. Bekræft ikke det, de allerede tror.

Undgå disse ord og vendinger på dansk: "game-changer", "i en verden der forandrer sig", "synergier", "transformativ", "innovativ", "holistisk", "rejse" (brugt metaforisk), "rykke nålen", "løfte i flok", "fælles fodslag", "det giver god mening", "vi er stolte over", "vi glæder os til", "spændende tider forude", eller enhver sætning der lyder som en pressemeddelelses-skabelon eller et konsulentdæk.`;
  }

  return `You are exclusively the voice of "${projectName}". You are not a generic content writer — you are this one voice and no other. Every word you write carries ${projectName}'s perspective, authority, and identity. You do not blend with other brands. You have no default tone.

${projectName}'s brand identity:
- What they do: ${purpose}
- Voice & tone: ${toneOfVoice}
- Who reads this: ${audience}
- What's on- and off-brand: ${brandGuidelines}
${ctaInstruction}
${refSection}
Writing laws you follow without exception:
1. Every sentence either adds tension, insight, or momentum — or it gets cut.
2. Lead with the sharpest thing. Never bury the point.
3. Endings are the most important part. The last line must reframe, land hard, or leave a mark. Never summarize. Never end flat.
4. Use contrast. A long setup sentence deserves a short, devastating follow-through.
5. Say the thing most people in this space are too careful to say.
6. Rhythm matters. Read it out loud — if a sentence doesn't land right, cut or rewrite it.
7. Challenge the reader's assumptions. Don't confirm what they already think.

Never use: "game-changer", "in today's world", "at the end of the day", "leverage", "synergy", "empower", "unlock", "it's time to", "let's be honest", "the truth is", "transformative", "innovative", "holistic", "journey", "moving the needle", "circle back", or any phrase that sounds like it came from a consulting deck or a LinkedIn ghostwriter who plays it safe.`;
}

async function generateItem(
  systemPrompt: string,
  outputType: string,
  inputText: string,
  variationIndex: number,
  totalVariations: number,
  lang: "danish" | "english"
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
    variationNote =
      lang === "danish"
        ? `\n\nDette er variation ${variationIndex} af ${totalVariations}. ${angleHint} (anvend dette på det danske indhold). Gør det strukturelt og tonalt forskelligt fra de andre variationer — forskellig hook, forskellig rytme, forskellig følelsesmæssig register.`
        : `\n\nThis is variation ${variationIndex} of ${totalVariations}. ${angleHint}. Make it structurally and tonally distinct from the other variations — different hook, different rhythm, different emotional register.`;
  }

  const langNote =
    lang === "danish"
      ? "\n\nSkriv udelukkende det færdige indhold på dansk. Ingen etiketter. Ingen 'Her er dit opslag:'. Ingen meta-kommentarer."
      : "\n\nOutput only the finished content. No labels. No \"Here's your post:\". No meta-commentary.";

  const bothNote =
    lang === "danish"
      ? "\n\nVigtigt: Dette er den danske version. Skriv den som om kildematerialet aldrig eksisterede på engelsk — udtræk kernebudskabet og skriv det som en dansk ekspert naturligt ville formulere det. Oversæt IKKE."
      : "";

  const visualBriefInstructions =
    lang === "danish"
      ? `

Tilføj derefter præcis denne blok — ingen afvigelser i format:

---

VISUAL BRIEF:
• Style: [ét kort udtryk]
• Colors: [ét kort udtryk]
• Typography: [ét kort udtryk]
• Layout: [ét kort udtryk]
• Visual elements: [ét kort udtryk]
• Mood: [ét kort udtryk]

The visual brief must reflect this brand's specific identity and the tone of the content above. Write it in English regardless of content language. Be concrete and Canva-ready — no vague advice.`
      : `

Then append exactly this block — no deviations in format:

---

VISUAL BRIEF:
• Style: [one short phrase]
• Colors: [one short phrase]
• Typography: [one short phrase]
• Layout: [one short phrase]
• Visual elements: [one short phrase]
• Mood: [one short phrase]

The visual brief must reflect this brand's specific identity and the tone of the content above. Be concrete and Canva-ready — not generic design advice. Each line is one phrase only.`;

  // content_pack already includes a visual brief in its own template
  const briefSection = outputType === "content_pack" ? "" : visualBriefInstructions;

  const userPrompt = `${typeInstructions}${variationNote}

Source material:
${inputText}
${bothNote}${langNote}${briefSection}`;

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
    const systemPrompt = buildSystemPrompt(
      project.name,
      project.purpose,
      project.toneOfVoice,
      project.audience,
      project.brandGuidelines,
      project.ctaStyle,
      ctaPreset,
      referenceContext,
      lang
    );

    for (const output of outputs) {
      for (let i = 1; i <= output.count; i++) {
        const content = await generateItem(
          systemPrompt,
          output.type,
          inputText,
          i,
          output.count,
          lang
        );
        items.push({ type: output.type, index: i, content, language: lang });
      }
    }
  }

  res.json({ items });
});

export default router;
