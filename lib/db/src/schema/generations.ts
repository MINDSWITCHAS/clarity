import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { projectsTable } from "./projects";

export const generationsTable = pgTable("generations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  projectId: integer("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  projectName: text("project_name").notNull(),
  inputText: text("input_text").notNull(),
  language: text("language").notNull(),
  outputs: jsonb("outputs")
    .$type<Array<{ type: string; index: number; content: string; language: string }>>()
    .notNull(),
  channel: text("channel"),
  postType: text("post_type"),
  performanceSignal: text("performance_signal"),
  roleSlug: text("role_slug"),
  selectedHook: text("selected_hook"),
  selectedHookType: text("selected_hook_type"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertGenerationSchema = createInsertSchema(generationsTable).omit({
  id: true,
  createdAt: true,
});

export type InsertGeneration = z.infer<typeof insertGenerationSchema>;
export type Generation = typeof generationsTable.$inferSelect;
