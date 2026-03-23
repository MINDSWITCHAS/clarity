import { Router, type IRouter } from "express";
import { db, featurePrioritiesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

router.post("/feature-priorities", requireAuth, async (req, res) => {
  try {
    const { rankings } = req.body as { rankings: Record<string, number> };
    if (!rankings || typeof rankings !== "object") {
      return res.status(400).json({ error: "rankings required" });
    }

    await db.insert(featurePrioritiesTable).values({
      userId: req.user!.id,
      rankings,
    });

    res.status(201).json({ ok: true });
  } catch (err) {
    console.error("[feature-priorities] POST error:", err);
    res.status(500).json({ error: "Failed to save priorities" });
  }
});

router.get("/feature-priorities/summary", requireAuth, async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(featurePrioritiesTable)
      .orderBy(desc(featurePrioritiesTable.createdAt));

    const counts: Record<string, number> = {};
    for (const row of rows) {
      const rankings = row.rankings as Record<string, number>;
      for (const [featureId, rank] of Object.entries(rankings)) {
        if (rank === 1) {
          counts[featureId] = (counts[featureId] ?? 0) + 1;
        }
      }
    }

    res.json({ totalSubmissions: rows.length, topPriorityCount: counts });
  } catch (err) {
    console.error("[feature-priorities] GET summary error:", err);
    res.status(500).json({ error: "Failed to fetch summary" });
  }
});

export default router;
