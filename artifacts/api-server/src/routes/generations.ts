import { Router, type IRouter } from "express";
import { db, generationsTable, projectsTable } from "@workspace/db";
import { and, desc, eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

const POST_TYPE_RULES: Array<{ type: string; regex: RegExp }> = [
  { type: "Case", regex: /\bcase\b|case study|kundecas|kundehistorie|customer story/i },
  { type: "Sales", regex: /\btilbud\b|\bsalgstilbud\b|\boffer\b|\bkøb\b|\bbuy now\b|\bkampagne\b|\bcampaign\b|\bdiscount\b|\brabat\b/i },
  { type: "Opinion", regex: /\bmin mening\b|\bholdning\b|\bopinion\b|\bsynes jeg\b|\bi think\b|\bi believe\b|\btror jeg\b|\bstandpoint\b/i },
  { type: "Behind the scenes", regex: /bag kuliss|behind the scenes|\bhverdagen\b|\bdagligdag\b|\bbackstage\b/i },
  { type: "Educational", regex: /\blær\b|\bhow to\b|\bguide\b|\btrin for trin\b|\bstep by step\b|\btutorial\b|\buddan\b|\bexplain\b|\bintroduc\b/i },
  { type: "Personal", regex: /\bpersonlig\b|\bmin oplevelse\b|\bmy journey\b|\bmy story\b|\bpersonal experience\b|\bI realized\b|\bjeg lærte\b/i },
];

function classifyPostType(inputText: string): string {
  for (const { type, regex } of POST_TYPE_RULES) {
    if (regex.test(inputText)) return type;
  }
  return "Professional insight";
}

router.get("/generations", requireAuth, async (req, res) => {
  try {
    const roleSlug = typeof req.query.roleSlug === "string" ? req.query.roleSlug : undefined;
    const conditions = [eq(generationsTable.userId, req.user!.id)];
    if (roleSlug) conditions.push(eq(generationsTable.roleSlug, roleSlug));
    const rows = await db
      .select()
      .from(generationsTable)
      .where(and(...conditions))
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
    const { projectId, projectName, inputText, language, outputs, roleSlug, channel } = req.body;
    if (projectId !== undefined && projectId !== null) {
      const [project] = await db
        .select({ id: projectsTable.id })
        .from(projectsTable)
        .where(and(eq(projectsTable.id, Number(projectId)), eq(projectsTable.userId, req.user!.id)));
      if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
      }
    }
    const postType = classifyPostType(inputText ?? "");
    const [row] = await db
      .insert(generationsTable)
      .values({ projectId, projectName, inputText, language, outputs, userId: req.user!.id, postType, roleSlug: roleSlug ?? null, channel: channel ?? null })
      .returning();
    res.status(201).json(row);
  } catch (err) {
    console.error("[generations] POST error:", err);
    res.status(500).json({ error: "Failed to save generation" });
  }
});

router.patch("/generations/:id", requireAuth, async (req, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const { postType, performanceSignal, selectedHook, selectedHookType, publishedAt } = req.body as {
      postType?: string;
      performanceSignal?: string;
      selectedHook?: string;
      selectedHookType?: string;
      publishedAt?: string;
    };
    const updates: Record<string, unknown> = {};
    if (postType) updates.postType = postType;
    if (performanceSignal) updates.performanceSignal = performanceSignal;
    if (selectedHook !== undefined) updates.selectedHook = selectedHook;
    if (selectedHookType !== undefined) updates.selectedHookType = selectedHookType;
    if (publishedAt !== undefined) updates.publishedAt = publishedAt ? new Date(publishedAt) : null;
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "No valid fields to update" });
      return;
    }
    await db
      .update(generationsTable)
      .set(updates)
      .where(and(eq(generationsTable.id, id), eq(generationsTable.userId, req.user!.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error("[generations] PATCH error:", err);
    res.status(500).json({ error: "Failed to update generation" });
  }
});

router.delete("/generations/:id", requireAuth, async (req, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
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
