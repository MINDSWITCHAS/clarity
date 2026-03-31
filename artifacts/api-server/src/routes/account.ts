import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, projectsTable, generationsTable } from "@workspace/db";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

router.put("/account/email", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const { email } = req.body as { email?: string };

  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "Email is required" });
    return;
  }
  const trimmed = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    res.status(400).json({ error: "Invalid email address" });
    return;
  }

  // Check if email is already taken by another user
  const existing = await db.select().from(usersTable).where(eq(usersTable.email, trimmed));
  if (existing.length > 0 && existing[0].id !== userId) {
    res.status(409).json({ error: "Email already in use" });
    return;
  }

  await db.update(usersTable).set({ email: trimmed }).where(eq(usersTable.id, userId));

  const [updated] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  res.json({ ok: true, email: updated.email });
});

router.delete("/account/data", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;

  await db.transaction(async (tx) => {
    await tx.delete(generationsTable).where(eq(generationsTable.userId, userId));
    await tx.delete(projectsTable).where(eq(projectsTable.userId, userId));
  });

  res.json({ ok: true });
});

router.delete("/account", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;

  await db.transaction(async (tx) => {
    await tx.delete(generationsTable).where(eq(generationsTable.userId, userId));
    await tx.delete(projectsTable).where(eq(projectsTable.userId, userId));
    await tx.delete(usersTable).where(eq(usersTable.id, userId));
  });

  res.clearCookie("token");
  res.json({ ok: true });
});

export default router;
