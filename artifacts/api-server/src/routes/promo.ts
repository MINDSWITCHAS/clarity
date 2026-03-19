import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, usersTable, promoCodesTable } from "@workspace/db";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

router.post("/promo/apply", requireAuth, async (req, res): Promise<void> => {
  const { code } = req.body ?? {};

  if (!code || typeof code !== "string") {
    res.status(400).json({ error: "Code is required" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (user.promoCode) {
    res.status(409).json({ error: "ALREADY_APPLIED", message: "A promo code is already active on your account" });
    return;
  }

  const [promo] = await db
    .select()
    .from(promoCodesTable)
    .where(eq(promoCodesTable.code, code.toUpperCase().trim()));

  if (!promo) {
    res.status(404).json({ error: "INVALID_CODE", message: "Invalid promo code" });
    return;
  }

  if (!promo.isActive) {
    res.status(400).json({ error: "INACTIVE_CODE", message: "This code is not active" });
    return;
  }

  if (promo.expiresAt && new Date(promo.expiresAt) < new Date()) {
    res.status(400).json({ error: "EXPIRED_CODE", message: "This code has expired" });
    return;
  }

  if (promo.maxUses !== null && promo.usesCount >= promo.maxUses) {
    res.status(400).json({ error: "MAX_USES_REACHED", message: "This code has reached its maximum uses" });
    return;
  }

  const promoUnlocked = promo.discountPercent === 100;

  await db
    .update(usersTable)
    .set({
      promoCode: promo.code,
      promoDiscount: promo.discountPercent,
      promoUnlocked,
    })
    .where(eq(usersTable.id, req.user.id));

  await db
    .update(promoCodesTable)
    .set({ usesCount: promo.usesCount + 1 })
    .where(eq(promoCodesTable.id, promo.id));

  res.json({
    ok: true,
    discount: promo.discountPercent,
    unlocked: promoUnlocked,
    code: promo.code,
  });
});

router.get("/promo/status", requireAuth, async (req, res): Promise<void> => {
  const [user] = await db
    .select({
      promoCode: usersTable.promoCode,
      promoDiscount: usersTable.promoDiscount,
      promoUnlocked: usersTable.promoUnlocked,
    })
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  res.json({
    promoCode: user?.promoCode ?? null,
    promoDiscount: user?.promoDiscount ?? 0,
    promoUnlocked: user?.promoUnlocked ?? false,
  });
});

export default router;
