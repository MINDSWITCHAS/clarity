import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { eq, count } from "drizzle-orm";
import { db, usersTable, generationsTable } from "@workspace/db";
import { requireAuth, makeToken } from "../middleware/auth";

const router: IRouter = Router();

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

function computeTier(user: typeof usersTable.$inferSelect, generationsUsed: number): string {
  if (user.subscriptionStatus === "pro_active") return "pro";
  if (user.promoUnlocked) return "promo";
  if (generationsUsed < 5) return "trial";
  if (generationsUsed < 10) return "limited";
  return "locked";
}

router.post("/auth/signup", async (req, res): Promise<void> => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }
  if (typeof password !== "string" || password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  const emailLower = String(email).trim().toLowerCase();

  const [existing] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, emailLower));

  if (existing) {
    res.status(409).json({ error: "An account with this email already exists" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db
    .insert(usersTable)
    .values({ email: emailLower, passwordHash })
    .returning();

  const token = makeToken({ id: user.id, email: user.email });
  res.cookie("token", token, COOKIE_OPTS);
  res.status(201).json({ user: { id: user.id, email: user.email } });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  const emailLower = String(email).trim().toLowerCase();

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, emailLower));

  if (!user) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const valid = await bcrypt.compare(String(password), user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const token = makeToken({ id: user.id, email: user.email });
  res.cookie("token", token, COOKIE_OPTS);
  res.json({ user: { id: user.id, email: user.email } });
});

router.post("/auth/logout", (_req, res): void => {
  res.clearCookie("token");
  res.json({ ok: true });
});

router.get("/auth/me", requireAuth, async (req, res): Promise<void> => {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const [row] = await db
    .select({ value: count() })
    .from(generationsTable)
    .where(eq(generationsTable.userId, req.user.id));

  const generationsUsed = Number(row?.value ?? 0);
  const tier = computeTier(user, generationsUsed);

  res.json({
    user: {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
      generationsUsed,
      tier,
      promoDiscount: user.promoDiscount ?? 0,
      promoUnlocked: user.promoUnlocked ?? false,
      promoCode: user.promoCode ?? null,
      subscriptionStatus: user.subscriptionStatus ?? null,
      subscriptionPlan: user.subscriptionPlan ?? null,
    },
  });
});

export default router;
