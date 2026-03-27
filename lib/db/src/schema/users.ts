import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  promoCode: text("promo_code"),
  promoDiscount: integer("promo_discount").notNull().default(0),
  promoUnlocked: boolean("promo_unlocked").notNull().default(false),
  subscriptionStatus: text("subscription_status"),
  subscriptionPlan: text("subscription_plan"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionCurrentPeriodEnd: timestamp("subscription_current_period_end", { withTimezone: true }),
  emailVerified: boolean("email_verified").notNull().default(false),
  emailVerificationToken: text("email_verification_token"),
  emailVerificationExpires: timestamp("email_verification_expires", { withTimezone: true }),
  bonusGenerations: integer("bonus_generations").notNull().default(0),
  role: text("role").notNull().default("user"),
  active: boolean("active").notNull().default(true),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }),
});

export type User = typeof usersTable.$inferSelect;
