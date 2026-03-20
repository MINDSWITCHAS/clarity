import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { eq, count, and, gt } from "drizzle-orm";
import { db, usersTable, generationsTable, passwordResetTokensTable } from "@workspace/db";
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

router.post("/auth/forgot-password", async (req, res): Promise<void> => {
  const { email } = req.body ?? {};
  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "Email is required" });
    return;
  }

  const emailLower = email.trim().toLowerCase();

  // Always respond with success to prevent email enumeration
  const [user] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, emailLower));

  if (user) {
    // Delete any existing unused tokens for this user
    await db
      .delete(passwordResetTokensTable)
      .where(eq(passwordResetTokensTable.userId, user.id));

    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db.insert(passwordResetTokensTable).values({
      userId: user.id,
      token,
      expiresAt,
    });

    const domain = process.env.REPLIT_DEV_DOMAIN ?? process.env.REPLIT_DOMAINS?.split(",")[0] ?? "localhost:5173";
    const resetUrl = `https://${domain}/?reset=${token}`;

    console.log(`\n🔐 PASSWORD RESET REQUESTED\n   Email: ${emailLower}\n   Link: ${resetUrl}\n   Expires: ${expiresAt.toISOString()}\n`);
  }

  // Always return 200 regardless of whether user exists
  res.json({ ok: true });
});

router.post("/auth/reset-password", async (req, res): Promise<void> => {
  const { token, password } = req.body ?? {};

  if (!token || typeof token !== "string") {
    res.status(400).json({ error: "Invalid reset token" });
    return;
  }
  if (!password || typeof password !== "string" || password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  const now = new Date();

  const [row] = await db
    .select()
    .from(passwordResetTokensTable)
    .where(
      and(
        eq(passwordResetTokensTable.token, token),
        gt(passwordResetTokensTable.expiresAt, now)
      )
    );

  if (!row || row.usedAt) {
    res.status(400).json({ error: "This reset link has expired or already been used." });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await db
    .update(usersTable)
    .set({ passwordHash })
    .where(eq(usersTable.id, row.userId));

  await db
    .update(passwordResetTokensTable)
    .set({ usedAt: now })
    .where(eq(passwordResetTokensTable.id, row.id));

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, row.userId));

  if (user) {
    const authToken = makeToken({ id: user.id, email: user.email });
    res.cookie("token", authToken, COOKIE_OPTS);
  }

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
