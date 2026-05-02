import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import { eq, count, and, gt } from "drizzle-orm";
import { db, usersTable, generationsTable, passwordResetTokensTable } from "@workspace/db";
import { requireAuth, makeToken } from "../middleware/auth";
import { sendPasswordResetEmail, sendVerificationEmail, sendAdminNotification, getAppUrl } from "../lib/email";

const router: IRouter = Router();

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

function hashToken(plain: string): string {
  return createHash("sha256").update(plain).digest("hex");
}

function computeTier(user: typeof usersTable.$inferSelect, generationsUsed: number): string {
  if (user.role === "admin") return "pro";
  if (user.subscriptionStatus === "pro_active") return "pro";
  if (user.promoUnlocked) return "promo";
  const limit = 10 + (user.bonusGenerations ?? 0);
  if (generationsUsed < 5) return "trial";
  if (generationsUsed < limit) return "limited";
  return "locked";
}

// ── Signup ─────────────────────────────────────────────────────────────────────

router.post("/auth/signup", async (req, res): Promise<void> => {
  const { email, password, locale } = req.body ?? {};
  const emailLocale = locale === "en" ? "en" : "da";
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

  // Generate email verification token
  const plainToken = randomBytes(32).toString("hex");
  const hashedToken = hashToken(plainToken);
  const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  await db.insert(usersTable).values({
    email: emailLower,
    passwordHash,
    emailVerified: false,
    emailVerificationToken: hashedToken,
    emailVerificationExpires: verificationExpires,
  });

  // Send verification email (non-blocking — user gets the success response even if email fails)
  try {
    await sendVerificationEmail(emailLower, plainToken, emailLocale);
  } catch (err) {
    console.error("Failed to send verification email during signup:", err);
  }

  // Notify admin about new signup (non-blocking)
  void sendAdminNotification({
    kind: "new_user",
    userEmail: emailLower,
    details: { Sprog: emailLocale === "da" ? "Dansk" : "English" },
  }).catch((err) => console.error("Admin notify (new_user) failed:", err));

  res.status(201).json({ ok: true, requiresVerification: true });
});

// ── Login ──────────────────────────────────────────────────────────────────────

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

  if (user.active === false) {
    res.status(403).json({
      error: "Your account has been disabled. Contact support for assistance.",
      code: "ACCOUNT_DISABLED",
    });
    return;
  }

  if (!user.emailVerified) {
    res.status(403).json({
      error: "Please verify your email before logging in. Check your inbox for a verification link.",
      code: "EMAIL_NOT_VERIFIED",
    });
    return;
  }

  await db
    .update(usersTable)
    .set({ lastActiveAt: new Date() })
    .where(eq(usersTable.id, user.id));

  const token = makeToken({ id: user.id, email: user.email });
  res.cookie("token", token, COOKIE_OPTS);
  res.json({ user: { id: user.id, email: user.email } });
});

// ── Logout ─────────────────────────────────────────────────────────────────────

router.post("/auth/logout", (_req, res): void => {
  res.clearCookie("token");
  res.json({ ok: true });
});

// ── Verify email ───────────────────────────────────────────────────────────────

router.get("/auth/verify-email", async (req, res): Promise<void> => {
  const { token } = req.query;
  if (!token || typeof token !== "string") {
    res.status(400).json({ error: "Invalid verification token" });
    return;
  }

  const hashedToken = hashToken(token);
  const now = new Date();

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.emailVerificationToken, hashedToken));

  if (!user) {
    res.status(400).json({ error: "This verification link is invalid or has already been used." });
    return;
  }

  if (user.emailVerificationExpires && user.emailVerificationExpires < now) {
    res.status(400).json({ error: "This verification link has expired. Please request a new one.", code: "LINK_EXPIRED" });
    return;
  }

  await db
    .update(usersTable)
    .set({
      emailVerified: true,
      emailVerificationToken: null,
      emailVerificationExpires: null,
    })
    .where(eq(usersTable.id, user.id));

  // Auto-login after verification
  const authToken = makeToken({ id: user.id, email: user.email });
  res.cookie("token", authToken, COOKIE_OPTS);
  res.json({ ok: true });
});

// ── Resend verification ────────────────────────────────────────────────────────

router.post("/auth/resend-verification", async (req, res): Promise<void> => {
  const { email, locale } = req.body ?? {};
  const emailLocale = locale === "en" ? "en" : "da";
  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "Email is required" });
    return;
  }

  const emailLower = email.trim().toLowerCase();

  // Always respond success to prevent enumeration
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, emailLower));

  if (user && !user.emailVerified) {
    const plainToken = randomBytes(32).toString("hex");
    const hashedToken = hashToken(plainToken);
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await db
      .update(usersTable)
      .set({
        emailVerificationToken: hashedToken,
        emailVerificationExpires: verificationExpires,
      })
      .where(eq(usersTable.id, user.id));

    try {
      await sendVerificationEmail(emailLower, plainToken, emailLocale);
    } catch (err) {
      console.error("Failed to resend verification email:", err);
    }
  }

  res.json({ ok: true });
});

// ── Forgot password ────────────────────────────────────────────────────────────

router.post("/auth/forgot-password", async (req, res): Promise<void> => {
  const { email, locale } = req.body ?? {};
  const emailLocale = locale === "en" ? "en" : "da";
  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "Email is required" });
    return;
  }

  const emailLower = email.trim().toLowerCase();

  // Always respond success to prevent email enumeration
  const [user] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, emailLower));

  if (user) {
    // Delete any existing tokens for this user
    await db
      .delete(passwordResetTokensTable)
      .where(eq(passwordResetTokensTable.userId, user.id));

    const plainToken = randomBytes(32).toString("hex");
    const hashedToken = hashToken(plainToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db.insert(passwordResetTokensTable).values({
      userId: user.id,
      token: hashedToken,
      expiresAt,
    });

    const resetUrl = `${getAppUrl()}/auth?reset=${plainToken}`;
    console.log(`[DEV] Password reset link for ${emailLower}: ${resetUrl}`);

    try {
      await sendPasswordResetEmail(emailLower, plainToken, emailLocale);
    } catch (err) {
      console.error("Failed to send password reset email (link logged above):", err);
    }
  }

  res.json({ ok: true });
});

// ── Reset password ─────────────────────────────────────────────────────────────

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

  const hashedToken = hashToken(token);
  const now = new Date();

  const [row] = await db
    .select()
    .from(passwordResetTokensTable)
    .where(
      and(
        eq(passwordResetTokensTable.token, hashedToken),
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

// ── Change password (authenticated) ───────────────────────────────────────────

router.post("/auth/change-password", requireAuth, async (req, res): Promise<void> => {
  const { currentPassword, newPassword } = req.body ?? {};

  if (!currentPassword || typeof currentPassword !== "string") {
    res.status(400).json({ error: "MISSING_CURRENT_PASSWORD" });
    return;
  }
  if (!newPassword || typeof newPassword !== "string" || newPassword.length < 8) {
    res.status(400).json({ error: "PASSWORD_TOO_SHORT" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  if (!user) {
    res.status(404).json({ error: "USER_NOT_FOUND" });
    return;
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    res.status(400).json({ error: "INVALID_CURRENT_PASSWORD" });
    return;
  }

  const newHash = await bcrypt.hash(newPassword, 12);
  await db
    .update(usersTable)
    .set({ passwordHash: newHash })
    .where(eq(usersTable.id, user.id));

  res.json({ ok: true });
});

// ── Me ────────────────────────────────────────────────────────────────────────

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
      role: user.role ?? "user",
      promoDiscount: user.promoDiscount ?? 0,
      promoUnlocked: user.promoUnlocked ?? false,
      promoCode: user.promoCode ?? null,
      bonusGenerations: user.bonusGenerations ?? 0,
      subscriptionStatus: user.subscriptionStatus ?? null,
      subscriptionPlan: user.subscriptionPlan ?? null,
      subscriptionCurrentPeriodEnd: user.subscriptionCurrentPeriodEnd?.toISOString() ?? null,
    },
  });
});

// ── Temporary magic login (one-time use, expires after first access) ────────────
const MAGIC_TOKEN = "b6a06898938932d1317a2f6f1c4653b80d523e5c63a8d20d";
let magicUsed = false;

router.get("/auth/magic", async (req, res): Promise<void> => {
  const { token } = req.query;
  if (magicUsed || token !== MAGIC_TOKEN) {
    res.status(403).send("Link er ugyldigt eller allerede brugt.");
    return;
  }
  magicUsed = true;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, 7));
  if (!user) { res.status(404).send("Bruger ikke fundet."); return; }
  const jwtToken = makeToken({ id: user.id, email: user.email });
  res.cookie("token", jwtToken, COOKIE_OPTS);
  res.redirect("/");
});

export default router;
