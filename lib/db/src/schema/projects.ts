import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export type ToneOverrideMarket = {
  summary?: string;
  avoid?: string[];
  prefer?: string[];
};

export type ToneOverride = {
  danish?: ToneOverrideMarket;
  international?: ToneOverrideMarket;
};

export type CustomCalendarEvent = {
  name: string;
  date?: string;
  daysUntil?: number;
  note?: string;
  cadence?: "normal" | "increase" | "reduce" | "pause";
};

export type CalendarOverrideMarket = {
  seasonLabel?: string;
  cadenceNote?: string;
  hideEvents?: string[];
  customEvents?: CustomCalendarEvent[];
};

export type CalendarOverride = {
  danish?: CalendarOverrideMarket;
  international?: CalendarOverrideMarket;
};

export const projectsTable = pgTable("projects", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  name: text("name").notNull(),
  purpose: text("purpose").notNull(),
  toneOfVoice: text("tone_of_voice").notNull(),
  audience: text("audience").notNull(),
  brandGuidelines: text("brand_guidelines").notNull(),
  ctaStyle: text("cta_style").notNull(),
  markets: text("markets").notNull().default("dansk"),
  sourceWebsite: text("source_website"),
  sourceLinkedin: text("source_linkedin"),
  sourceExtra: text("source_extra"),
  competitor1: text("competitor1"),
  competitor2: text("competitor2"),
  inspiration1: text("inspiration1"),
  inspiration2: text("inspiration2"),
  postingCadence: text("posting_cadence").notNull().default("consistent"),
  brandSourceMode: text("brand_source_mode"),
  brandSourceLinkedinUrl: text("brand_source_linkedin_url"),
  brandSourceCvFilename: text("brand_source_cv_filename"),
  industry: text("industry"),
  manualContext: text("manual_context"),
  toneOverride: jsonb("tone_override").$type<ToneOverride | null>(),
  calendarOverride: jsonb("calendar_override").$type<CalendarOverride | null>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertProjectSchema = createInsertSchema(projectsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projectsTable.$inferSelect;
