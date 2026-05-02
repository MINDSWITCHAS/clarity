import { Router, type IRouter } from "express";
import { eq, count, gte, and, isNotNull, ne, sql, like, desc, inArray } from "drizzle-orm";
import { db, usersTable, generationsTable, projectsTable, appSettingsTable, featurePrioritiesTable, projectFilesTable, promoRedemptionsTable, promoCodesTable } from "@workspace/db";
import { requireAdmin, requireAuth } from "../middleware/auth";

const RECORDING_DURATION_KEY = "max_recording_duration_seconds";
const RECORDING_DURATION_DEFAULT_SECONDS = 300;
const RECORDING_DURATION_MIN_SECONDS = 30;
const RECORDING_DURATION_MAX_SECONDS = 3600;

const router: IRouter = Router();

function computeTier(user: typeof usersTable.$inferSelect, generationsUsed: number): string {
  if (user.role === "admin") return "pro";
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
        lastActiveAt: user.lastActiveAt?.toISOString() ?? null,
      };
    })
  );

  res.json({ users: usersWithStats });
});

router.get("/admin/stats", requireAdmin, async (_req, res): Promise<void> => {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [activeUsers7dRow] = await db
    .select({ value: count() })
    .from(usersTable)
    .where(gte(usersTable.lastActiveAt, sevenDaysAgo));

  const [newUsers7dRow] = await db
    .select({ value: count() })
    .from(usersTable)
    .where(gte(usersTable.createdAt, sevenDaysAgo));

  const [newUsers30dRow] = await db
    .select({ value: count() })
    .from(usersTable)
    .where(gte(usersTable.createdAt, thirtyDaysAgo));

  const [generationsMonthRow] = await db
    .select({ value: count() })
    .from(generationsTable)
    .where(gte(generationsTable.createdAt, monthStart));

  const [proUsersRow] = await db
    .select({ value: count() })
    .from(usersTable)
    .where(eq(usersTable.subscriptionStatus, "pro_active"));

  const [totalUsersRow] = await db
    .select({ value: count() })
    .from(usersTable);

  const proUsers = Number(proUsersRow?.value ?? 0);
  const totalUsers = Number(totalUsersRow?.value ?? 0);

  res.json({
    activeUsers7d: Number(activeUsers7dRow?.value ?? 0),
    newUsers7d: Number(newUsers7dRow?.value ?? 0),
    newUsers30d: Number(newUsers30dRow?.value ?? 0),
    generationsThisMonth: Number(generationsMonthRow?.value ?? 0),
    freeUsers: totalUsers - proUsers,
    proUsers,
    activeSubscriptions: proUsers,
  });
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
    .select({ id: usersTable.id, email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  if (!existing) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const adminEmail = req.user!.email;
  const targetEmail = existing.email;

  await db.transaction(async (tx) => {
    const userProjects = await tx
      .select({ id: projectsTable.id })
      .from(projectsTable)
      .where(eq(projectsTable.userId, userId));

    if (userProjects.length > 0) {
      const projectIds = userProjects.map((p) => p.id);
      await tx.delete(projectFilesTable).where(inArray(projectFilesTable.projectId, projectIds));
    }

    await tx.delete(generationsTable).where(eq(generationsTable.userId, userId));
    await tx.delete(promoRedemptionsTable).where(eq(promoRedemptionsTable.userId, userId));
    await tx.delete(projectsTable).where(eq(projectsTable.userId, userId));
    await tx.delete(usersTable).where(eq(usersTable.id, userId));
  });

  console.log(`[ADMIN] User ${adminEmail} deleted user ${targetEmail} (id=${userId}) at ${new Date().toISOString()}`);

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

const ALLOWED_SETTINGS_KEYS = ["generation_limits_enabled", RECORDING_DURATION_KEY];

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

  if (key === RECORDING_DURATION_KEY) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < RECORDING_DURATION_MIN_SECONDS || n > RECORDING_DURATION_MAX_SECONDS) {
      res.status(400).json({
        error: `${RECORDING_DURATION_KEY} must be an integer between ${RECORDING_DURATION_MIN_SECONDS} and ${RECORDING_DURATION_MAX_SECONDS} seconds`,
      });
      return;
    }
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

router.get("/admin/feedback", requireAdmin, async (req, res): Promise<void> => {
  try {
    const channel = req.query.channel as string | undefined;
    const search = req.query.search as string | undefined;

    const conditions = [];
    if (channel && channel !== "all") {
      conditions.push(eq(featurePrioritiesTable.triggeredFrom, channel));
    }
    if (search) {
      conditions.push(like(usersTable.email, `%${search.toLowerCase()}%`));
    }

    const results = await db
      .select({
        id: featurePrioritiesTable.id,
        userId: featurePrioritiesTable.userId,
        userEmail: usersTable.email,
        channel: featurePrioritiesTable.triggeredFrom,
        rankings: featurePrioritiesTable.rankings,
        priority1Feature: featurePrioritiesTable.priority1Feature,
        priority2Feature: featurePrioritiesTable.priority2Feature,
        priority3Feature: featurePrioritiesTable.priority3Feature,
        customText: featurePrioritiesTable.customFeatureText,
        status: featurePrioritiesTable.status,
        createdAt: featurePrioritiesTable.createdAt,
        updatedAt: featurePrioritiesTable.updatedAt,
      })
      .from(featurePrioritiesTable)
      .innerJoin(usersTable, eq(featurePrioritiesTable.userId, usersTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(featurePrioritiesTable.createdAt));

    res.json({
      feedback: results.map((r) => ({
        ...r,
        status: r.status ?? "new",
        createdAt: r.createdAt?.toISOString() ?? null,
        updatedAt: r.updatedAt?.toISOString() ?? null,
      })),
    });
  } catch (err) {
    console.error("[admin] GET feedback error:", err);
    res.status(500).json({ error: "Failed to fetch feedback" });
  }
});

const VALID_FEEDBACK_STATUSES = ["new", "reviewed", "in_progress", "planned"];

router.patch("/admin/feedback/:id", requireAdmin, async (req, res): Promise<void> => {
  try {
    const feedbackId = Number(req.params.id);
    if (isNaN(feedbackId)) {
      res.status(400).json({ error: "Invalid feedback ID" });
      return;
    }

    const { status } = req.body as { status?: string };
    if (!status || !VALID_FEEDBACK_STATUSES.includes(status)) {
      res.status(400).json({ error: "Invalid status" });
      return;
    }

    const [existing] = await db
      .select({ id: featurePrioritiesTable.id })
      .from(featurePrioritiesTable)
      .where(eq(featurePrioritiesTable.id, feedbackId));

    if (!existing) {
      res.status(404).json({ error: "Feedback not found" });
      return;
    }

    await db
      .update(featurePrioritiesTable)
      .set({ status })
      .where(eq(featurePrioritiesTable.id, feedbackId));

    const [updated] = await db
      .select({
        id: featurePrioritiesTable.id,
        userId: featurePrioritiesTable.userId,
        userEmail: usersTable.email,
        channel: featurePrioritiesTable.triggeredFrom,
        rankings: featurePrioritiesTable.rankings,
        priority1Feature: featurePrioritiesTable.priority1Feature,
        priority2Feature: featurePrioritiesTable.priority2Feature,
        priority3Feature: featurePrioritiesTable.priority3Feature,
        customText: featurePrioritiesTable.customFeatureText,
        status: featurePrioritiesTable.status,
        createdAt: featurePrioritiesTable.createdAt,
        updatedAt: featurePrioritiesTable.updatedAt,
      })
      .from(featurePrioritiesTable)
      .innerJoin(usersTable, eq(featurePrioritiesTable.userId, usersTable.id))
      .where(eq(featurePrioritiesTable.id, feedbackId));

    res.json({
      ...updated,
      status: updated.status ?? "new",
      createdAt: updated.createdAt?.toISOString() ?? null,
      updatedAt: updated.updatedAt?.toISOString() ?? null,
    });
  } catch (err) {
    console.error("[admin] PATCH feedback error:", err);
    res.status(500).json({ error: "Failed to update feedback" });
  }
});

router.get("/admin/promo-codes", requireAdmin, async (_req, res): Promise<void> => {
  try {
    const codes = await db
      .select({
        id: promoCodesTable.id,
        code: promoCodesTable.code,
        type: promoCodesTable.type,
        discountPercent: promoCodesTable.discountPercent,
        isActive: promoCodesTable.isActive,
        expiresAt: promoCodesTable.expiresAt,
        maxUses: promoCodesTable.maxUses,
        usesCount: promoCodesTable.usesCount,
        createdAt: promoCodesTable.createdAt,
      })
      .from(promoCodesTable)
      .orderBy(desc(promoCodesTable.createdAt));

    res.json({
      codes: codes.map((c) => ({
        ...c,
        expiresAt: c.expiresAt?.toISOString() ?? null,
        createdAt: c.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("[admin] GET promo-codes error:", err);
    res.status(500).json({ error: "Failed to fetch promo codes" });
  }
});

router.post("/admin/promo-codes", requireAdmin, async (req, res): Promise<void> => {
  try {
    const { code, discount_percent, valid_days } = req.body ?? {};

    const trimmedCode = typeof code === "string" ? code.toUpperCase().trim() : "";
    if (!trimmedCode) {
      res.status(400).json({ error: "Code is required" });
      return;
    }

    const pct = Number(discount_percent);
    if (!Number.isInteger(pct) || pct < 1 || pct > 100) {
      res.status(400).json({ error: "discount_percent must be an integer between 1 and 100" });
      return;
    }

    const days = Number(valid_days);
    if (!Number.isInteger(days) || days < 1) {
      res.status(400).json({ error: "valid_days must be an integer >= 1" });
      return;
    }

    const [existing] = await db
      .select({ id: promoCodesTable.id })
      .from(promoCodesTable)
      .where(eq(promoCodesTable.code, trimmedCode));

    if (existing) {
      res.status(409).json({ error: "A promo code with this name already exists" });
      return;
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + days);

    const [inserted] = await db
      .insert(promoCodesTable)
      .values({
        code: trimmedCode,
        type: "discount",
        discountPercent: pct,
        isActive: true,
        expiresAt,
        maxUses: null,
        usesCount: 0,
      })
      .returning();

    res.json({
      ok: true,
      code: {
        ...inserted,
        expiresAt: inserted.expiresAt?.toISOString() ?? null,
        createdAt: inserted.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("[admin] POST promo-codes error:", err);
    res.status(500).json({ error: "Failed to create promo code" });
  }
});

router.delete("/admin/promo-codes/:id", requireAdmin, async (req, res): Promise<void> => {
  try {
    const id = Number(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid ID" });
      return;
    }

    const [existing] = await db
      .select({ id: promoCodesTable.id })
      .from(promoCodesTable)
      .where(eq(promoCodesTable.id, id));

    if (!existing) {
      res.status(404).json({ error: "Promo code not found" });
      return;
    }

    await db.delete(promoCodesTable).where(eq(promoCodesTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error("[admin] DELETE promo-codes error:", err);
    res.status(500).json({ error: "Failed to delete promo code" });
  }
});

router.get("/settings/generation-limits", async (_req, res): Promise<void> => {
  const [setting] = await db
    .select()
    .from(appSettingsTable)
    .where(eq(appSettingsTable.key, "generation_limits_enabled"));

  res.json({ enabled: setting?.value !== "false" });
});

router.get("/settings/recording-duration", requireAuth, async (_req, res): Promise<void> => {
  const [setting] = await db
    .select()
    .from(appSettingsTable)
    .where(eq(appSettingsTable.key, RECORDING_DURATION_KEY));

  const parsed = setting ? Number(setting.value) : NaN;
  const seconds = Number.isInteger(parsed) && parsed >= RECORDING_DURATION_MIN_SECONDS && parsed <= RECORDING_DURATION_MAX_SECONDS
    ? parsed
    : RECORDING_DURATION_DEFAULT_SECONDS;

  res.json({
    maxRecordingDurationSeconds: seconds,
    minSeconds: RECORDING_DURATION_MIN_SECONDS,
    maxSeconds: RECORDING_DURATION_MAX_SECONDS,
  });
});

export default router;
