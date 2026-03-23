import { Router, type IRouter } from "express";
import { createRequire } from "node:module";
import multer from "multer";
import { eq, and } from "drizzle-orm";
import { db, projectsTable, projectFilesTable } from "@workspace/db";
import { requireAuth } from "../middleware/auth";
import { openai } from "@workspace/integrations-openai-ai-server";

const require = createRequire(import.meta.url);
// pdf-parse v2 exports a class, not a function — must use { PDFParse }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { PDFParse } = require("pdf-parse") as {
  PDFParse: new (opts: { data: Buffer; verbosityLevel?: number }) => {
    getText: () => Promise<{ text: string }>;
  };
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
  try {
    if (mimeType === "application/pdf") {
      const parser = new PDFParse({ data: buffer, verbosityLevel: 0 });
      const parsed = await parser.getText();
      return parsed.text?.trim() || null;
    }
    if (mimeType === "text/plain") {
      return buffer.toString("utf-8").trim();
    }
    // Images — handled via vision in generateDraft
    return null;
  } catch (err) {
    console.error("[files] PDF extract error:", err);
    return null;
  }
}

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

    const systemPrompt = language === "danish"
      ? `Du er en content-assistent for brandet "${project.name}". Formål: ${project.purpose}. Tone: ${project.toneOfVoice}. Målgruppe: ${project.audience}. Du skriver altid på dansk.`
      : `You are a content assistant for the brand "${project.name}". Purpose: ${project.purpose}. Tone: ${project.toneOfVoice}. Audience: ${project.audience}.`;

    const instruction = language === "danish"
      ? `Ud fra det uploadede materiale skal du skrive et kort content-udkast på 3-5 sætninger. Fang kernebudskabet og omformuler det i brandets stemme og tone — kopiér ikke bare indholdet. Skriv kun selve udkastet. Ingen etiketter. Ingen forklaring. Ingen "Her er dit udkast:".`
      : `Based on the uploaded material, write a short content draft of 3-5 sentences. Capture the core message and rewrite it in the brand's voice and tone — do not just copy the content. Output only the draft itself. No labels. No explanation. No "Here is your draft:".`;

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
          content: `${instruction}\n\nMateriale:\n${textContent!.slice(0, 4000)}`,
        },
      ];
    }

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages,
      max_completion_tokens: 400,
    });

    return response.choices[0]?.message?.content?.trim() ?? null;
  } catch (err) {
    console.error("[files] draft generation error:", err);
    return null;
  }
}

// Extract raw text from a file (no project required — used in brand profile dialog)
router.post(
  "/api/extract-text",
  requireAuth,
  upload.single("file"),
  async (req, res): Promise<void> => {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }
    const text = await extractText(req.file.buffer, req.file.mimetype);
    res.json({ text: text ?? "" });
  }
);

// List files for a project
router.get("/projects/:id/files", requireAuth, async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) {
    res.status(400).json({ error: "Invalid project id" });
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
    const projectId = parseInt(req.params.id, 10);
    if (isNaN(projectId)) {
      res.status(400).json({ error: "Invalid project id" });
      return;
    }

    const [project] = await db
      .select()
      .from(projectsTable)
      .where(eq(projectsTable.id, projectId));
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

    const textContent = await extractText(req.file.buffer, req.file.mimetype);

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
    });
  }
);

// Delete a file
router.delete("/projects/:id/files/:fileId", requireAuth, async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.id, 10);
  const fileId = parseInt(req.params.fileId, 10);
  if (isNaN(projectId) || isNaN(fileId)) {
    res.status(400).json({ error: "Invalid id" });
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
