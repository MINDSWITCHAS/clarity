import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, projectsTable, generationsTable } from "@workspace/db";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

router.delete("/account/data", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;

  await db.delete(generationsTable).where(eq(generationsTable.userId, userId));
  await db.delete(projectsTable).where(eq(projectsTable.userId, userId));

  res.json({ ok: true });
});

router.delete("/account", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;

  await db.delete(generationsTable).where(eq(generationsTable.userId, userId));
  await db.delete(projectsTable).where(eq(projectsTable.userId, userId));
  await db.delete(usersTable).where(eq(usersTable.id, userId));

  res.clearCookie("token");
  res.json({ ok: true });
});

export default router;
