import { integer, jsonb, pgTable, serial, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const featurePrioritiesTable = pgTable("feature_priorities", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  rankings: jsonb("rankings").notNull().$type<Record<string, number>>(),
  createdAt: timestamp("created_at").defaultNow(),
});
