import { Router, type IRouter } from "express";
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { requireAuth, requireAdmin } from "../middleware/auth";

const router: IRouter = Router();

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  const prefix = key.slice(0, 12);
  const isTest = key.startsWith("sk_test_");
  const isLive = key.startsWith("sk_live_");
  if (!isTest && !isLive) {
    console.warn(`[Stripe] WARNING: Key prefix "${prefix}..." does not look like a valid Stripe key`);
  } else {
    console.log(`[Stripe] Mode: ${isTest ? "TEST ✓" : "LIVE ⚠️"} (key: ${prefix}...)`);
  }
  return new Stripe(key, { apiVersion: "2026-02-25.clover" });
}

function getAppUrl(): string {
  return (
    process.env.APP_URL ??
    (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null) ??
    "http://localhost:5173"
  );
}

// ── Billing status ─────────────────────────────────────────────────────────────

router.get("/billing/status", requireAuth, async (req, res): Promise<void> => {
  const [user] = await db
    .select({
      subscriptionStatus: usersTable.subscriptionStatus,
      subscriptionPlan: usersTable.subscriptionPlan,
      subscriptionCurrentPeriodEnd: usersTable.subscriptionCurrentPeriodEnd,
      stripeCustomerId: usersTable.stripeCustomerId,
      promoCode: usersTable.promoCode,
      promoDiscount: usersTable.promoDiscount,
      promoUnlocked: usersTable.promoUnlocked,
    })
    .from(usersTable)
    .where(eq(usersTable.id, req.user!.id));

  res.json({
    subscriptionStatus: user?.subscriptionStatus ?? null,
    subscriptionPlan: user?.subscriptionPlan ?? null,
    subscriptionCurrentPeriodEnd: user?.subscriptionCurrentPeriodEnd ?? null,
    hasStripeCustomer: !!user?.stripeCustomerId,
    promoCode: user?.promoCode ?? null,
    promoDiscount: user?.promoDiscount ?? 0,
    promoUnlocked: user?.promoUnlocked ?? false,
  });
});

// ── Checkout session ───────────────────────────────────────────────────────────

router.post("/billing/checkout", requireAuth, async (req, res): Promise<void> => {
  const { plan } = req.body ?? {};

  if (plan !== "monthly" && plan !== "annual") {
    res.status(400).json({ error: "Invalid plan. Must be 'monthly' or 'annual'" });
    return;
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    console.error("STRIPE_SECRET_KEY is not configured");
    res.status(503).json({ error: "Payment service is not configured. Please contact support." });
    return;
  }

  // NOTE: The env var names are swapped relative to the actual Stripe Price intervals.
  // STRIPE_PRICE_MONTHLY_ID contains a yearly price (990 DKK/year).
  // STRIPE_PRICE_ANNUAL_ID contains a monthly price (149 DKK/month).
  // We map by the actual Stripe interval, not the env var name.
  const priceId = plan === "monthly"
    ? process.env.STRIPE_PRICE_ANNUAL_ID
    : process.env.STRIPE_PRICE_MONTHLY_ID;

  if (!priceId) {
    console.error(`STRIPE_PRICE_${plan.toUpperCase()}_ID is not configured`);
    res.status(503).json({ error: "Payment plan is not configured. Please contact support." });
    return;
  }

  try {
    const stripe = getStripe();
    const appUrl = getAppUrl();

    const [user] = await db
      .select({ stripeCustomerId: usersTable.stripeCustomerId, email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, req.user!.id));

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${appUrl}/?billing=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/?billing=cancel`,
      metadata: {
        userId: String(req.user!.id),
        plan,
      },
      subscription_data: {
        metadata: {
          userId: String(req.user!.id),
          plan,
        },
      },
    };

    // Re-use existing Stripe customer if available
    if (user?.stripeCustomerId) {
      sessionParams.customer = user.stripeCustomerId;
    } else {
      sessionParams.customer_email = req.user!.email;
    }

    const session = await stripe.checkout.sessions.create(sessionParams);

    res.json({ url: session.url });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create checkout session";
    console.error("Stripe checkout error:", err);
    res.status(500).json({ error: msg });
  }
});

// ── Customer Portal ────────────────────────────────────────────────────────────

router.post("/billing/portal", requireAuth, async (req, res): Promise<void> => {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    res.status(503).json({ error: "Payment service is not configured." });
    return;
  }

  try {
    const stripe = getStripe();
    const appUrl = getAppUrl();

    const [user] = await db
      .select({ stripeCustomerId: usersTable.stripeCustomerId })
      .from(usersTable)
      .where(eq(usersTable.id, req.user!.id));

    let customerId = user?.stripeCustomerId;

    // If no Stripe customer exists yet, create one so the portal can open
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: req.user!.email,
        metadata: { userId: String(req.user!.id) },
      });
      customerId = customer.id;
      await db
        .update(usersTable)
        .set({ stripeCustomerId: customerId })
        .where(eq(usersTable.id, req.user!.id));
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${appUrl}/`,
    });

    res.json({ url: session.url });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to open billing portal";
    console.error("Stripe portal error:", err);
    res.status(500).json({ error: msg });
  }
});

// ── Verify checkout session (immediate post-checkout confirmation) ─────────────

router.post("/billing/verify-session", requireAuth, async (req, res): Promise<void> => {
  const { sessionId } = req.body ?? {};

  if (!sessionId || typeof sessionId !== "string") {
    res.status(400).json({ error: "sessionId is required" });
    return;
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription"],
    });

    const metaUserId = session.metadata?.userId ? Number(session.metadata.userId) : null;
    if (metaUserId !== req.user!.id) {
      res.status(403).json({ error: "Session does not belong to this user" });
      return;
    }

    if (session.payment_status !== "paid") {
      res.json({ verified: false, reason: "payment_not_completed" });
      return;
    }

    const customerId = typeof session.customer === "string"
      ? session.customer
      : session.customer?.id ?? null;
    const plan = (session.metadata?.plan as "monthly" | "annual") ?? "monthly";

    const updates: Partial<typeof usersTable.$inferInsert> = {
      subscriptionStatus: "pro_active",
      subscriptionPlan: plan,
    };

    if (customerId) {
      updates.stripeCustomerId = customerId;
    }

    const sub = session.subscription;
    if (sub && typeof sub === "object" && "current_period_end" in sub) {
      const periodEnd = (sub as { current_period_end: number }).current_period_end;
      updates.subscriptionCurrentPeriodEnd = new Date(periodEnd * 1000);
    }

    await db.update(usersTable).set(updates).where(eq(usersTable.id, req.user!.id));

    console.log(`✅ verify-session — user ${req.user!.id} confirmed Pro (session: ${sessionId})`);

    res.json({ verified: true, tier: "pro" });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to verify session";
    console.error("verify-session error:", err);
    res.status(500).json({ error: msg });
  }
});

// ── Admin: set subscription (for manual overrides / testing) ───────────────────

router.post("/billing/admin/set-pro", requireAdmin, async (req, res): Promise<void> => {
  const { userId, status, plan } = req.body ?? {};

  const targetId = userId ?? req.user!.id;

  await db
    .update(usersTable)
    .set({
      subscriptionStatus: status ?? "pro_active",
      subscriptionPlan: plan ?? "monthly",
    })
    .where(eq(usersTable.id, Number(targetId)));

  res.json({ ok: true });
});

export default router;
