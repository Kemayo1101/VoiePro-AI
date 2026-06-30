import { pgTable, text, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const subscriptionsTable = pgTable("subscriptions", {
  uid: text("uid").primaryKey(),
  planId: text("plan_id").notNull(),
  status: text("status").notNull().default("active"),
  purchasedAt: timestamp("purchased_at").defaultNow(),
  sessionIds: jsonb("session_ids").default([]).$type<string[]>(),
});

export const insertSubscriptionSchema = createInsertSchema(subscriptionsTable);
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptionsTable.$inferSelect;

export const checkoutsTable = pgTable("checkouts", {
  id: text("id").primaryKey(),
  uid: text("uid").notNull(),
  planId: text("plan_id").notNull(),
  sessionId: text("session_id"),
  status: text("status").notNull().default("pending"),
  priceDisplay: text("price_display"),
  currency: text("currency"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCheckoutSchema = createInsertSchema(checkoutsTable).omit({ createdAt: true });
export type InsertCheckout = z.infer<typeof insertCheckoutSchema>;
export type Checkout = typeof checkoutsTable.$inferSelect;
