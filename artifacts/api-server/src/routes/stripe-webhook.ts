import { Router, type IRouter, type Request, type Response } from "express";
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { sendAdminNotification } from "../lib/email";

const router: IRouter = Router();

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key, { apiVersion: "2026-02-25.clover" });
}

router.post("/", async (req: Request, res: Response): Promise<void> => {
  const sig = req.headers["stripe-signature"];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set — webhook cannot be verified");
    res.status(500).json({ error: "Webhook secret not configured" });
    return;
  }

  let event: Stripe.Event;
  try {
    const stripe = getStripe();
    const rawBody = (req as Request & { rawBody: Buffer }).rawBody ?? req.body;
    event = stripe.webhooks.constructEvent(rawBody, sig as string, webhookSecret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Webhook signature verification failed";
    console.error("Stripe webhook error:", msg);
    res.status(400).json({ error: msg });
    return;
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.userId ? Number(session.metadata.userId) : null;
        const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
        const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id ?? null;

        if (userId && customerId) {
          const plan = (session.metadata?.plan as "monthly" | "annual") ?? "monthly";
          await db.update(usersTable).set({
            stripeCustomerId: customerId,
            subscriptionStatus: "pro_active",
            subscriptionPlan: plan,
          }).where(eq(usersTable.id, userId));

          console.log(`✅ Stripe checkout.session.completed — user ${userId} upgraded to Pro (sub: ${subscriptionId})`);

          const [user] = await db.select({ email: usersTable.email }).from(usersTable).where(eq(usersTable.id, userId));
          void sendAdminNotification({
            kind: "new_subscription",
            userEmail: user?.email,
            plan,
            details: {
              "Stripe customer": customerId,
              "Subscription ID": subscriptionId ?? "—",
            },
          }).catch((err) => console.error("Admin notify (new_subscription) failed:", err));
        }
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id ?? null;
        const periodEnd = (invoice as { lines?: { data?: Array<{ period?: { end?: number } }> } }).lines?.data?.[0]?.period?.end;

        if (customerId) {
          const updates: Partial<typeof usersTable.$inferInsert> = {
            subscriptionStatus: "pro_active",
          };
          if (periodEnd) {
            updates.subscriptionCurrentPeriodEnd = new Date(periodEnd * 1000);
          }
          await db.update(usersTable).set(updates).where(eq(usersTable.stripeCustomerId, customerId));
          console.log(`✅ Stripe invoice.paid — customer ${customerId} renewed`);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id ?? null;

        if (customerId) {
          await db.update(usersTable).set({
            subscriptionStatus: "cancelled",
          }).where(eq(usersTable.stripeCustomerId, customerId));
          console.log(`✅ Stripe subscription.deleted — customer ${customerId} cancelled`);

          const [user] = await db
            .select({ email: usersTable.email, plan: usersTable.subscriptionPlan })
            .from(usersTable)
            .where(eq(usersTable.stripeCustomerId, customerId));
          void sendAdminNotification({
            kind: "subscription_cancelled",
            userEmail: user?.email,
            plan: user?.plan ?? undefined,
            details: { "Stripe customer": customerId },
          }).catch((err) => console.error("Admin notify (subscription_cancelled) failed:", err));
        }
        break;
      }

      default:
        // Ignore other event types
        break;
    }
  } catch (err) {
    console.error("Stripe webhook handler error:", err);
    res.status(500).json({ error: "Handler error" });
    return;
  }

  res.json({ received: true });
});

export default router;
