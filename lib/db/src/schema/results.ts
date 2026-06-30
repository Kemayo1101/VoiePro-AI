import { pgTable, text, timestamp, jsonb, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const resultsTable = pgTable("results", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  uid: text("uid"),
  topCareers: jsonb("top_careers").default([]).$type<object[]>(),
  confidenceScore: integer("confidence_score").default(0),
  confidenceLabel: text("confidence_label"),
  profileSummary: text("profile_summary"),
  personalityTraits: jsonb("personality_traits").default([]).$type<string[]>(),
  recommendedFormations: jsonb("recommended_formations").default([]).$type<string[]>(),
  recommendedActivities: jsonb("recommended_activities").default([]).$type<string[]>(),
  dimensionScores: jsonb("dimension_scores").default({}).$type<Record<string, number>>(),
  mode: text("mode").default("standard"),
  unlockedPlan: text("unlocked_plan"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertResultSchema = createInsertSchema(resultsTable).omit({ createdAt: true });
export type InsertResult = z.infer<typeof insertResultSchema>;
export type Result = typeof resultsTable.$inferSelect;
