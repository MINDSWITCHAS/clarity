import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { db, usersTable, appSettingsTable, promoCodesTable } from "@workspace/db";

const ADMIN_EMAIL = "noreply@contact.mindswitch.dk";
const ADMIN_PASSWORD = "Pass@123";

export async function seedAdmin() {
  try {
    const [existing] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, ADMIN_EMAIL));

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

    if (existing) {
      await db
        .update(usersTable)
        .set({ role: "admin", emailVerified: true, passwordHash, active: true })
        .where(eq(usersTable.id, existing.id));
      console.log(`[Seed] Admin user updated: ${ADMIN_EMAIL}`);
    } else {
      await db.insert(usersTable).values({
        email: ADMIN_EMAIL,
        passwordHash,
        role: "admin",
        emailVerified: true,
        active: true,
      });
      console.log(`[Seed] Admin user created: ${ADMIN_EMAIL}`);
    }

    const [existingSetting] = await db
      .select()
      .from(appSettingsTable)
      .where(eq(appSettingsTable.key, "generation_limits_enabled"));

    if (!existingSetting) {
      await db.insert(appSettingsTable).values({
        key: "generation_limits_enabled",
        value: "true",
      });
      console.log("[Seed] Default setting created: generation_limits_enabled = true");
    }

    const SEED_PROMO_CODES = [
      { code: "TEST50", type: "discount", discountPercent: 50, maxUses: 100 },
      { code: "TEST95", type: "discount", discountPercent: 95, maxUses: 50 },
      { code: "TEST100", type: "discount", discountPercent: 100, maxUses: 20 },
      { code: "BETA", type: "discount", discountPercent: 100, maxUses: 10 },
      { code: "EARLY50", type: "discount", discountPercent: 50, maxUses: 200 },
      { code: "EARLYACCESS", type: "earlyaccess", discountPercent: 0, maxUses: null },
      { code: "PRO30", type: "pro30", discountPercent: 0, maxUses: null },
      { code: "LIMITED100", type: "limited100", discountPercent: 0, maxUses: 100 },
      { code: "FRIENDS", type: "pro30", discountPercent: 0, maxUses: 20 },
      { code: "RICHARDT1975", type: "pro30", discountPercent: 0, maxUses: null },
    ] as const;

    for (const pc of SEED_PROMO_CODES) {
      const [exists] = await db
        .select({ id: promoCodesTable.id })
        .from(promoCodesTable)
        .where(eq(promoCodesTable.code, pc.code));
      if (!exists) {
        await db.insert(promoCodesTable).values({
          code: pc.code,
          type: pc.type,
          discountPercent: pc.discountPercent,
          isActive: true,
          maxUses: pc.maxUses,
          usesCount: 0,
        });
        console.log(`[Seed] Promo code created: ${pc.code}`);
      }
    }
  } catch (err) {
    console.error("[Seed] Failed to seed admin user:", err);
  }
}
