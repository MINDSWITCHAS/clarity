import { Router, type IRouter } from "express";
import { eq, and, count, desc } from "drizzle-orm";
import { db, projectsTable, projectFilesTable, generationsTable, usersTable, appSettingsTable } from "@workspace/db";
import { GenerateContentBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  buildMarketIntelligencePromptSection,
  buildSuggestTopicSeeds,
  nowInCopenhagen,
  DANISH_TONE_RULES,
} from "@workspace/market-intelligence";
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

function getOutputTypeInstructions(lang: "danish" | "english"): Record<string, string> {
  if (lang === "danish") {
    return {
      content_pack: `Generér en Canva-klar indholdspakke. Brug PRÆCIS denne struktur med disse PRÆCISE sektionsoverskrifter og separatorer — ingen afvigelser:

CANVA KARRUSEL:
Dias 1: [Åbningshook — stopper scrollet. Maks 10 ord. Får læseren til at læne sig frem.]
Dias 2: [Første indsigt — én skarp, specifik påstand. Maks 10 ord.]
Dias 3: [Anden indsigt — kontrasterer eller uddyber den første. Maks 10 ord.]
Dias 4: [Reframing — ændrer hvordan læseren ser idéen. Maks 10 ord.]
Dias 5: [Punchline — den linje de husker. Maks 10 ord.]

---

CANVA INDLÆGSTEKST:
[Fuldt LinkedIn-opslag. Enkelt hook-linje som åbner — ingen opvarmning, ingen kontekst. 4–8 korte afsnit med 1–3 sætninger. Punchline-afslutning. Ingen punktopstillinger. Ingen emojis. Bevidste linjeskift for rytme.]

---

CANVA KORT TEKST:
[Kort selvstændig tekst, under 280 tegn. Skarp, punchig, selvstændig. Fungerer til X. Ingen hashtags. Ingen emojis.]

---

VISUEL STIL (til Canva):
• Baggrund: [ét udtryk — f.eks. "mørk navy" eller "offwhite med korntekstur"]
• Tekststil: [ét udtryk — f.eks. "fed hvid overskrift, lys grå brødtekst"]
• Layout: [ét udtryk — f.eks. "centreret tekst, generøs afstand, ét fokuspunkt"]
• Stemning: [ét udtryk — f.eks. "premium og direkte, ingen dekoration"]

Regler:
- Hver sektion skal fuldt afspejle dette brands stemme og identitet
- Alle skrivelove gælder for hver sektion
- Karruseldias skal passe på én enkelt Canva-tekstblok — ingen lange sætninger, ingen underpunkter
- VISUEL STIL-værdier skal være konkrete og handlingsrettede — ikke generiske råd
- DESIGNPRIORITET: Brandets designretningslinjer (on- og off-brand-feltet i systemprompt) er den ENESTE sandhedskilde for alle designbeslutninger — farver, typografi, stil, stemning. De overskriver alle visuelle cues fra kildemateriale, uploadede filer eller websites. Hvis specifikke farver (f.eks. hex-koder) er angivet i retningslinjerne, brug dem præcist. Websitet kan være forældet — retningslinjerne er det ikke.
- Output kun denne struktur. Intet før CANVA KARRUSEL, intet efter STEMNING.`,

      linkedin_angles: `Generér indhold fra kildematerialet. Brug PRÆCIS denne struktur — ingen ekstra tekst, ingen forklaringer, ingen kommentarer.

VINKEL 1 (LinkedIn-indlæg):
[Langt indlæg, 200–350 ord. Indsigt-drevet — reframer læserens tænkning. Første linje ER hooket: en stærk, specifik påstand, ingen opvarmning. Bygger dybde gennem spænding, specifikke observationer, modsætninger holdt sammen. Sidste linje rammer — den opsummerer ikke. Ingen punktopstillinger. Ingen emojis.]

---

VINKEL 2 (LinkedIn-indlæg):
[Kortere indlæg, 100–180 ord. Kontroversielt — siger den ubehagelige sandhed, ingen siger højt. Første linje ER hooket: den mest udfordrende version af en almen overbevisning. Én position, holdt med overbevisning. Ingen hensyn. Ingen fairness. Slutter med spænding — efterlader læseren urolig, ikke beroliget. Ingen punktopstillinger. Ingen emojis.]

---

VINKEL 3 (LinkedIn-indlæg):
[Kort, punchigt indlæg, 60–120 ord. Praktisk — den mest umiddelbart handlingsrettede indsigt. Første linje ER hooket: specifikt, konkret, brugbart. Hver sætning fortjener sin plads. Korte sætninger. Beslutsom afslutning — konkret næste skridt, ikke et spørgsmål.]

---

KORT VERSION:
[Ét punchigt selvstændigt afsnit, under 280 tegn hvis muligt. Fungerer som X-opslag. Leverer kerneidéen med maksimal kraft. Ingen kontekst nødvendig. Ingen setup.]

---

PRÆSENTATION:
Dias 1: [Titel — 6–9 ord, stærk åbningspåstand]
Dias 2: [Pointe — én ren, komplet sætning]
Dias 3: [Pointe — én ren, komplet sætning]
Dias 4: [Pointe — én ren, komplet sætning]
Dias 5: [Pointe — én ren, komplet sætning]
Dias 6: [Pointe — én ren, komplet sætning]
Dias 7: [Afsluttende linje — reframer eller udfordrer alt ovenfor]

---

VISUEL BRIEF:
• Stil: [ét udtryk — f.eks. "rent minimalistisk med fed accent"]
• Farver: [ét udtryk — f.eks. "navy, hvid, elektrisk blå accent"]
• Typografi: [ét udtryk — f.eks. "tung sans-serif overskrift, let brødtekst"]
• Layout: [ét udtryk — f.eks. "tekst-domineret, centreret, generøst whitespace"]
• Visuelle elementer: [ét udtryk — f.eks. "abstrakte geometriske linjer, ingen fotografi"]
• Stemning: [ét udtryk — f.eks. "selvsikker, premium, let provokerende"]

Outputregler:
- Sektionsoverskrifter skal stå præcis som vist ovenfor
- Ingen tekst før VINKEL 1 og ingen tekst efter VISUEL BRIEF-sektionen
- Ingen forklaringer, etiketter eller meta-kommentarer noget sted i outputtet
- Alle VISUEL BRIEF-værdier er konkrete og Canva-klare — ikke generiske råd
- Dias-linjer skal være korte nok til at passe på ét enkelt Canva-dias`,

      linkedin_post: `Skriv et LinkedIn-opslag.

FØRST — generér præcis 4 forskellige hook-muligheder, hver fra en forskellig indlægstype. Vælg 4 forskellige typer fra denne liste: Personlig, Faglig indsigt, Salg, Case, Holdning, Uddannende, Bag kulisserne, Tilbud / kampagne.

Output hooks i dette præcise format før indlægget:

HOOKS:
[Indlægstype-navn]
• [hook — maks 14 ord, skrevet i den pågældende indlægstypes stil]

[Indlægstype-navn]
• [hook — maks 14 ord, skrevet i den pågældende indlægstypes stil]

[Indlægstype-navn]
• [hook — maks 14 ord, skrevet i den pågældende indlægstypes stil]

[Indlægstype-navn]
• [hook — maks 14 ord, skrevet i den pågældende indlægstypes stil]

---

Indlægstype-stilregler:
- Personlig → specifikt oplevet øjeblik, historiedrevet, midt-i-oplevelsen åben — aldrig en generel refleksion
- Faglig indsigt → skarp påstand der reframer tænkning, udfordrer en antagelse, ingen bløde observationer
- Salg → nævner læserens præcise problem først — ikke løsningen, ikke urgency
- Case → leder med et konkret resultat, tal eller før/efter — evidens først, ingen indledning
- Holdning → stærkeste, mest direkte holdning — ingen forbehold, ingen "jeg tror", en pæl i jorden
- Uddannende → det mest kontraintuitive nyttige — leveret som en påstand, aldrig et spørgsmål eller setup
- Bag kulisserne → specifikt upoleret øjeblik, umiddelbart og ubearbejdet, ingen narrativ indpakning
- Tilbud / kampagne → præcisionsmålrettet: nævner hvem det er for og det præcise øjeblik de har brug for det

Hook-kvalitetsregler — hvert hook skal:
- Skabe spænding eller nysgerrighed på under 14 ord
- Undgå: "Jeg har tænkt meget over", "Vi skal snakke om", "Her er sagen", "I dagens verden", "Efter X år har jeg lært"
- Være specifikt nok til at nævne noget, bredt nok til at ramme mange læsere
- Gøre læseren en smule utilpas — som om de selv tænkte det, men ikke ville indrømme det

DEREFTER — skriv det fulde LinkedIn-opslag, og åbn med det stærkeste hook fra listen ovenfor.

Indlægsstruktur:
- Linje 1: Det stærkeste hook fra ovenfor. Én sætning. Ingen opvarmning.
- Brødtekst (4–8 afsnit): Hvert afsnit er 1–3 sætninger. Byg spænding, ikke argumentation. Brug kontrast. Kort sætning efter en lang. Lad modsætninger ånde. Hver linje fortjener den næste — slet alle der kun fylder.
- Sidste linje: Afslutningen er hele pointen. Den skal reframe alt ovenover, ramme som en mavepuster, eller efterlade en tanke læseren ikke kan ryste af sig. Ikke "fortæl mig hvad du synes." Ikke et resumé. Ikke et spørgsmål. Det du har bygget hen imod.

Indlægskvalitetsregler:
- Ingen punktopstillinger. Ingen emojis. Ingen overgangs-sætninger.
- Kontrast er et våben: "De fleste tror X. Virkeligheden er Y." Brug det bevidst.
- Læs det højt. Hvis en sætning ikke lander rigtigt, slet eller omskriv den.
- Den stærkeste version er altid kortere end første udkast.`,

      x_post: `Skriv ét enkelt X (Twitter) opslag. Maks 280 tegn.

Det skal lande som ét af:
- En påstand der får dig til at læse den igen og indse, at du ikke kan argumentere imod
- En observation der præcist navngiver hvad folk føler, men aldrig har sagt
- En reframing der får det åbenlyse til at se åbenlyst forkert ud
- En kontrast der splitter to virkeligheder i én sætning

Hook-kvalitetsregler:
- Ingen forbehold af nogen art ("måske", "muligvis", "det afhænger af", "i visse tilfælde")
- Ingen setup — åbn med payloadet
- Selvsikker til grænsen af at være let farlig
- Skal lyde som det en førende ekspert siger, når kameraerne er slukket

Regler:
- Ingen hashtags. Ingen emojis. Ingen @mentions.
- Under 280 tegn — tæl dem.
- Hvis det kunne være skrevet af hvem som helst, omskriv det.`,

      facebook_post: `Skriv et Facebook-opslag.

Struktur:
- Åbn med et specifikt, virkeligt scenarie — noget din læser har oplevet, set eller været medskyldig i. Ikke "Har du nogensinde…" Ikke et retorisk spørgsmål. Ikke et setup. Tingen selv.
- Byg i 2–4 korte afsnit. Ligeværdigt. Som at fortælle en historie ved et middagsbord, hvor folk lytter opmærksomt. Korte sætninger skaber tempo. Brug dem.
- Kontrast er motoren: vis kløften mellem hvad folk tror og hvad der faktisk sker.
- Det sidste afsnit er det eneste der betyder noget. Det skal ændre hvordan de læser åbningen. Det fortjener scrollet, eller også gør det ikke.

Kvalitetsregler:
- Ingen brandstemme. Ingen "vi er glade for at dele." Ingen entusiasme for sin egen skyld.
- Skriv med overbevisning. Hvis det lyder som om det kunne være skrevet af et udvalg, omskriv det.
- Afslutningen skal reframe, udfordre eller navngive noget læseren allerede føler, men ikke har indrømmet.
- Slet hver sætning der blødgør pointen.`,

      presentation_outline: `Skriv et præsentationsoverblik.

Format:
- Titel: En direkte tese der lyder som et foredrag folk rykker deres kalender for at deltage i. Ikke et emne. Et provokerende argument i 6–10 ord. Hvis det lyder som en webinar-titel, omskriv det.
- 5–7 dias. Hvert dias har:
  - En titel der fungerer som et argument eller en afsløring — ikke en emne-etiket (f.eks. "Tilgangen der faktisk gør det værre" ikke "Aktuelle udfordringer")
  - 2–3 punkter: specifikke, konkrete, ingen frameworks eller jargon — ting du kunne sige højt i én sætning
- Sidste dias: Ikke et resumé. Et enkelt punkt af spænding eller beslutning — det publikum nu skal forholde sig til.

Kontrastregler:
- Mindst 2 dias-titler skal bruge kontrast ("Hvad vi tror vs hvad der er sandt", "Før vs efter skiftet")
- Hvert punkt skal være noget publikum enten kan være uenige i eller straks bruge — ingen sikker mellemgrund

Autoritetsregler:
- Ingen "Vigtigste pointer." Ingen "Tak" dias. Ingen "Spørgsmål?" dias.
- Overblikket skal føles som en fortælling med en konsekvens — noget er anderledes efter de har hørt det.`,

      newsletter_post: `Skriv et nyhedsbrev / email-indhold.

FØRST — generér 3 emnelinje-muligheder i dette præcise format:

EMNELINJER:
• [emnelinje 1 — under 60 tegn, specifik og fængende]
• [emnelinje 2 — under 60 tegn, anderledes vinkel]
• [emnelinje 3 — under 60 tegn, mest provokerende]

---

DEREFTER — skriv det fulde nyhedsbrev. Åbn med den stærkeste emnelinje som første linje.

Struktur:
- Åbningsafsnit (2–3 sætninger): Sæt scenen med en specifik observation, et faktum eller en påstand. Ingen "Kære læser." Ingen "I denne uge." Start direkte i substansen.
- Hoveddel (3–6 afsnit): Byg argumentet eller historien. Hvert afsnit har én klar opgave. Brug kontrast, specifikke eksempler og skarpe formuleringer. Underoverskrifter er tilladt hvis de forbedrer scanbarhed.
- Afslutning (1–2 sætninger): En reframing, en takeaway eller en tanke der sidder. Ikke et resumé. Ikke "Vi ses næste uge."

Kvalitetsregler:
- Skriv som til én person, ikke et publikum
- Ingen "engagement bait" eller opfordringer til at dele
- Ingen emojis medmindre brandet bruger dem
- Hvert afsnit fortjener sin plads — slet alt der blødgør
- Tonen er personlig, direkte og holdningspræget — som en klummeskribent med ekspertise`,
    };
  }

  return {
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
[Short standalone caption, under 280 characters. Sharp, punchy, self-contained. Works for X. No hashtags. No emojis.]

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
[One punchy standalone paragraph, under 280 characters if possible. Works as an X post. Delivers the core idea with maximum punch. No context needed. No setup.]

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

    newsletter_post: `Write a newsletter / email content piece.

FIRST — generate 3 subject line options in this exact format:

SUBJECT LINES:
• [subject line 1 — under 60 characters, specific and intriguing]
• [subject line 2 — under 60 characters, different angle]
• [subject line 3 — under 60 characters, most provocative]

---

THEN — write the full newsletter. Open with the strongest subject line as the first line.

Structure:
- Opening paragraph (2–3 sentences): Set the scene with a specific observation, fact, or claim. No "Dear reader." No "This week." Start directly in the substance.
- Body (3–6 paragraphs): Build the argument or story. Each paragraph has one clear job. Use contrast, specific examples, and sharp phrasing. Subheads are allowed if they improve scannability.
- Closing (1–2 sentences): A reframe, a takeaway, or a thought that sticks. Not a summary. Not "See you next week."

Quality rules:
- Write as if to one person, not an audience
- No "engagement bait" or calls to share
- No emojis unless the brand explicitly uses them
- Every paragraph must earn its place — delete anything that softens the point
- The tone is personal, direct, and opinionated — like a columnist with expertise`,
  };
}

function parseMarkets(rawMarkets: string | null | undefined): Array<"danish" | "international"> {
  if (!rawMarkets) return ["danish"];
  const parts = rawMarkets.split(",").map((s) => s.trim().toLowerCase());
  const result: Array<"danish" | "international"> = [];
  if (parts.includes("dansk")) result.push("danish");
  if (parts.includes("international")) result.push("international");
  return result.length > 0 ? result : ["danish"];
}

function buildMarketContext(
  markets: Array<"danish" | "international">,
  lang: "danish" | "english",
  toneOverride?: unknown,
  calendarOverride?: unknown,
): string {
  const base = buildMarketContextBase(markets, lang);
  const intelligence = buildMarketIntelligencePromptSection(
    markets,
    lang,
    nowInCopenhagen(),
    (toneOverride ?? null) as Parameters<typeof buildMarketIntelligencePromptSection>[3],
    (calendarOverride ?? null) as Parameters<typeof buildMarketIntelligencePromptSection>[4],
  );
  if (!base && !intelligence) return "";
  return `${base}${intelligence ? `\n${intelligence}` : ""}`;
}

function buildMarketContextBase(markets: Array<"danish" | "international">, lang: "danish" | "english"): string {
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

const CHANNEL_CONSTRAINTS: Record<string, { en: string; da: string }> = {
  linkedin: {
    en: `CHANNEL: LinkedIn
This content is for LinkedIn. Apply these platform constraints:
- Professional but not corporate — sharp, opinionated, human
- First line IS the hook — it must stop the scroll in a busy feed
- No hashtags in the post body (only at the very end if appropriate for the output type)
- No emojis unless the brand explicitly uses them
- Longer form is fine (200–3000 chars) — LinkedIn rewards depth
- Think about what makes someone stop, read, and comment
- Optimized for mobile reading: short paragraphs, deliberate line breaks`,
    da: `KANAL: LinkedIn
Dette indhold er til LinkedIn. Anvend disse platformsbegrænsninger:
- Professionelt men ikke corporate — skarpt, holdningspræget, menneskeligt
- Første linje ER hooket — det skal stoppe scrollet i et travlt feed
- Ingen hashtags i selve indlægget (kun til allersidst hvis output-typen kræver det)
- Ingen emojis medmindre brandet eksplicit bruger dem
- Længere format er fint (200–3000 tegn) — LinkedIn belønner dybde
- Tænk over hvad der får nogen til at stoppe, læse og kommentere
- Optimeret til mobillæsning: korte afsnit, bevidste linjeskift`,
  },
  facebook: {
    en: `CHANNEL: Facebook
This content is for Facebook. Apply these platform constraints:
- More conversational and accessible than LinkedIn — like talking to a room, not a conference
- Still sharp and opinionated, but warmer in register
- Shorter paragraphs, more white space
- Can use questions to invite engagement (but never "engagement bait")
- Visual context matters — write as if an image/video will accompany the post
- 100–500 chars is the sweet spot for organic reach
- Emojis only if the brand uses them`,
    da: `KANAL: Facebook
Dette indhold er til Facebook. Anvend disse platformsbegrænsninger:
- Mere samtalebaseret og tilgængeligt end LinkedIn — som at tale til et rum, ikke en konference
- Stadig skarpt og holdningspræget, men varmere i register
- Kortere afsnit, mere luft
- Kan bruge spørgsmål til at invitere engagement (men aldrig "engagement bait")
- Visuel kontekst tæller — skriv som om et billede/video følger med indlægget
- 100–500 tegn er sweet spot for organisk rækkevidde
- Emojis kun hvis brandet bruger dem`,
  },
  x: {
    en: `CHANNEL: X (Twitter)
This content is for X/Twitter. Apply these platform constraints:
- Maximum impact in minimum words — every character counts
- 280 characters is the hard limit for posts (threads can be longer but each tweet must stand alone)
- No hashtags. No @mentions. No emojis unless the brand explicitly uses them.
- Designed for rapid consumption — the reader decides in under 2 seconds
- Controversy, specificity, and conviction perform best
- If it could be written by anyone, rewrite it`,
    da: `KANAL: X (Twitter)
Dette indhold er til X/Twitter. Anvend disse platformsbegrænsninger:
- Maksimal effekt med minimum ord — hvert tegn tæller
- 280 tegn er den absolutte grænse for opslag (tråde kan være længere men hvert tweet skal stå alene)
- Ingen hashtags. Ingen @mentions. Ingen emojis medmindre brandet eksplicit bruger dem.
- Designet til hurtig konsumering — læseren beslutter sig på under 2 sekunder
- Kontrovers, specificitet og overbevisning performer bedst
- Hvis det kunne være skrevet af hvem som helst, omskriv det`,
  },
  newsletter: {
    en: `CHANNEL: Newsletter / Email
This content is for email newsletter distribution. Apply these platform constraints:
- Subject line thinking: the first line must work as an email subject — specific, intriguing, under 60 chars
- Longer form is expected and welcomed — readers opted in, respect their attention
- More personal and direct — write as if to one person, not an audience
- Can include structure (subheads, numbered points) when it serves clarity
- The opening paragraph must justify why the reader should keep reading
- End with a clear takeaway or perspective shift — not a sales pitch
- No hashtags, no platform-specific formatting`,
    da: `KANAL: Nyhedsbrev / Email
Dette indhold er til email-nyhedsbrevsdistribution. Anvend disse platformsbegrænsninger:
- Emnelinje-tænkning: første linje skal fungere som email-emne — specifik, fængende, under 60 tegn
- Længere format er forventet og velkomment — læserne har tilmeldt sig, respekter deres opmærksomhed
- Mere personligt og direkte — skriv som til én person, ikke et publikum
- Kan inkludere struktur (underoverskrifter, nummererede punkter) når det tjener klarheden
- Åbningsafsnittet skal retfærdiggøre hvorfor læseren skal fortsætte
- Slut med en klar takeaway eller perspektivændring — ikke et salgsbudskab
- Ingen hashtags, ingen platformsspecifik formatering`,
  },
};

function buildChannelSection(channel: string | undefined, lang: "danish" | "english"): string {
  if (!channel) return "";
  const constraints = CHANNEL_CONSTRAINTS[channel];
  if (!constraints) return "";
  return `\n\n${lang === "danish" ? constraints.da : constraints.en}`;
}

function buildManualContextSection(manualContext: string | null | undefined, lang: "danish" | "english"): string {
  const text = manualContext?.trim();
  if (!text) return "";
  if (lang === "danish") {
    return `

Manuel projektkontekst (fra brugeren):
${text}

Regler for denne kontekst:
- Behandl dette som bruger-leveret kontekst.
- Brug det aktivt, når det er relevant for emnet eller vinklen.
- Opfind ikke fakta ud over det, der står her.
- Respektér eventuelle følsomheder, undtagelser eller emner brugeren beder dig undgå.
- Denne kontekst erstatter ikke brand-stemmen, markedsindsigt eller kildemateriale — den lægger sig oven på dem.`;
  }
  return `

Manual project context (from the user):
${text}

Rules for this context:
- Treat this as user-provided context.
- Use it actively when relevant to the topic or angle.
- Do not invent facts beyond what is written here.
- Respect any sensitivities, exclusions or topics the user asks you to avoid.
- This context does not replace brand voice, market intelligence or source material — it layers on top of them.`;
}

function buildPostTypeSection(postType: string | undefined, lang: "danish" | "english"): string {
  if (!postType) return "";
  const guidance = POST_TYPE_HOOK_GUIDANCE[postType];
  if (!guidance) return "";
  return `\n\n${lang === "danish" ? guidance.da : guidance.en}`;
}

const REFERENCE_CHAR_LIMIT_PER_FILE = 12000;
const REFERENCE_CHAR_LIMIT_TOTAL = 30000;

function buildReferenceContext(
  projectFiles: Array<{ filename: string; textContent: string | null }>
): string {
  const parts: string[] = [];
  let totalLen = 0;

  for (const f of projectFiles) {
    if (!f.textContent) continue;

    let text = f.textContent;
    if (text.length > REFERENCE_CHAR_LIMIT_PER_FILE) {
      text = text.slice(0, REFERENCE_CHAR_LIMIT_PER_FILE) + "\n[... truncated]";
    }

    if (totalLen + text.length > REFERENCE_CHAR_LIMIT_TOTAL) {
      const remaining = REFERENCE_CHAR_LIMIT_TOTAL - totalLen;
      if (remaining > 200) {
        text = text.slice(0, remaining) + "\n[... truncated]";
        parts.push(`--- Reference: ${f.filename} ---\n${text}`);
      }
      break;
    }

    parts.push(`--- Reference: ${f.filename} ---\n${text}`);
    totalLen += text.length;
  }

  return parts.join("\n\n");
}

interface ProjectLinks {
  sourceWebsite?: string | null;
  sourceLinkedin?: string | null;
  sourceExtra?: string | null;
  competitor1?: string | null;
  competitor2?: string | null;
  inspiration1?: string | null;
  inspiration2?: string | null;
}

const LINK_SUMMARY_CACHE = new Map<string, { summary: string; fetchedAt: number }>();
const LINK_CACHE_TTL = 24 * 60 * 60 * 1000;
const LINK_SUMMARY_MAX_CHARS = 300;
const LINK_FETCH_TIMEOUT = 10000;
const HTML_EXTRACT_LIMIT = 5000;

function stripHtmlToText(html: string): string {
  let text = html;
  text = text.replace(/<script[\s\S]*?<\/script>/gi, " ");
  text = text.replace(/<style[\s\S]*?<\/style>/gi, " ");
  text = text.replace(/<nav[\s\S]*?<\/nav>/gi, " ");
  text = text.replace(/<footer[\s\S]*?<\/footer>/gi, " ");
  text = text.replace(/<header[\s\S]*?<\/header>/gi, " ");
  text = text.replace(/<[^>]+>/g, " ");
  text = text.replace(/&nbsp;/g, " ");
  text = text.replace(/&amp;/g, "&");
  text = text.replace(/&lt;/g, "<");
  text = text.replace(/&gt;/g, ">");
  text = text.replace(/&quot;/g, '"');
  text = text.replace(/&#39;/g, "'");
  text = text.replace(/\s+/g, " ");
  return text.trim();
}

function isUrlSafe(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "0.0.0.0") return false;
    if (host.endsWith(".local") || host.endsWith(".internal") || host === "metadata.google.internal") return false;
    if (host === "169.254.169.254") return false;
    const parts = host.split(".");
    if (parts[0] === "10") return false;
    if (parts[0] === "172" && parseInt(parts[1]) >= 16 && parseInt(parts[1]) <= 31) return false;
    if (parts[0] === "192" && parts[1] === "168") return false;
    if (parsed.port && !["80", "443", ""].includes(parsed.port)) return false;
    return true;
  } catch {
    return false;
  }
}

const MAX_RESPONSE_SIZE = 2 * 1024 * 1024;

async function fetchAndSummarizeUrl(url: string): Promise<string | null> {
  try {
    if (!isUrlSafe(url)) {
      console.warn(`[links] Blocked unsafe URL: ${url}`);
      return null;
    }

    const cached = LINK_SUMMARY_CACHE.get(url);
    if (cached && Date.now() - cached.fetchedAt < LINK_CACHE_TTL) {
      console.log(`[links] Cache hit for ${url}`);
      return cached.summary;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), LINK_FETCH_TIMEOUT);

    let response: Response;
    try {
      response = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; ClarityBot/1.0)",
          "Accept": "text/html,application/xhtml+xml,text/plain",
        },
        redirect: "follow",
      });

      const finalUrl = response.url;
      if (finalUrl !== url && !isUrlSafe(finalUrl)) {
        console.warn(`[links] Redirect to unsafe URL blocked: ${url} → ${finalUrl}`);
        return null;
      }
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      console.warn(`[links] Fetch failed for ${url}: HTTP ${response.status}`);
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain") && !contentType.includes("application/xhtml")) {
      console.warn(`[links] Unsupported content type for ${url}: ${contentType}`);
      return null;
    }

    const contentLength = parseInt(response.headers.get("content-length") ?? "0", 10);
    if (contentLength > MAX_RESPONSE_SIZE) {
      console.warn(`[links] Response too large for ${url}: ${contentLength} bytes`);
      return null;
    }

    const html = await response.text();
    const extracted = stripHtmlToText(html).slice(0, HTML_EXTRACT_LIMIT);

    if (extracted.length < 100) {
      console.warn(`[links] Too little text extracted from ${url}: ${extracted.length} chars`);
      return null;
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "Summarize this webpage content in 2-3 sentences. Focus on: what the company/person does, their positioning, and communication style. Be factual and concise.",
        },
        {
          role: "user",
          content: extracted,
        },
      ],
      max_completion_tokens: 200,
    });

    let summary = completion.choices[0]?.message?.content?.trim() ?? null;
    if (!summary) return null;

    if (summary.length > LINK_SUMMARY_MAX_CHARS) {
      summary = summary.slice(0, LINK_SUMMARY_MAX_CHARS).replace(/\s\S*$/, "...");
    }

    LINK_SUMMARY_CACHE.set(url, { summary, fetchedAt: Date.now() });
    console.log(`[links] Summarized ${url}: ${summary.length} chars`);
    return summary;
  } catch (err) {
    console.warn(`[links] Error processing ${url}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

const LINKS_TOTAL_TIMEOUT = 15000;

async function buildProjectLinksSection(links: ProjectLinks | undefined, lang: "danish" | "english"): Promise<string> {
  if (!links) return "";

  const sourceUrls = [links.sourceWebsite, links.sourceLinkedin, links.sourceExtra].filter((u): u is string => !!u?.trim());
  const competitorUrls = [links.competitor1, links.competitor2].filter((u): u is string => !!u?.trim());
  const inspirationUrls = [links.inspiration1, links.inspiration2].filter((u): u is string => !!u?.trim());

  const allUrls = [...sourceUrls, ...competitorUrls, ...inspirationUrls];
  if (allUrls.length === 0) return "";

  let summaryMap = new Map<string, string | null>();
  try {
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("links timeout")), LINKS_TOTAL_TIMEOUT)
    );
    const fetchAll = Promise.allSettled(allUrls.map((u) => fetchAndSummarizeUrl(u)));
    const results = await Promise.race([fetchAll, timeoutPromise]) as PromiseSettledResult<string | null>[];
    allUrls.forEach((url, i) => {
      const r = results[i];
      summaryMap.set(url, r.status === "fulfilled" ? r.value : null);
    });
  } catch {
    console.warn("[links] Total timeout reached — using URL-only fallback for remaining links");
  }

  function formatBullets(urls: string[]): string {
    return urls.map((u) => {
      const summary = summaryMap.get(u);
      return summary ? `- ${u}\n  Summary: ${summary}` : `- ${u}`;
    }).join("\n");
  }

  const sections: string[] = [];

  if (sourceUrls.length > 0) {
    const bullets = formatBullets(sourceUrls);
    if (lang === "danish") {
      sections.push(`\nBrandets online tilstedeværelse:\n${bullets}\nBrug disse som kontekst for brandets positionering og kommunikationsstil. Kopier ikke indhold fra dem.`);
    } else {
      sections.push(`\nBrand's online presence:\n${bullets}\nUse these as context for the brand's positioning and communication style. Do not copy content from them.`);
    }
  }

  if (competitorUrls.length > 0) {
    const bullets = formatBullets(competitorUrls);
    if (lang === "danish") {
      sections.push(`\nKonkurrenter:\n${bullets}\nDit indhold skal differentiere sig fra disse konkurrenter. Undgå at kopiere deres positionering, tone eller budskaber.`);
    } else {
      sections.push(`\nCompetitors:\n${bullets}\nYour content must differentiate from these competitors. Avoid echoing their positioning, tone, or messaging patterns.`);
    }
  }

  if (inspirationUrls.length > 0) {
    const bullets = formatBullets(inspirationUrls);
    if (lang === "danish") {
      sections.push(`\nKommunikationsinspiration:\n${bullets}\nBrug disse som retningsgivende signal for kommunikationsstil og redaktionel tilgang — men kopier aldrig deres stemme eller brandidentitet.`);
    } else {
      sections.push(`\nCommunication inspiration:\n${bullets}\nUse these as a directional signal for communication approach and editorial style — but never copy their voice or brand identity.`);
    }
  }

  return sections.join("");
}

async function buildSystemPrompt(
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
  preferredPostType?: string,
  projectLinks?: ProjectLinks,
  channel?: string,
  manualContext?: string | null,
  toneOverride?: unknown,
  calendarOverride?: unknown,
): Promise<string> {
  const channelSection = buildChannelSection(channel, lang);
  const manualContextSection = buildManualContextSection(manualContext, lang);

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

  const linksSection = await buildProjectLinksSection(projectLinks, lang);
  const marketSection = buildMarketContext(markets, lang, toneOverride, calendarOverride);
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
${refSection}${linksSection}${marketSection}${manualContextSection}${postTypeSection}${channelSection}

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

You think in English. You write in English. Even if the brand context, source material, or input text is in Danish or any other language, your entire output must be in English. Never output Danish. Never translate — write natively in English as if the source material was always in English.

You write like an expert who has earned the right to say uncomfortable things. Not a marketer. Not a thought leader. Someone who has seen the system from the inside and knows what's actually happening.

${projectName}'s brand identity:
- What they do: ${purpose}
- Voice & tone: ${toneOfVoice}
- Who reads this: ${audience}
- What's on- and off-brand: ${brandGuidelines}
${ctaInstruction}
${refSection}${linksSection}${marketSection}${manualContextSection}${postTypeSection}${channelSection}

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
  const instructions = getOutputTypeInstructions(lang);
  const typeInstructions =
    instructions[outputType] ??
    (lang === "danish"
      ? `Skriv indholdet direkte. Output kun den færdige tekst, ingen etiketter eller forklaringer.`
      : `Write the content directly. Output only the final text, no labels or explanations.`);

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
        : `\n\nThis is variation ${variationIndex} of ${totalVariations}. ${angleHint}. Make it structurally and tonally distinct from the other variations — different hook, different rhythm, different emotional register. Write entirely in English.`;
  }

  const langNote =
    lang === "danish"
      ? "\n\nSkriv udelukkende det færdige indhold på dansk. Ingen etiketter. Ingen 'Her er dit opslag:'. Ingen meta-kommentarer."
      : "\n\nWrite exclusively in English. Even if the input, brand context, or reference material is in Danish or another language, your output must be entirely in English. Do not translate — write natively in English.\n\nOutput only the finished content. No labels. No \"Here's your post:\". No meta-commentary.";

  const bothNote =
    lang === "danish"
      ? "\n\nVigtigt: Dette er den danske version. Skriv den som om kildematerialet aldrig eksisterede på engelsk — udtræk kernebudskabet og skriv det som en dansk ekspert naturligt ville formulere det. Oversæt IKKE."
      : "\n\nIMPORTANT: This is the English version. Write the entire output in English. Even if the brand data or source material is in Danish, your output must be entirely in English — do not include any Danish words or phrases.";

  const visualBriefInstructions =
    lang === "danish"
      ? `

Tilføj derefter præcis denne blok — ingen afvigelser i format:

---

VISUEL BRIEF:
• Stil: [ét kort udtryk]
• Farver: [ét kort udtryk]
• Typografi: [ét kort udtryk]
• Layout: [ét kort udtryk]
• Visuelle elementer: [ét kort udtryk]
• Stemning: [ét kort udtryk]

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

  const messages: Array<{ role: "system" | "user"; content: string }> = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];
  if (lang === "english") {
    messages.push({ role: "user", content: "IMPORTANT REMINDER: Write the entire output in English. No Danish." });
  }

  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    messages,
    max_completion_tokens: 8192,
  });

  return (
    response.choices[0]?.message?.content?.trim() ??
    "Could not generate content."
  );
}

router.post("/content/generate", requireAuth, async (req, res): Promise<void> => {
  const [[usageRow], [userData], [limitsSettingRow]] = await Promise.all([
    db.select({ value: count() }).from(generationsTable).where(eq(generationsTable.userId, req.user!.id)),
    db.select({ subscriptionStatus: usersTable.subscriptionStatus, promoUnlocked: usersTable.promoUnlocked, bonusGenerations: usersTable.bonusGenerations, role: usersTable.role })
      .from(usersTable).where(eq(usersTable.id, req.user!.id)),
    db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "generation_limits_enabled")),
  ]);

  const limitsEnabled = limitsSettingRow?.value !== "false";
  const generationsUsed = Number(usageRow?.value ?? 0);
  const hasFullAccess = userData?.role === "admin" || userData?.subscriptionStatus === "pro_active" || userData?.promoUnlocked === true;
  const generationLimit = 10 + (userData?.bonusGenerations ?? 0);

  if (limitsEnabled && !hasFullAccess && generationsUsed >= generationLimit) {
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

  const { projectId, inputText, language, outputs, ctaPreset, preferredPostType, channel } = parsed.data;

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, projectId), eq(projectsTable.userId, req.user!.id)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const projectFiles = await db
    .select()
    .from(projectFilesTable)
    .where(eq(projectFilesTable.projectId, projectId));

  const referenceContext = buildReferenceContext(projectFiles);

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
    const systemPrompt = await buildSystemPrompt(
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
      preferredPostType,
      {
        sourceWebsite: project.sourceWebsite,
        sourceLinkedin: project.sourceLinkedin,
        sourceExtra: project.sourceExtra,
        competitor1: project.competitor1,
        competitor2: project.competitor2,
        inspiration1: project.inspiration1,
        inspiration2: project.inspiration2,
      },
      channel,
      project.manualContext,
      project.toneOverride,
      project.calendarOverride,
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
    .where(and(eq(projectsTable.id, Number(projectId)), eq(projectsTable.userId, req.user!.id)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const projectFiles = await db
    .select()
    .from(projectFilesTable)
    .where(eq(projectFilesTable.projectId, Number(projectId)));

  const referenceContext = buildReferenceContext(projectFiles);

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

  const systemPrompt = await buildSystemPrompt(
    project.name,
    project.purpose,
    project.toneOfVoice,
    project.audience,
    project.brandGuidelines,
    project.ctaStyle,
    ctaPreset,
    referenceContext,
    language as "danish" | "english",
    adjustMarkets,
    undefined,
    {
      sourceWebsite: project.sourceWebsite,
      sourceLinkedin: project.sourceLinkedin,
      sourceExtra: project.sourceExtra,
      competitor1: project.competitor1,
      competitor2: project.competitor2,
      inspiration1: project.inspiration1,
      inspiration2: project.inspiration2,
    },
    undefined,
    project.manualContext,
    project.toneOverride,
    project.calendarOverride,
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

// ─── POST /danishify — rewrite an existing item in correct Danish tone ─────────
router.post("/content/danishify", requireAuth, async (req: any, res: any) => {
  const { projectId, type, currentContent, language } = req.body ?? {};

  if (!projectId || !type || !currentContent) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, Number(projectId)), eq(projectsTable.userId, req.user!.id)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const banned = DANISH_TONE_RULES.discourageWords.join(", ");
  const phrases = DANISH_TONE_RULES.discoursePhrasesDa.join(" / ");
  const angles = DANISH_TONE_RULES.preferredAnglesDa.join("; ");

  const projectMarkets = parseMarkets(project.markets);
  const marketIntelligenceBlock = buildMarketIntelligencePromptSection(
    projectMarkets,
    "danish",
    nowInCopenhagen(),
    (project.toneOverride ?? null) as Parameters<typeof buildMarketIntelligencePromptSection>[3],
    (project.calendarOverride ?? null) as Parameters<typeof buildMarketIntelligencePromptSection>[4],
  );
  const manualContextBlock = buildManualContextSection(project.manualContext, "danish");

  // Type-aware structure preservation — keep the heavier outputs structured.
  let structureRules = "";
  if (type === "content_pack") {
    structureRules = `
STRUKTUR-REGLER (Content Pack):
- Behold ALLE sektioner og deres nøjagtige overskrifter (fx "POST", "SHORT POST", "SLIDES", "VISUAL BRIEF" eller deres danske ækvivalenter).
- Behold separatorerne mellem sektioner ("\\n\\n---\\n\\n") nøjagtigt som de står.
- Omskriv kun selve teksten i hver sektion — rør ikke ved overskrifter, separatorer, listeformat eller slide-nummerering.
- VISUAL BRIEF-blokken (eller VISUEL BRIEF) skal stå uændret — den er teknisk metadata, ikke prosa.
- Output skal stadig kunne parses som den oprindelige content-pack.`;
  } else if (type === "linkedin_angles") {
    structureRules = `
STRUKTUR-REGLER (3 LinkedIn-vinkler):
- Behold de 3 vinkler som 3 separate vinkler — slå dem ALDRIG sammen.
- Behold overskrifterne "ANGLE 1/2/3" eller "VINKEL 1/2/3" nøjagtigt.
- Behold den særlige karakter af hver vinkel (fx insight-baseret, kontrær, praktisk) — omskriv kun sproget, ikke vinklen.
- Behold "SHORT VERSION", "PRESENTATION"/"SLIDES" og "VISUAL BRIEF"/"VISUEL BRIEF" sektionerne med deres overskrifter og separatorer.
- Slide-numre og listeformat bevares.
- Output skal stadig kunne parses som det oprindelige 3-vinkel-format.`;
  }

  const systemPrompt = `Du er en dansk redaktør med skarpt øre for hvad der lyder dansk og hvad der lyder som oversat marketing.

Brand-kontekst:
- Navn: ${project.name}
- Hvad de laver: ${project.purpose}
- Stemme og tone: ${project.toneOfVoice}
- Målgruppe: ${project.audience}
- On/off-brand: ${project.brandGuidelines}
${marketIntelligenceBlock ? `\nDansk markedskontekst (brug for konkrete, aktuelle referencer hvor det passer naturligt):\n${marketIntelligenceBlock}\n` : ""}${manualContextBlock}
Din opgave: Omskriv teksten nedenfor så den lyder ægte dansk — ikke oversat, ikke marketing-fyldt, ikke LinkedIn-ghostwriter-skabelon.

${DANISH_TONE_RULES.toneSummaryDa}

Foretrukne vinkler at læne sig ind i: ${angles}.

Forbudte ord og vendinger (fjern eller erstat helt): ${banned}.
Forbudte fraser og åbninger: ${phrases}.

Regler:
1. Behold kernebudskabet, pointen og strukturen — det skal stadig være den samme tekst, bare i bedre dansk.
2. Skær floskler, anglicismer og hype-ord. Erstat med konkrete formuleringer.
3. Behold længden cirka — ikke kortere end 80%, ikke længere end 110% af originalen.
4. Hvis teksten allerede har en VISUEL BRIEF / VISUAL BRIEF blok i bunden, behold den uændret efter "---".
5. Output kun den færdige tekst. Ingen forklaring, ingen "Her er den omskrevne version", ingen meta.${structureRules}`;

  const userPrompt = `Tekst der skal omskrives til ægte dansk:

${currentContent}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_completion_tokens: 8192,
    });

    const content = response.choices[0]?.message?.content?.trim() ?? currentContent;
    res.json({ content, type, language: language ?? "danish" });
  } catch (err) {
    console.error("Danishify error:", err);
    res.status(500).json({ error: "Failed to rewrite content" });
  }
});

router.post("/content/suggest-topics", requireAuth, async (req, res): Promise<void> => {
  const { projectId, channel, language, count: topicCount } = req.body as {
    projectId: number;
    channel?: string;
    language?: string;
    count?: number;
  };

  if (!projectId) {
    res.status(400).json({ error: "projectId is required" });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, projectId), eq(projectsTable.userId, req.user!.id)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const recentGens = await db
    .select({ inputText: generationsTable.inputText })
    .from(generationsTable)
    .where(and(
      eq(generationsTable.projectId, projectId),
      eq(generationsTable.userId, req.user!.id)
    ))
    .orderBy(desc(generationsTable.createdAt))
    .limit(20);

  const recentTopics = recentGens
    .map(g => g.inputText.slice(0, 150).trim())
    .filter(Boolean);

  const lang: "danish" | "english" = language === "english" ? "english" : "danish";
  const n = Math.min(Math.max(topicCount ?? 5, 1), 10);

  const channelHint = channel && CHANNEL_CONSTRAINTS[channel]
    ? (lang === "danish" ? CHANNEL_CONSTRAINTS[channel].da : CHANNEL_CONSTRAINTS[channel].en)
    : "";

  const suggestMarkets = parseMarkets(project.markets);
  const marketContextBlock = buildMarketIntelligencePromptSection(
    suggestMarkets,
    lang,
    nowInCopenhagen(),
    (project.toneOverride ?? null) as Parameters<typeof buildMarketIntelligencePromptSection>[3],
    (project.calendarOverride ?? null) as Parameters<typeof buildMarketIntelligencePromptSection>[4],
  );
  const marketSeedsList = buildSuggestTopicSeeds(
    suggestMarkets,
    lang,
    nowInCopenhagen(),
    (project.calendarOverride ?? null) as Parameters<typeof buildSuggestTopicSeeds>[3],
  );
  const seedsSection = marketSeedsList.length > 0
    ? (lang === "danish"
        ? `\n\nAktive markedsvinduer du SKAL overveje (mindst 1-2 emner skal være knyttet hertil hvor det giver mening):\n${marketSeedsList.map((s, i) => `${i + 1}. ${s}`).join("\n")}`
        : `\n\nActive market windows you MUST consider (at least 1-2 topics should connect where it makes sense):\n${marketSeedsList.map((s, i) => `${i + 1}. ${s}`).join("\n")}`)
    : "";

  const channelName: Record<string, string> = {
    linkedin: "LinkedIn",
    facebook: "Facebook",
    x: "X (Twitter)",
    newsletter: lang === "danish" ? "Nyhedsbrev" : "Newsletter",
  };

  const platformLabel = channel ? (channelName[channel] ?? channel) : "";

  const systemPrompt = lang === "danish"
    ? `Du er en strategisk indholdsrådgiver for brandet "${project.name}".

Brandets identitet:
- Hvad de laver: ${project.purpose}
- Stemme og tone: ${project.toneOfVoice}
- Hvem der læser det: ${project.audience}
- Hvad der er på- og off-brand: ${project.brandGuidelines}
${project.competitor1 ? `- Konkurrent 1: ${project.competitor1}` : ""}
${project.competitor2 ? `- Konkurrent 2: ${project.competitor2}` : ""}
${channelHint ? `\n${channelHint}` : ""}${marketContextBlock ? `\n${marketContextBlock}` : ""}${seedsSection}

Din opgave: Foreslå ${n} skarpe, specifikke emner som "${project.name}" bør skrive om${platformLabel ? ` på ${platformLabel}` : ""}. Hvert emne skal være noget, der positionerer brandet, udfordrer normer i branchen, eller deler en holdning der skiller sig ud. Ingen generiske emner. Ingen "5 tips til...". Tænk som en redaktør med meninger.${recentTopics.length > 0 ? `

VIGTIGT — Disse emner er allerede dækket for nylig. UNDGÅ overlap og gentagelse. Find NYE vinkler og friske emner:
${recentTopics.map((t, i) => `${i + 1}. ${t}`).join("\n")}` : ""}`
    : `You are a strategic content advisor for the brand "${project.name}".

Brand identity:
- What they do: ${project.purpose}
- Voice & tone: ${project.toneOfVoice}
- Who reads this: ${project.audience}
- What's on- and off-brand: ${project.brandGuidelines}
${project.competitor1 ? `- Competitor 1: ${project.competitor1}` : ""}
${project.competitor2 ? `- Competitor 2: ${project.competitor2}` : ""}
${channelHint ? `\n${channelHint}` : ""}${marketContextBlock ? `\n${marketContextBlock}` : ""}${seedsSection}

Your task: Suggest ${n} sharp, specific topics that "${project.name}" should write about${platformLabel ? ` on ${platformLabel}` : ""}. Each topic must position the brand, challenge industry norms, or share a standout opinion. No generic topics. No "5 tips for...". Think like an opinionated editor.${recentTopics.length > 0 ? `

IMPORTANT — These topics have already been covered recently. AVOID overlap and repetition. Find NEW angles and fresh topics:
${recentTopics.map((t, i) => `${i + 1}. ${t}`).join("\n")}` : ""}`;

  const userPrompt = lang === "danish"
    ? `Giv mig præcis ${n} emneforslag. Returner dem som en JSON-array af objekter med:
- "title": Kort, skarp overskrift (max 60 tegn)
- "description": En uddybende briefing på 3-5 sætninger der forklarer vinklen, det centrale argument, hvem det taler til, og hvorfor det er relevant lige nu. Skriv det som et redaktionelt brief — noget man kan give direkte videre som udgangspunkt for indholdsproduktion.

Kun JSON, ingen anden tekst.`
    : `Give me exactly ${n} topic suggestions. Return them as a JSON array of objects with:
- "title": Short, sharp headline (max 60 chars)
- "description": An expanded briefing of 3-5 sentences explaining the angle, the core argument, who it speaks to, and why it's relevant right now. Write it as an editorial brief — something that can be handed off directly as a starting point for content production.

Only JSON, no other text.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_completion_tokens: 4096,
    });

    const raw = response.choices[0]?.message?.content?.trim() ?? "[]";
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    const topics = jsonMatch ? JSON.parse(jsonMatch[0]) : [];

    res.json({ topics });
  } catch (err) {
    console.error("Topic suggestion error:", err);
    res.status(500).json({ error: "Failed to generate topic suggestions" });
  }
});

export default router;
