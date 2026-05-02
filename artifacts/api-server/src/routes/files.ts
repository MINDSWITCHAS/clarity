import { Router, type IRouter } from "express";
import { createRequire } from "node:module";
import multer from "multer";
import { eq, and, desc } from "drizzle-orm";
import { db, projectsTable, projectFilesTable } from "@workspace/db";
import { requireAuth } from "../middleware/auth";
import { openai } from "@workspace/integrations-openai-ai-server";

const require = createRequire(import.meta.url);

let pdfParseModule: Record<string, unknown> | null = null;
try {
  pdfParseModule = require("pdf-parse") as Record<string, unknown>;
} catch (e) {
  console.error("[files] Failed to load pdf-parse module:", e);
}

type PDFParseClass = new (opts: { data: Buffer; verbosityLevel?: number }) => {
  getText: () => Promise<{ pages: Array<{ text: string; num: number }>; text: string; total: number }>;
};

const router: IRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "text/plain",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];
    cb(null, allowed.includes(file.mimetype));
  },
});

async function extractText(buffer: Buffer, mimeType: string): Promise<string | null> {
  if (mimeType === "text/plain") {
    return buffer.toString("utf-8").trim();
  }

  if (mimeType !== "application/pdf") {
    return null;
  }

  if (!pdfParseModule) {
    console.error("[files] pdf-parse module not loaded — cannot extract PDF text");
    return null;
  }

  const PDFParse = pdfParseModule.PDFParse as PDFParseClass | undefined;

  if (PDFParse) {
    try {
      console.log(`[files] Primary path: extracting text from PDF (${buffer.length} bytes) via PDFParse class`);
      const parser = new PDFParse({ data: buffer, verbosityLevel: 0 });
      const parsed = await parser.getText();
      let text = parsed.text?.trim() ?? "";
      if (!text && parsed.pages?.length) {
        console.log("[files] Primary path: parsed.text empty, aggregating from pages");
        text = parsed.pages.map((p) => p.text).join("\n").trim();
      }
      console.log(`[files] Primary path succeeded: ${text.length} chars, ${parsed.total} pages`);
      return text;
    } catch (err) {
      console.error("[files] Primary path failed (PDFParse.getText):", err instanceof Error ? err.message : err);
      if (err instanceof Error && err.stack) {
        console.error("[files] Stack:", err.stack);
      }
    }
  } else {
    console.warn("[files] PDFParse class not found in pdf-parse module. Available keys:", Object.keys(pdfParseModule));
  }

  const defaultExport = (pdfParseModule as Record<string, unknown>).default as
    | ((buf: Buffer) => Promise<{ text?: string }>) | undefined;
  if (typeof defaultExport === "function") {
    try {
      console.log(`[files] Fallback path: extracting text via pdf-parse default export (${buffer.length} bytes)`);
      const result = await defaultExport(buffer);
      const text = (typeof result?.text === "string" ? result.text : "").trim();
      console.log(`[files] Fallback path succeeded: ${text.length} chars`);
      return text;
    } catch (err) {
      console.error("[files] Fallback path failed (default export):", err instanceof Error ? err.message : err);
      if (err instanceof Error && err.stack) {
        console.error("[files] Stack:", err.stack);
      }
    }
  } else {
    console.warn("[files] No default export fallback available in pdf-parse module");
  }

  console.error("[files] All PDF extraction paths exhausted — returning null");
  return null;
}

async function describeImage(buffer: Buffer, mimeType: string): Promise<string | null> {
  try {
    const base64 = buffer.toString("base64");
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an image analysis assistant. Describe the content of the image in objective, factual English. Focus on: the subject matter, any visible text, key visual elements, context, and the overall message or theme. Do not write marketing copy or a draft — just describe what you see. Keep the description between 100 and 400 words.",
        },
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64}`, detail: "low" },
            },
            { type: "text", text: "Describe the content of this image in detail. Include any visible text, objects, people, settings, branding elements, and the overall theme or message. Write in English." },
          ],
        },
      ],
      max_completion_tokens: 500,
    });
    const description = response.choices[0]?.message?.content?.trim() ?? null;
    if (description) {
      console.log(`[files] Image description extracted: ${description.length} chars`);
    }
    return description;
  } catch (err) {
    console.error("[files] Image description error:", err);
    return null;
  }
}

const DRAFT_TEXT_LIMIT = 12000;

async function generateDraft(
  buffer: Buffer,
  mimeType: string,
  textContent: string | null,
  project: { name: string; purpose: string; toneOfVoice: string; audience: string },
  language: "danish" | "english"
): Promise<string | null> {
  try {
    const isImage = mimeType.startsWith("image/");
    if (!isImage && !textContent) return null;

    const langLabel = language === "danish" ? "dansk" : "English";

    const systemPrompt = language === "danish"
      ? `Du er en content-assistent for brandet "${project.name}". Formål: ${project.purpose}. Tone: ${project.toneOfVoice}. Målgruppe: ${project.audience}. Du skriver ALTID på dansk — uanset hvilket sprog kildematerialet er skrevet på.`
      : `You are a content assistant for the brand "${project.name}". Purpose: ${project.purpose}. Tone: ${project.toneOfVoice}. Audience: ${project.audience}. You ALWAYS write in English — regardless of the language of the source material.`;

    const instruction = language === "danish"
      ? `Ud fra det uploadede materiale skal du skrive et kort content-udkast på 3-5 sætninger.

VIGTIGT: Du SKAL skrive udkastet på ${langLabel}, uanset hvilket sprog kildematerialet er på. Hvis materialet er på engelsk eller et andet sprog, skal du skrive dit udkast på dansk.

Regler — følg dem strengt:
1. Udtræk KUN emnet, kernebudskabet eller vinklen fra kildematerialet.
2. Skriv det udelukkende i stemmen og tonen for "${project.name}" — ikke i stemmen for det firma eller brand der optræder i materialet.
3. Nævn IKKE firmanavne, brandnavne, produktnavne eller egennavne fra kildematerialet. Skriv i stedet "et firma", "en virksomhed", "en klient" eller udelad det helt.
4. Kopiér ingen formuleringer, slogans eller konkret tekst fra kildematerialet.
5. Resultatet skal lyde som om "${project.name}" siger det — ikke som om det er oversat eller parafraseret fra en andens materiale.
6. Skriv ALTID på dansk. Aldrig på engelsk eller andet sprog.

Skriv kun selve udkastet. Ingen etiketter. Ingen forklaring.`
      : `Based on the uploaded material, write a short content draft of 3-5 sentences.

IMPORTANT: You MUST write the draft in ${langLabel}, regardless of the language of the source material. If the material is in Danish or another language, you must still write your draft in English.

Rules — follow them strictly:
1. Extract ONLY the topic, core message, or angle from the source material.
2. Write it entirely in the voice and tone of "${project.name}" — not in the voice of the company or brand appearing in the material.
3. Do NOT mention company names, brand names, product names, or proper names from the source material. Write "a company", "an organisation", "a client", or omit entirely.
4. Do not copy any phrases, slogans, or specific wording from the source material.
5. The result must sound like "${project.name}" is saying it — not like it was translated or paraphrased from someone else's material.
6. ALWAYS write in English. Never in Danish or any other language.

Output only the draft itself. No labels. No explanation.`;

    let messages: Parameters<typeof openai.chat.completions.create>[0]["messages"];

    if (isImage) {
      const base64 = buffer.toString("base64");
      messages = [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64}`, detail: "low" },
            },
            { type: "text", text: instruction },
          ],
        },
      ];
    } else {
      messages = [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `${instruction}\n\nMateriale:\n${textContent!.slice(0, DRAFT_TEXT_LIMIT)}`,
        },
      ];
    }

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages,
      max_completion_tokens: 600,
    });

    return response.choices[0]?.message?.content?.trim() ?? null;
  } catch (err) {
    console.error("[files] draft generation error:", err);
    return null;
  }
}

// Extract raw text from a file (no project required — used in brand profile dialog)
router.post(
  "/extract-text",
  requireAuth,
  upload.single("file"),
  async (req, res): Promise<void> => {
    console.log("[extract-text] Request received, file present:", !!req.file);
    if (!req.file) {
      console.log("[extract-text] No file in request");
      res.status(400).json({ error: "NO_FILE" });
      return;
    }
    const { mimetype, buffer, originalname, size } = req.file;
    console.log(`[extract-text] File: ${originalname}, type: ${mimetype}, size: ${size} bytes`);
    if (mimetype !== "application/pdf" && mimetype !== "text/plain") {
      console.log(`[extract-text] Unsupported type: ${mimetype}`);
      res.status(400).json({ error: "UNSUPPORTED_FILE_TYPE" });
      return;
    }
    if (buffer.length === 0) {
      res.status(400).json({ error: "EMPTY_FILE" });
      return;
    }
    const text = await extractText(buffer, mimetype);
    if (text === null) {
      console.error(`[extract-text] Extraction returned null for ${originalname} (${mimetype})`);
      res.status(422).json({ error: "EXTRACT_FAILED" });
      return;
    }
    if (!text.trim()) {
      console.log(`[extract-text] Extraction returned empty text for ${originalname}`);
      res.status(200).json({ text: "", warning: "EMPTY_CONTENT" });
      return;
    }
    console.log(`[extract-text] Success: ${text.length} chars extracted from ${originalname}`);
    res.json({ text });
  }
);

// List files for a project
router.get("/projects/:id/files", requireAuth, async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.id as string, 10);
  if (isNaN(projectId)) {
    res.status(400).json({ error: "Invalid project id" });
    return;
  }

  const [project] = await db
    .select({ id: projectsTable.id })
    .from(projectsTable)
    .where(and(eq(projectsTable.id, projectId), eq(projectsTable.userId, req.user!.id)));
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const files = await db
    .select({
      id: projectFilesTable.id,
      filename: projectFilesTable.filename,
      mimeType: projectFilesTable.mimeType,
      hasText: projectFilesTable.textContent,
      createdAt: projectFilesTable.createdAt,
    })
    .from(projectFilesTable)
    .where(eq(projectFilesTable.projectId, projectId));

  res.json(
    files.map((f) => ({
      id: f.id,
      filename: f.filename,
      mimeType: f.mimeType,
      hasText: f.hasText !== null,
      createdAt: f.createdAt.toISOString(),
    }))
  );
});

// Upload a file for a project
router.post(
  "/projects/:id/files",
  requireAuth,
  upload.single("file"),
  async (req, res): Promise<void> => {
    const projectId = parseInt(req.params.id as string, 10);
    if (isNaN(projectId)) {
      res.status(400).json({ error: "Invalid project id" });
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

    if (!req.file) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }

    const language: "danish" | "english" =
      req.body?.language === "english" ? "english" : "danish";

    const isImage = req.file.mimetype.startsWith("image/");
    let textContent = await extractText(req.file.buffer, req.file.mimetype);

    if (isImage && !textContent) {
      textContent = await describeImage(req.file.buffer, req.file.mimetype);
    }

    const wasTruncated = textContent !== null && textContent.length > DRAFT_TEXT_LIMIT;

    const [inserted] = await db
      .insert(projectFilesTable)
      .values({
        projectId,
        filename: req.file.originalname,
        mimeType: req.file.mimetype,
        textContent,
      })
      .returning();

    const draftText = await generateDraft(
      req.file.buffer,
      req.file.mimetype,
      textContent,
      {
        name: project.name,
        purpose: project.purpose ?? "",
        toneOfVoice: project.toneOfVoice ?? "",
        audience: project.audience ?? "",
      },
      language
    );

    res.status(201).json({
      id: inserted.id,
      filename: inserted.filename,
      mimeType: inserted.mimeType,
      hasText: inserted.textContent !== null,
      createdAt: inserted.createdAt.toISOString(),
      draftText: draftText ?? null,
      extractedText: textContent ?? null,
      truncated: wasTruncated,
    });
  }
);

// Re-generate draft text in a different language (uses stored textContent)
router.post(
  "/projects/:id/files/redraft",
  requireAuth,
  async (req, res): Promise<void> => {
    const projectId = parseInt(req.params.id as string, 10);
    if (isNaN(projectId)) {
      res.status(400).json({ error: "Invalid project id" });
      return;
    }

    const language: "danish" | "english" =
      req.body?.language === "english" ? "english" : "danish";

    const [project] = await db
      .select()
      .from(projectsTable)
      .where(and(eq(projectsTable.id, projectId), eq(projectsTable.userId, req.user!.id)));
    if (!project) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    const [latest] = await db
      .select({
        id: projectFilesTable.id,
        filename: projectFilesTable.filename,
        mimeType: projectFilesTable.mimeType,
        textContent: projectFilesTable.textContent,
      })
      .from(projectFilesTable)
      .where(eq(projectFilesTable.projectId, projectId))
      .orderBy(desc(projectFilesTable.createdAt))
      .limit(1);

    if (!latest) {
      res.status(404).json({ error: "NO_FILES" });
      return;
    }
    const isImage = latest.mimeType.startsWith("image/");

    if (isImage && !latest.textContent) {
      res.status(200).json({ draftText: null, imageOnly: true });
      return;
    }

    if (!latest.textContent) {
      res.status(200).json({ draftText: null });
      return;
    }

    const draftText = await generateDraft(
      Buffer.alloc(0),
      "text/plain",
      latest.textContent,
      {
        name: project.name,
        purpose: project.purpose ?? "",
        toneOfVoice: project.toneOfVoice ?? "",
        audience: project.audience ?? "",
      },
      language
    );

    res.json({ draftText: draftText ?? null });
  }
);

// Delete a file
router.delete("/projects/:id/files/:fileId", requireAuth, async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.id as string, 10);
  const fileId = parseInt(req.params.fileId as string, 10);
  if (isNaN(projectId) || isNaN(fileId)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [project] = await db
    .select({ id: projectsTable.id })
    .from(projectsTable)
    .where(and(eq(projectsTable.id, projectId), eq(projectsTable.userId, req.user!.id)));
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  await db
    .delete(projectFilesTable)
    .where(
      and(
        eq(projectFilesTable.id, fileId),
        eq(projectFilesTable.projectId, projectId)
      )
    );

  res.status(204).send();
});

export default router;
