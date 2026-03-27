import { Router, type IRouter } from "express";
import { eq, count } from "drizzle-orm";
import { db, usersTable, generationsTable } from "@workspace/db";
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
      };
    })
  );

  res.json({ users: usersWithStats });
});

router.patch("/admin/users/:id/role", requireAdmin, async (req, res): Promise<void> => {
  const userId = Number(req.params.id);
  const { role } = req.body ?? {};

  if (!role || !["admin", "user"].includes(role)) {
    res.status(400).json({ error: "Role must be 'admin' or 'user'" });
    return;
  }

  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  if (userId === req.user!.id) {
    res.status(400).json({ error: "Cannot change your own role" });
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

  await db
    .update(usersTable)
    .set({ role })
    .where(eq(usersTable.id, userId));

  res.json({ ok: true, userId, role });
});

export default router;
