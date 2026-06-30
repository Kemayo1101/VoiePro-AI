import { pgTable, text, timestamp, jsonb, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const quizSessionsTable = pgTable("quiz_sessions", {
  id: text("id").primaryKey(),
  uid: text("uid"),
  mode: text("mode").notNull().default("standard"),
  status: text("status").notNull().default("in_progress"),
  country: text("country"),
  answers: jsonb("answers").default({}).$type<Record<string, string>>(),
  answeredCount: integer("answered_count").default(0),
  totalQuestions: integer("total_questions").default(30),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSessionSchema = createInsertSchema(quizSessionsTable).omit({ createdAt: true, updatedAt: true });
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type QuizSession = typeof quizSessionsTable.$inferSelect;
