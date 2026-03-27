import { integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const featurePrioritiesTable = pgTable("feature_priorities", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  rankings: jsonb("rankings").$type<Record<string, string | number>>(),
  priority1Feature: text("priority_1_feature"),
  priority2Feature: text("priority_2_feature"),
  priority3Feature: text("priority_3_feature"),
  customFeatureText: text("custom_feature_text"),
  triggeredFrom: text("triggered_from"),
  status: text("status").default("new"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()),
}, (table) => [
  uniqueIndex("feature_priorities_user_channel_idx").on(table.userId, table.triggeredFrom),
]);
