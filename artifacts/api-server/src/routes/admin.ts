import { Router, type IRouter } from "express";
import { eq, count } from "drizzle-orm";
import { db, usersTable, generationsTable, projectsTable, appSettingsTable } from "@workspace/db";
import { requireAdmin } from "../middleware/auth";

const router: IRouter = Router();

function computeTier(user: typeof usersTable.$inferSelect, generationsUsed: number): string {
  if (user.subscriptionStatus === "pro_active") return "pro";
  if (user.promoUnlocked) return "promo";
  const limit = 10 + (user.bonusGenerations ?? 0);
  if (generationsUsed < 5) return "trial";
  if (generationsUsed < limit) return "limited";
  return "locked";
}

router.get("/admin/users", requireAdmin, async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable);

  const usersWithStats = await Promise.all(
    users.map(async (user) => {
      const [row] = await db
        .select({ value: count() })
        .from(generationsTable)
        .where(eq(generationsTable.userId, user.id));

      const generationsUsed = Number(row?.value ?? 0);
      const tier = computeTier(user, generationsUsed);

      return {
        id: user.id,
        email: user.email,
        role: user.role ?? "user",
        tier,
        generationsUsed,
        createdAt: user.createdAt.toISOString(),
        subscriptionStatus: user.subscriptionStatus ?? null,
        subscriptionPlan: user.subscriptionPlan ?? null,
        promoCode: user.promoCode ?? null,
        promoUnlocked: user.promoUnlocked ?? false,
        emailVerified: user.emailVerified ?? false,
        active: user.active ?? true,
      };
    })
  );

  res.json({ users: usersWithStats });
});

router.patch("/admin/users/:id/toggle-active", requireAdmin, async (req, res): Promise<void> => {
  const userId = Number(req.params.id);

  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  if (userId === req.user!.id) {
    res.status(400).json({ error: "Cannot disable your own account" });
    return;
  }

  const [existing] = await db
    .select({ id: usersTable.id, active: usersTable.active })
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  if (!existing) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const newActive = !existing.active;
  await db
    .update(usersTable)
    .set({ active: newActive })
    .where(eq(usersTable.id, userId));

  res.json({ ok: true, userId, active: newActive });
});

router.delete("/admin/users/:id", requireAdmin, async (req, res): Promise<void> => {
  const userId = Number(req.params.id);

  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  if (userId === req.user!.id) {
    res.status(400).json({ error: "Cannot delete your own account" });
    return;
  }

  const [existing] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  if (!existing) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  await db.delete(generationsTable).where(eq(generationsTable.userId, userId));
  const userProjects = await db.select({ id: projectsTable.id }).from(projectsTable).where(eq(projectsTable.userId, userId));
  if (userProjects.length > 0) {
    await db.delete(projectsTable).where(eq(projectsTable.userId, userId));
  }
  await db.delete(usersTable).where(eq(usersTable.id, userId));

  res.json({ ok: true, userId });
});

router.get("/admin/settings", requireAdmin, async (_req, res): Promise<void> => {
  const settings = await db.select().from(appSettingsTable);
  const settingsMap: Record<string, string> = {};
  for (const s of settings) {
    settingsMap[s.key] = s.value;
  }
  res.json({ settings: settingsMap });
});

const ALLOWED_SETTINGS_KEYS = ["generation_limits_enabled"];

router.patch("/admin/settings", requireAdmin, async (req, res): Promise<void> => {
  const { key, value } = req.body ?? {};

  if (!key || typeof key !== "string" || typeof value !== "string") {
    res.status(400).json({ error: "Key and value are required" });
    return;
  }

  if (!ALLOWED_SETTINGS_KEYS.includes(key)) {
    res.status(400).json({ error: `Unknown setting key: ${key}` });
    return;
  }

  const [existing] = await db
    .select()
    .from(appSettingsTable)
    .where(eq(appSettingsTable.key, key));

  if (existing) {
    await db
      .update(appSettingsTable)
      .set({ value })
      .where(eq(appSettingsTable.key, key));
  } else {
    await db.insert(appSettingsTable).values({ key, value });
  }

  res.json({ ok: true, key, value });
});

router.get("/settings/generation-limits", async (_req, res): Promise<void> => {
  const [setting] = await db
    .select()
    .from(appSettingsTable)
    .where(eq(appSettingsTable.key, "generation_limits_enabled"));

  res.json({ enabled: setting?.value !== "false" });
});

export default router;
