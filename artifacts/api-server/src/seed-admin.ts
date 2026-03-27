import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";

const ADMIN_EMAIL = "admin@clarity.com";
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
        .set({ role: "admin", emailVerified: true, passwordHash })
        .where(eq(usersTable.id, existing.id));
      console.log(`[Seed] Admin user updated: ${ADMIN_EMAIL}`);
    } else {
      await db.insert(usersTable).values({
        email: ADMIN_EMAIL,
        passwordHash,
        role: "admin",
        emailVerified: true,
      });
      console.log(`[Seed] Admin user created: ${ADMIN_EMAIL}`);
    }
  } catch (err) {
    console.error("[Seed] Failed to seed admin user:", err);
  }
}
