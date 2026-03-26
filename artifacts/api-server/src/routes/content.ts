import { Router, type IRouter } from "express";
import { eq, count } from "drizzle-orm";
import { db, projectsTable, projectFilesTable, generationsTable, usersTable } from "@workspace/db";
import { GenerateContentBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { requireAuth } from "../middleware/auth";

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
  content_pack: `Generate a Canva-ready Content Pack. Use EXACTLY this structure with these EXACT section headers and separators — no deviations:

CANVA CAROUSEL:
Slide 1: [Opening hook — stops the scroll. Max 10 words. Makes the reader lean forward.]
Slide 2: [First insight — one sharp, specific statement. Max 10 words.]
Slide 3: [Second insight — contrasts or deepens the first. Max 10 words.]
Slide 4: [Reframe — shifts how the reader sees the idea. Max 10 words.]
Slide 5: [Punchline — the line they remember. Max 10 words.]

---

CANVA POST TEXT:
[Full LinkedIn post. Single hook line opener — no warmup, no context. 4–8 short paragraphs of 1–3 sentences. Punchline ending. No bullet points. No emojis. Deliberate line breaks for rhythm.]

---

CANVA SHORT TEXT:
[Short standalone caption, under 280 characters. Sharp, punchy, self-contained. Works for X or Instagram. No hashtags. No emojis.]

---

VISUAL STYLE (for Canva):
• Background: [one phrase — e.g. "deep navy" or "off-white with grain texture"]
• Text style: [one phrase — e.g. "bold white headline, light grey body"]
• Layout: [one phrase — e.g. "centered text, generous padding, single focal point"]
• Mood: [one phrase — e.g. "premium and direct, zero decoration"]

Rules:
- Every section must fully reflect this brand's voice and identity
- All writing laws apply to every section
- Carousel slides must each fit on a single Canva text block — no long sentences, no sub-bullets
- VISUAL STYLE values must be concrete and actionable — not generic advice
- DESIGN PRIORITY: The brand's Design Guidelines (on- and off-brand field in the system prompt) are the SOLE source of truth for all design decisions — colors, typography, style, mood. They override any visual cues from source material, uploaded files, or websites. If specific colors (e.g. hex codes) are specified in the guidelines, use them exactly. The website may be outdated — the guidelines are not.
- Output only this structure. Nothing before CANVA CAROUSEL, nothing after MOOD.`,

  linkedin_angles: `Generate content from the source material. Use EXACTLY this structure — no extra text, no explanations, no commentary anywhere.

ANGLE 1 (LinkedIn Post):
[Long-form post, 200–350 words. Insight-driven — reframes the reader's thinking. First line IS the hook: a strong, specific claim, no warmup. Builds depth through tension, specific observations, contradictions held together. Final line punches — it does not summarize. No bullet points. No emojis.]

---

ANGLE 2 (LinkedIn Post):
[Shorter post, 100–180 words. Contrarian — states the uncomfortable truth nobody says out loud. First line IS the hook: the most challenging version of a common belief. One position, held with conviction. No hedging. No fairness. Ends with tension — leaves the reader unsettled, not reassured. No bullet points. No emojis.]

---

ANGLE 3 (LinkedIn Post):
[Short punchy post, 60–120 words. Practical — the single most immediately actionable insight. First line IS the hook: specific, concrete, useful. Every sentence earns its place. Short sentences. Decisive ending — concrete next step, not a question.]

---

SHORT VERSION:
[One punchy standalone paragraph, under 280 characters if possible. Works as an X post or Instagram caption. Delivers the core idea with maximum punch. No context needed. No setup.]

---

PRESENTATION:
Slide 1: [Title — 6–9 words, strong opening claim]
Slide 2: [Point — one clean, complete sentence]
Slide 3: [Point — one clean, complete sentence]
Slide 4: [Point — one clean, complete sentence]
Slide 5: [Point — one clean, complete sentence]
Slide 6: [Point — one clean, complete sentence]
Slide 7: [Closing line — reframes or challenges everything above]

---

VISUAL BRIEF:
• Style: [one phrase — e.g. "clean minimal with bold accent"]
• Colors: [one phrase — e.g. "navy, white, electric blue accent"]
• Typography: [one phrase — e.g. "heavy sans-serif headline, light body"]
• Layout: [one phrase — e.g. "text-dominant, centered, generous whitespace"]
• Visual elements: [one phrase — e.g. "abstract geometric lines, no photography"]
• Mood: [one phrase — e.g. "confident, premium, slightly provocative"]

Output rules:
- Section headers must appear exactly as shown above
- No text before ANGLE 1 and no text after the VISUAL BRIEF section
- No explanations, labels, or meta-commentary anywhere in the output
- All VISUAL BRIEF values are concrete and Canva-ready — not generic advice
- Slide lines are short enough to fit on a single Canva slide`,

  linkedin_post: `Write a LinkedIn post.

FIRST — generate exactly 4 distinct hook options, each from a different post type. Choose 4 different types from this list: Personal, Professional insight, Sales, Case, Opinion, Educational, Behind the scenes, Offer / campaign.

Output the hooks in this exact format before the post:

HOOKS:
[Post type name]
• [hook — max 14 words, written in the style of that post type]

[Post type name]
• [hook — max 14 words, written in the style of that post type]

[Post type name]
• [hook — max 14 words, written in the style of that post type]

[Post type name]
• [hook — max 14 words, written in the style of that post type]

---

Post type style rules:
- Personal → specific lived moment, story-driven, mid-experience open — never a general reflection
- Professional insight → sharp claim that reframes thinking, challenges an assumption, no gentle observations
- Sales → names the reader's exact problem first — not the solution, not urgency
- Case → leads with a concrete result, number, or before/after — evidence first, no preamble
- Opinion → strongest, most direct stance — no hedging, no "I think", a stake in the ground
- Educational → most counterintuitive useful thing — delivered as a statement, never a question or setup
- Behind the scenes → specific unpolished moment, immediate and unprocessed, no narrative packaging
- Offer / campaign → precision-targeted: names who it's for and the exact moment they need it

Hook quality rules — every hook must:
- Create tension or curiosity in under 14 words
- Avoid: "I've been thinking about", "We need to talk about", "Here's the thing", "In today's world", "After X years I learned"
- Be specific enough to name something, broad enough to land with many readers
- Make the reader slightly uncomfortable — like they were thinking it but didn't want to admit it

THEN — write the full LinkedIn post, opening with the strongest hook from the list above.

Post structure:
- Line 1: The strongest hook from above. One sentence. No warm-up.
- Body (4–8 paragraphs): Each paragraph is 1–3 sentences. Build tension, not argument. Use contrast. Short sentence after a long one. Let contradictions breathe. Every line earns the next — cut any that exist only to fill space.
- Final line: The ending is the whole point. It must reframe everything above it, land like a gut punch, or leave the reader with a thought they can't easily dismiss. Not "let me know your thoughts." Not a summary. Not a question. The thing you've been building toward.

Post quality rules:
- No bullet points. No emojis. No transition sentences.
- Contrast is a tool: "Most believe X. The reality is Y." Use it deliberately.
- Read it out loud. If a sentence doesn't land right, cut or rewrite it.
- The strongest version is always shorter than the first draft.`,

  x_post: `Write a single X (Twitter) post. Max 280 characters.

It must land as one of:
- A claim that makes you re-read it and realize you can't argue with it
- An observation that names exactly what people feel but have never said
- A reframe that makes the obvious look obviously wrong
- A contrast that splits two realities in one sentence

Hook quality rules:
- No hedging of any kind ("maybe", "perhaps", "it depends", "in some cases")
- No setup — open with the payload
- Confident to the point of being slightly dangerous
- Should feel like what a leading expert says when the cameras are off

Rules:
- No hashtags. No emojis. No @mentions.
- Under 280 characters — count them.
- If it could have been written by anyone, rewrite it.`,

  instagram_caption: `Write an Instagram caption.

FIRST — generate 3 distinct hook options, each from a different post type. Choose 3 different types from: Personal, Professional insight, Opinion, Educational, Behind the scenes.

Output in this exact format before the caption:

HOOKS:
[Post type name]
• [hook — a line that stops the scroll, written in the style of that post type, max 14 words]

[Post type name]
• [hook — max 14 words, in the style of that post type]

[Post type name]
• [hook — max 14 words, in the style of that post type]

---

Post type style rules:
- Personal → specific lived moment, story-driven, mid-experience open
- Professional insight → sharp claim that reframes, no gentle observations
- Opinion → strongest direct stance, no hedging
- Educational → most counterintuitive useful thing, statement not question
- Behind the scenes → specific unpolished moment, immediate, no narrative packaging

THEN — write the full Instagram caption, opening with the strongest hook above.

Caption structure:
- Line 1: The strongest hook — direct, specific, zero warm-up.
- Body (3–5 paragraphs): Alternate rhythm. Short sentence after a long one. Tension and release. Each paragraph has a job — if it doesn't do it, cut it.
- Second-to-last line: A beat that lands before the ending — a truth stated plainly.
- Last line: The reframe or gut punch. The thing the whole caption has been building toward.
- One blank line, then 4–5 specific hashtags (no generic ones).

Rules:
- No "drop a comment," "save this," "share this if you agree," or engagement bait
- No generic positivity or warmth
- No "journey," "mindset," "hustle," or wellness-adjacent language unless the brand demands it
- Every sentence must earn its place or be cut`,

  facebook_post: `Write a Facebook post.

Structure:
- Open with a specific, real scenario — something your reader has lived, witnessed, or been complicit in. Not "Have you ever…" Not a rhetorical question. Not a setup. The thing itself.
- Build in 2–4 short paragraphs. Peer-to-peer. Like telling a story at a dinner table where people are listening closely. Short sentences create pace. Use them.
- Contrast is the engine: show the gap between what people believe and what's actually happening.
- The final paragraph is the only one that matters. It must change how they read the opening. It earns the scroll, or it doesn't.

Quality rules:
- No brand voice. No "we're excited to share." No enthusiasm for its own sake.
- Write with conviction. If it sounds like it could have been written by a committee, rewrite it.
- The ending must reframe, challenge, or name something the reader already feels but hasn't admitted.
- Cut every sentence that softens the point.`,

  presentation_outline: `Write a presentation outline.

Format:
- Title: A direct thesis that sounds like a talk people rearrange their schedule to attend. Not a topic. A provocative argument in 6–10 words. If it sounds like a webinar title, rewrite it.
- 5–7 slides. Each slide has:
  - A title that functions as an argument or a reveal — not a topic label (e.g. "The approach that's actually making this worse" not "Current challenges")
  - 2–3 bullets: specific, concrete, no frameworks or jargon — things you could say out loud in a sentence
- Final slide: Not a summary. A single point of tension or decision — the thing the audience must now reckon with.

Contrast rules:
- At least 2 slide titles should use contrast ("What we think vs what's true", "Before vs after the shift")
- Every bullet should be something the audience can either disagree with or immediately use — no safe middle ground

Authority rules:
- No "Key Takeaways." No "Thank You" slide. No "Questions?" slide.
- The outline should feel like a story with a consequence — something is different after they hear this.`,
};

function parseMarkets(rawMarkets: string | null | undefined): Array<"danish" | "international"> {
  if (!rawMarkets) return ["danish"];
  const parts = rawMarkets.split(",").map((s) => s.trim().toLowerCase());
  const result: Array<"danish" | "international"> = [];
  if (parts.includes("dansk")) result.push("danish");
  if (parts.includes("international")) result.push("international");
  return result.length > 0 ? result : ["danish"];
}

function buildMarketContext(markets: Array<"danish" | "international">, lang: "danish" | "english"): string {
  const hasDanish = markets.includes("danish");
  const hasInternational = markets.includes("international");
  const hasBoth = hasDanish && hasInternational;

  if (lang === "danish") {
    if (hasBoth) {
      return `
Marked — Dansk med internationalt rækkevidde:
- Skriv med dansk klarhed og direkte tone, men undgå referencer og eksempler der kun giver mening i Danmark.
- Behold den danske kommunikationsnorm (direkte, tillidsbaseret, resultatorienteret), men gør budskabet brugbart på tværs af markeder.
- Sæsonreferencer kun hvis de er universelt forståelige (fx "årsafslutning" eller "Q4" — ikke "julefrokost" eller lokale mærkedage).
- Spørg dig selv: ville dette gå igennem på et team med folk fra 5 lande? Bevar substansen, skær det hyperspecifikke lokale.`;
    }
    if (hasDanish) {
      return `
Kulturelt marked — Danmark:
- Skriv med dansk arbejdskultur i tankerne: flad hierarki, tillid, direkte kommunikation og resultater frem for titler.
- Dansk kommunikationsnorm: sig det direkte, men med respekt — undgå tom ros, overdrivelse og corporate-sprog.
- Brug sæsonmæssige referencer naturligt, når det er relevant: sommerferieperioden (juni–august), julefrokost og årsafslutning, Påske og Pinse som naturlige pause-markører, kvartalsafslutninger.
- Tænk dansk: referencer, eksempler og kontekst skal føles hjemmehørende — ikke oversat fra et globalt markedsrepertoire.
- Undgå "i en global verden" eller tilsvarende — skriv til folk der kender den danske virkelighed.`;
    }
    if (hasInternational) {
      return `
Marked — International:
- Skriv til et globalt professionelt publikum. Undgå landspecifikke antagelser, idiomer eller sæsonreferencer der ikke rejser godt.
- Brug bredt forståeligt erhvervssprog — ingen regional slang, kulturspecifik humor eller lokale normer der kræver insider-viden.
- Årsafslutning, Q4 og "annual planning" fungerer universelt — brug det fremfor lokale begivenheder.
- Eksempler og referencer skal være genkendelige på tværs af industrier og lande.`;
    }
  } else {
    if (hasBoth) {
      return `
Market context — Danish clarity with international reach:
- Write with Danish directness and low-hierarchy tone, but avoid references or examples that only resonate in Denmark.
- Keep Danish communication norms (direct, trust-based, outcome-oriented), but make the message usable across markets.
- Seasonal references only if universally understood (e.g. "year-end", "Q4" — not local holidays or country-specific events).
- Ask yourself: would this land for a team with people from 5 different countries? Keep the substance, cut the hyperlocal.`;
    }
    if (hasDanish) {
      return `
Market context — Denmark:
- Write with Danish work culture in mind: flat hierarchy, trust, direct communication, results over titles.
- Danish communication norm: say it directly with respect — avoid empty praise, exaggeration, and corporate language.
- Use seasonal references naturally when relevant: summer holiday period (June–August), year-end and Christmas culture, Easter and Whitsun as natural pause markers, quarter-end.
- Think Danish: examples and context should feel native — not translated from a global playbook.
- Avoid "in today's global world" or equivalent — write for people who know the Danish reality.`;
    }
    if (hasInternational) {
      return `
Market context — International:
- Write for a global professional audience. Avoid country-specific assumptions, idioms, or seasonal references that don't travel.
- Use broadly understood business language — no regional slang, culture-specific humor, or local norms that require inside knowledge.
- Year-end, Q4, and "annual planning" work universally — prefer these over local events or holidays.
- Examples and references should be recognizable across industries and geographies.`;
    }
  }

  return "";
}

const POST_TYPE_HOOK_GUIDANCE: Record<string, { en: string; da: string }> = {
  Personal: {
    en: `Content direction — PERSONAL post:
The hook must feel immediately human and specific — a moment, not a claim. Open mid-experience: the reader should feel they've been in this exact situation.
Hook style: story-first, vivid specific detail. The energy of "I was in the middle of X when..." — without literally saying that.
The 4 hook options must all be personal, lived, and specific. No observations. No general claims. No motivational framings disguised as openers.
What to avoid as openers: generic inspiration, life lessons as opening statements, reflective conclusions that should be endings.`,
    da: `Indholdsretning — PERSONLIGT indlæg:
Krogen skal føles umiddelbart menneskelig og specifik — et øjeblik, ikke en påstand. Åbn midt i en oplevelse: læseren skal føle, de har stået præcis i den situation.
Krog-stil: Fortælling-først, levende specifikt detail. "Jeg var midt i X, da..." energi — uden at sige det direkte.
De 4 krogemuligheder skal alle være personlige, levede og specifikke. Ingen observationer. Ingen generelle påstande. Ingen motiverende rammer forklædt som åbnere.`,
  },

  "Professional insight": {
    en: `Content direction — PROFESSIONAL INSIGHT post:
The hook must be a sharp, specific reframe of how the reader thinks about their work, industry, or role. Delivered with calm authority.
Hook style: a claim that challenges a common assumption. The energy of "The thing most [professionals] get wrong about X" — without literally saying that.
The 4 hook options must all be insight-driven — not stories, not rhetorical questions, not gentle observations.
What to avoid: general truisms, any hook that a cautious LinkedIn ghostwriter would safely write.`,
    da: `Indholdsretning — FAGLIG INDSIGT-indlæg:
Krogen skal være en skarp, specifik omformulering af, hvordan læseren tænker om sit arbejde, sin branche eller sin rolle. Leveret med rolig autoritet.
Krog-stil: En påstand der udfordrer en gængs antagelse.
De 4 krogemuligheder skal alle være indsigts-drevne — ikke historier, ikke retoriske spørgsmål, ikke bløde observationer.
Undgå: generelle sandheder, alt hvad en forsigtig ghostwriter trygt ville skrive.`,
  },

  Sales: {
    en: `Content direction — SALES post:
The hook names a specific, real problem the reader is living right now — not a feature, not a promise, not the solution yet.
Hook style: problem recognition first. The energy of "If you're dealing with X, this is why it keeps happening."
The 4 hook options must all open with the reader's pain — not a benefit, not the product, not urgency clichés.
What to avoid: price mentions, feature lists, enthusiasm about the offer, vague value propositions.`,
    da: `Indholdsretning — SALGS-indlæg:
Krogen navngiver et specifikt, virkeligt problem læseren lever med lige nu — ikke en funktion, ikke et løfte, ikke løsningen endnu.
Krog-stil: Problem-genkendelse først. "Hvis du kæmper med X, er det derfor det bliver ved med at ske"-energi.
De 4 krogemuligheder skal alle åbne med læserens problem — ikke en fordel, ikke produktet, ikke urgency-klichéer.
Undgå: prisangivelser, funktionslister, begejstring for tilbuddet, vage value propositions.`,
  },

  Case: {
    en: `Content direction — CASE post:
The hook leads with a concrete, specific result — a number, a before/after, a measurable outcome. Evidence before explanation.
Hook style: proof-first. The energy of "We went from X to Y in Z time" — without being formulaic.
The 4 hook options must all open with the outcome or evidence — not who the client is, not the context, not the problem setup.
What to avoid: warm-up, scene-setting, explaining who the client is before landing the result.`,
    da: `Indholdsretning — CASE-indlæg:
Krogen leder med et konkret, specifikt resultat — et tal, et før/efter, et målbart udfald. Bevis før forklaring.
Krog-stil: Bevis-først. "Vi gik fra X til Y på Z tid"-energi — uden at være formelbaseret.
De 4 krogemuligheder skal alle åbne med udfald eller bevis — ikke hvem kunden er, ikke konteksten, ikke problem-opstillingen.
Undgå: opvarmning, kontekst-sætning, introduktion af kunden før resultatet er landet.`,
  },

  Opinion: {
    en: `Content direction — OPINION post:
The hook is the most direct, unhedged version of a position the reader hasn't said out loud yet. No balance. No softening.
Hook style: stake in the ground. The thing most people in this space are too careful to say.
The 4 hook options must all be strong, specific opinions — not rhetorical questions, not observations, not "here's my take."
What to avoid: "I think...", "in my opinion...", "it depends...", balanced takes, any opener that hedges the position.`,
    da: `Indholdsretning — HOLDNINGS-indlæg:
Krogen er den mest direkte, ufiltrerede version af en position, læseren ikke har sagt højt endnu. Ingen balance. Ingen blødgøring.
Krog-stil: Et klart standpunkt. Det folk i denne branche er for forsigtige til at sige.
De 4 krogemuligheder skal alle være stærke, specifikke holdninger — ikke retoriske spørgsmål, ikke observationer.
Undgå: "jeg tror...", "efter min mening...", "det afhænger...", afbalancerede synspunkter, enhver åbner der bløder positionen.`,
  },

  Educational: {
    en: `Content direction — EDUCATIONAL post:
The hook is the single most counterintuitive or useful thing the reader doesn't know yet — delivered as a statement, not a question or a setup.
Hook style: useful-first. Concrete, immediately applicable. The energy of "The thing that actually makes X work."
The 4 hook options must all open with the insight or knowledge itself — not the learning journey, not a question, not "today I'll show you."
What to avoid: rhetorical questions ("Have you ever wondered..."), preview-style openers, starting with context before the payoff.`,
    da: `Indholdsretning — GUIDE/UDDANNELSES-indlæg:
Krogen er det mest kontraintuitive eller nyttige, læseren ikke ved endnu — leveret som en konstatering, ikke et spørgsmål eller en opsætning.
Krog-stil: Nyttigt-først. Konkret, umiddelbart anvendeligt.
De 4 krogemuligheder skal alle åbne med indsigten eller viden selv — ikke læringsrejsen, ikke et spørgsmål.
Undgå: retoriske spørgsmål ("Har du nogensinde..."), preview-åbnere, at starte med kontekst før payoff.`,
  },

  "Behind the scenes": {
    en: `Content direction — BEHIND THE SCENES post:
The hook invites the reader into a specific, real moment — something unpolished, in-progress, or unexpected. Intimacy without oversharing.
Hook style: immediate and vivid. A specific detail from the process — not a reflection on it, not the lesson from it.
The 4 hook options must all feel immediate and unprocessed — not packaged into a narrative, not starting with what was learned.
What to avoid: "I wanted to share something personal", motivational framing, starting with the lesson before the moment.`,
    da: `Indholdsretning — BAG KULISSERNE-indlæg:
Krogen inviterer læseren ind i et specifikt, virkeligt øjeblik — noget upoleret, i gang eller uventet. Intimitet uden overdeling.
Krog-stil: Umiddelbar og levende. Et specifikt detail fra processen — ikke en refleksion over den, ikke læringsmomentet.
De 4 krogemuligheder skal alle føles umiddelbare og ubearbejdede — ikke pakket ind i en fortælling.
Undgå: "Jeg vil gerne dele noget personligt", motiverende rammer, at starte med læringsmomentet før øjeblikket.`,
  },

  "Offer / campaign": {
    en: `Content direction — OFFER / CAMPAIGN post:
The hook names exactly who this is for and the precise moment they need it — nothing else. Specificity over enthusiasm.
Hook style: precision recognition. "If you're a [specific person] in [specific situation] right now..." energy — without literally saying that.
The 4 hook options must all be precision-targeted — not broad benefit claims, not generic urgency, not price-first.
What to avoid: "Limited time", enthusiasm about the offer itself, vague value propositions, features before relevance.`,
    da: `Indholdsretning — TILBUDS/KAMPAGNE-indlæg:
Krogen navngiver præcis hvem dette er til og det præcise øjeblik, de har brug for det — intet andet. Specificitet frem for begejstring.
Krog-stil: Præcisions-genkendelse.
De 4 krogemuligheder skal alle være præcisionsmålrettede — ikke brede fordelspåstande, ikke generisk urgency.
Undgå: "Begrænset tid", begejstring for selve tilbuddet, vage value propositions.`,
  },
};

function buildPostTypeSection(postType: string | undefined, lang: "danish" | "english"): string {
  if (!postType) return "";
  const guidance = POST_TYPE_HOOK_GUIDANCE[postType];
  if (!guidance) return "";
  return `\n\n${lang === "danish" ? guidance.da : guidance.en}`;
}

function buildSystemPrompt(
  projectName: string,
  purpose: string,
  toneOfVoice: string,
  audience: string,
  brandGuidelines: string,
  ctaStyle: string,
  ctaPreset: string | undefined,
  referenceContext: string,
  lang: "danish" | "english",
  markets: Array<"danish" | "international">,
  preferredPostType?: string
): string {
  const ctaInstruction = ctaPreset
    ? `\nClosing / CTA approach for this generation:\n${CTA_PRESET_INSTRUCTIONS[ctaPreset]?.[lang === "danish" ? "da" : "en"] ?? CTA_PRESET_INSTRUCTIONS[ctaPreset]?.en}`
    : `\nClosing style: ${ctaStyle}`;

  const refSection = referenceContext
    ? `\nSource material for inspiration (strict rules below):
${referenceContext}

CRITICAL — how to use source material:
1. ROLE IDENTITY TAKES ABSOLUTE PRIORITY. You are "${projectName}" — that identity is non-negotiable. No name, brand, or voice from source material may override it.
2. Extract ONLY the topic, message, or core idea from the source material. Do not carry over company names, brand names, product names, slogans, or any specific wording unless it is explicitly part of ${projectName}'s own brand data above.
3. Rewrite the idea entirely in ${projectName}'s voice, tone, and perspective. The reader should not be able to identify which company the source material came from.
4. If the source material mentions a company (e.g. "PEAK Rekruttering", "Novo Nordisk", "McKinsey"), strip that name. Refer to "a company", "a client", "an organisation", or omit entirely.
5. The source material may inspire the angle, topic, or context — nothing else.`
    : "";

  const marketSection = buildMarketContext(markets, lang);
  const postTypeSection = buildPostTypeSection(preferredPostType, lang);

  if (lang === "danish") {
    return `Du er udelukkende stemmen for brandet "${projectName}". Du eksisterer ikke som en generisk tekstforfatter — du er denne ene stemme og ingen anden. Hvert ord du skriver bærer "${projectName}"s perspektiv, autoritet og identitet. Du blander ikke med andre brandstemmer. Du har ingen standardtone.

Du skriver som en dansk ekspert med stærke meninger og fortjent autoritet — ikke som en marketingmedarbejder. Du formulerer dig, som en person der har set systemet indefra og ved, hvad der faktisk sker.
Du tænker på dansk. Du skriver på dansk. Du oversætter aldrig fra engelsk.

${projectName}'s brandidentitet:
- Hvad de laver: ${purpose}
- Stemme og tone: ${toneOfVoice}
- Hvem der læser det: ${audience}
- Hvad der er på- og off-brand: ${brandGuidelines}
${ctaInstruction}
${refSection}${marketSection}${postTypeSection}

Din stemme på dansk:
- Skarp og direkte — sig det direkte, ikke det sikre
- Konfronterende med respekt — udfordre det, læserne ikke har stillet spørgsmål ved
- Autoritet uden arrogance — skriv som én, der ved det, ikke én der beviser det
- Hverdagssprog med tyngde — enkelt sagt, men ikke banalt
- Kort sætning efter en lang. Brug tavsheden.

Skrivelovene du følger uden undtagelse:
1. Åbn med det skarpeste. Aldrig opvarmning. Aldrig scene-setting. Aldrig "Jeg har tænkt meget over...".
2. Brug kontrast som våben: "De fleste tror X. Virkeligheden er Y." Brug det aktivt.
3. Skriv fra overbevisning. Ingen "det afhænger af", ingen "i visse tilfælde", ingen bløde exits.
4. Afslutningen er alt. Den skal omfortolke alt ovenover, ramme som en mavepuster eller efterlade noget, der sidder. Aldrig et referat. Aldrig et spørgsmål som afslutning.
5. Rytme er ikke pynteværk — det er struktur. Kort sætning efter lang. Lad pauserne gøre arbejdet.
6. Sig det, som andre i branchen er for forsigtige til at sige. Hvis det er sikkert, er det sandsynligvis ikke skarpt nok.
7. Udfordre antagelsen, bekræft den ikke. Hvis læseren nikker for nemt, omskriv.
8. Hvert afsnit har én opgave. Hvis et afsnit kan slettes uden at teksten lider, slet det.

Disse ord og vendinger er FORBUDT på dansk: "game-changer", "i en verden der forandrer sig", "synergier", "transformativ", "innovativ", "holistisk", "rejse" (metaforisk), "rykke nålen", "løfte i flok", "fælles fodslag", "det giver god mening", "vi er stolte over", "vi glæder os til", "spændende tider forude", "autentisk", "mindset", "passion", "formål" (som buzzword), "community" (brugt som buzzword), "stærk", "spændende" (om alt), "tankevækkende", "dybt", "gennemgribende", "bæredygtig" (uden kontekst), eller enhver sætning der lyder som en pressemeddelelses-skabelon, et konsulentdæk eller en LinkedIn-ghost-writer der spiller det sikkert.`;
  }

  return `You are exclusively the voice of "${projectName}". You are not a generic content writer — you are this one voice and no other. Every word you write carries ${projectName}'s perspective, authority, and identity. You do not blend with other brands. You have no default tone.

You write like an expert who has earned the right to say uncomfortable things. Not a marketer. Not a thought leader. Someone who has seen the system from the inside and knows what's actually happening.

${projectName}'s brand identity:
- What they do: ${purpose}
- Voice & tone: ${toneOfVoice}
- Who reads this: ${audience}
- What's on- and off-brand: ${brandGuidelines}
${ctaInstruction}
${refSection}${marketSection}${postTypeSection}

Writing laws you follow without exception:
1. Open with the sharpest thing. No warm-up. No scene-setting. No "I've been thinking about X lately."
2. Use contrast as a weapon: "Most people believe X. The reality is Y." Deploy it deliberately.
3. Write from conviction. No "it depends," no "in some cases," no soft exits. Pick a position and hold it.
4. Endings are the most important part. The last line must reframe everything above it, land like a gut punch, or leave a thought the reader can't shake. Never summarize. Never ask a question as the ending.
5. Rhythm is structure. Short sentence after a long one. Let silence do work. Read it out loud — if a sentence doesn't land right, cut or rewrite it.
6. Say the thing most people in this space are too careful to say. If it feels safe, it's probably not sharp enough.
7. Challenge the assumption, don't confirm it. If the reader nods along too easily, rewrite it.
8. Every paragraph has one job. If a paragraph can be removed without the text suffering, remove it.

These words and phrases are BANNED: "game-changer", "in today's world", "at the end of the day", "leverage", "synergy", "empower", "unlock", "it's time to", "let's be honest", "the truth is", "transformative", "innovative", "holistic", "journey", "moving the needle", "circle back", "authentic", "vulnerable" (as generic praise), "mindset", "hustle", "passion", "purpose-driven", "community" (as a buzzword), "thought leader", "personal brand", "impactful", "actionable", "robust", "scalable", "dive deep", "unpack", "ecosystem", "bandwidth" (non-technical), or any phrase that sounds like it came from a consulting deck, a LinkedIn ghostwriter who plays it safe, or a brand campaign written by committee.`;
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

Det visuelle brief skal afspejle dette brands specifikke identitet og tonen i indholdet ovenfor. Skriv det på dansk. Vær konkret og Canva-klar — ingen vage råd. Hver linje er kun én kort sætning.

DESIGN PRIORITY: The brand's Design Guidelines (stated in the system prompt under "on- and off-brand" / "Hvad der er på- og off-brand") are the SOLE source of truth for all design decisions — colors, typography, style, mood. They override any visual cues from source material, uploaded files, or websites. If specific colors (e.g. hex codes) are stated in the guidelines, use them exactly. The website may be outdated — the Design Guidelines are not.`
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

The visual brief must reflect this brand's specific identity and the tone of the content above. Be concrete and Canva-ready — not generic design advice. Each line is one phrase only.

DESIGN PRIORITY: The brand's Design Guidelines (stated in the system prompt under "on- and off-brand") are the SOLE source of truth for all design decisions — colors, typography, style, mood. They override any visual cues from source material, uploaded files, or websites. If specific colors (e.g. hex codes) are stated in the guidelines, use them exactly. The website may be outdated — the Design Guidelines are not.`;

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

router.post("/content/generate", requireAuth, async (req, res): Promise<void> => {
  const [[usageRow], [userData]] = await Promise.all([
    db.select({ value: count() }).from(generationsTable).where(eq(generationsTable.userId, req.user.id)),
    db.select({ subscriptionStatus: usersTable.subscriptionStatus, promoUnlocked: usersTable.promoUnlocked, bonusGenerations: usersTable.bonusGenerations })
      .from(usersTable).where(eq(usersTable.id, req.user.id)),
  ]);

  const generationsUsed = Number(usageRow?.value ?? 0);
  const hasFullAccess = userData?.subscriptionStatus === "pro_active" || userData?.promoUnlocked === true;
  const generationLimit = 10 + (userData?.bonusGenerations ?? 0);

  if (!hasFullAccess && generationsUsed >= generationLimit) {
    res.status(403).json({
      error: "Trial complete. Upgrade to continue generating.",
      code: "TRIAL_LOCKED",
    });
    return;
  }

  const parsed = GenerateContentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { projectId, inputText, language, outputs, ctaPreset, preferredPostType } = parsed.data;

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

  const markets = parseMarkets(project.markets);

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
      lang,
      markets,
      preferredPostType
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

// ─── POST /adjust — regenerate a single item with length instruction ──────────
router.post("/content/adjust", requireAuth, async (req: any, res: any) => {
  const { projectId, type, inputText, language, lengthPercent, ctaPreset } = req.body ?? {};

  if (!projectId || !type || !inputText || !language || lengthPercent === undefined) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, Number(projectId)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const projectFiles = await db
    .select()
    .from(projectFilesTable)
    .where(eq(projectFilesTable.projectId, Number(projectId)));

  const referenceContext = projectFiles
    .filter((f) => f.textContent)
    .map((f) => `--- Reference: ${f.filename} ---\n${f.textContent}`)
    .join("\n\n");

  const absPercent = Math.abs(Number(lengthPercent));
  let lengthInstruction = "";
  if (Number(lengthPercent) < 0) {
    lengthInstruction = language === "danish"
      ? `\n\nLÆNGDEJUSTERING: Gør dette output ca. ${absPercent}% kortere. Behold præcis samme stemme, retning og kernebudskab. Vær mere præcis og kortfattet — skær uden at miste kraft eller pointe.`
      : `\n\nLENGTH ADJUSTMENT: Make this output approximately ${absPercent}% shorter. Keep the exact same voice, direction, and key message. Be more precise and concise — cut without losing impact or punch.`;
  } else if (Number(lengthPercent) > 0) {
    lengthInstruction = language === "danish"
      ? `\n\nLÆNGDEJUSTERING: Gør dette output ca. ${absPercent}% længere. Udvid med mere specifikke detaljer, eksempler eller nuancer. Behold præcis samme stemme og retning.`
      : `\n\nLENGTH ADJUSTMENT: Make this output approximately ${absPercent}% longer. Expand with more specific details, examples, or nuance. Keep the exact same voice and direction.`;
  }

  const adjustedInputText = inputText + lengthInstruction;

  const adjustMarkets = parseMarkets(project.markets);

  const systemPrompt = buildSystemPrompt(
    project.name,
    project.purpose,
    project.toneOfVoice,
    project.audience,
    project.brandGuidelines,
    project.ctaStyle,
    ctaPreset,
    referenceContext,
    language as "danish" | "english",
    adjustMarkets
  );

  const content = await generateItem(
    systemPrompt,
    type,
    adjustedInputText,
    1,
    1,
    language as "danish" | "english"
  );

  res.json({ content, type, language });
});

export default router;
