import { Router, type IRouter } from "express";
import { db, generationsTable } from "@workspace/db";
import { and, desc, eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

router.get("/generations", requireAuth, async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(generationsTable)
      .where(eq(generationsTable.userId, req.user!.id))
      .orderBy(desc(generationsTable.createdAt))
      .limit(200);
    res.json(rows);
  } catch (err) {
    console.error("[generations] GET error:", err);
    res.status(500).json({ error: "Failed to fetch generations" });
  }
});

router.post("/generations", requireAuth, async (req, res) => {
  try {
    const { projectId, projectName, inputText, language, outputs } = req.body;
    const [row] = await db
      .insert(generationsTable)
      .values({ projectId, projectName, inputText, language, outputs, userId: req.user!.id })
      .returning();
    res.status(201).json(row);
  } catch (err) {
    console.error("[generations] POST error:", err);
    res.status(500).json({ error: "Failed to save generation" });
  }
});

router.delete("/generations/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    await db
      .delete(generationsTable)
      .where(and(eq(generationsTable.id, id), eq(generationsTable.userId, req.user!.id)));
    res.status(204).end();
  } catch (err) {
    console.error("[generations] DELETE error:", err);
    res.status(500).json({ error: "Failed to delete generation" });
  }
});

export default router;
