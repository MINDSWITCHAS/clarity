import { Router, type IRouter } from "express";
import { createRequire } from "node:module";
import multer from "multer";
import { eq, and } from "drizzle-orm";
import { db, projectsTable, projectFilesTable } from "@workspace/db";
import { requireAuth } from "../middleware/auth";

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
    // Images — no text extraction for now
    return null;
  } catch (err) {
    console.error("[files] PDF extract error:", err);
    return null;
  }
}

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

    res.status(201).json({
      id: inserted.id,
      filename: inserted.filename,
      mimeType: inserted.mimeType,
      hasText: inserted.textContent !== null,
      createdAt: inserted.createdAt.toISOString(),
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
