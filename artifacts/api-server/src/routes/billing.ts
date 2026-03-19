import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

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
    .where(eq(usersTable.id, req.user.id));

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
// STRIPE_READY: Replace this with real Stripe checkout session creation.
// Requires: STRIPE_SECRET_KEY, STRIPE_PRICE_MONTHLY_ID, STRIPE_PRICE_ANNUAL_ID

router.post("/billing/checkout", requireAuth, async (req, res): Promise<void> => {
  const { plan } = req.body ?? {};

  if (plan !== "monthly" && plan !== "annual") {
    res.status(400).json({ error: "Invalid plan. Must be 'monthly' or 'annual'" });
    return;
  }

  // STRIPE_INTEGRATION_POINT:
  // const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  // const priceId = plan === "monthly"
  //   ? process.env.STRIPE_PRICE_MONTHLY_ID
  //   : process.env.STRIPE_PRICE_ANNUAL_ID;
  // const session = await stripe.checkout.sessions.create({
  //   mode: "subscription",
  //   customer_email: req.user.email,
  //   line_items: [{ price: priceId, quantity: 1 }],
  //   success_url: `${process.env.APP_URL}/?billing=success`,
  //   cancel_url: `${process.env.APP_URL}/?billing=cancel`,
  //   metadata: { userId: String(req.user.id) },
  // });
  // res.json({ url: session.url });

  // For now, redirect to contact upgrade email
  res.json({
    url: `mailto:upgrade@contentengine.app?subject=Upgrade%20to%20Pro%20(${plan})&body=I%20would%20like%20to%20upgrade%20to%20the%20Pro%20plan%20(${plan}%20billing).%0A%0AEmail%3A%20${encodeURIComponent(req.user.email)}`,
    mode: "mailto",
  });
});

// ── Stripe webhook ─────────────────────────────────────────────────────────────
// STRIPE_READY: Replace with real Stripe webhook handling.
// Requires: STRIPE_WEBHOOK_SECRET

router.post("/billing/webhook", async (req, res): Promise<void> => {
  // STRIPE_INTEGRATION_POINT:
  // const sig = req.headers["stripe-signature"];
  // const event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  // switch (event.type) {
  //   case "customer.subscription.created":
  //   case "customer.subscription.updated":
  //     await syncSubscription(event.data.object);
  //     break;
  //   case "customer.subscription.deleted":
  //     await cancelSubscription(event.data.object);
  //     break;
  // }

  res.json({ received: true });
});

// ── Admin: set subscription (for manual overrides / testing) ───────────────────

router.post("/billing/admin/set-pro", requireAuth, async (req, res): Promise<void> => {
  const { userId, status, plan } = req.body ?? {};

  const targetId = userId ?? req.user.id;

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
