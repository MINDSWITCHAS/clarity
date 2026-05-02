import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, usersTable, appSettingsTable } from "@workspace/db";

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

    const [existingRecordingSetting] = await db
      .select()
      .from(appSettingsTable)
      .where(eq(appSettingsTable.key, "max_recording_duration_seconds"));

    if (!existingRecordingSetting) {
      await db.insert(appSettingsTable).values({
        key: "max_recording_duration_seconds",
        value: "300",
      });
      console.log("[Seed] Default setting created: max_recording_duration_seconds = 300");
    }
  } catch (err) {
    console.error("[Seed] Failed to seed admin user:", err);
  }
}
