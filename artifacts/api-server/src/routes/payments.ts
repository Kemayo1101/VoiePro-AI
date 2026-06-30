import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { db } from "@workspace/db";
import { subscriptionsTable, checkoutsTable, resultsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { PLANS } from "./plans";
import { getCurrencyForCountry, CURRENCY_RATES } from "./currency";

const router = Router();

const PLAN_FEATURES: Record<string, string[]> = {
  free: ["top3"],
  metiers: ["top10", "market", "salaires", "plan_action"],
  formations: ["top10", "market", "salaires", "plan_action", "formations", "activites", "simulateur", "pdf"],
  premium: ["top10", "market", "salaires", "plan_action", "formations", "activites", "simulateur", "pdf", "email", "compare", "history"],
};

router.post("/payments/checkout", async (req, res) => {
  const { uid, planId, sessionId, currency, country } = req.body as {
    uid: string;
    planId: string;
    sessionId?: string;
    currency?: string;
    country?: string;
  };

  if (!uid || !planId) { res.status(400).json({ error: "uid and planId required" }); return; }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) { res.status(404).json({ error: "Plan not found" }); return; }

  let currencyCode = currency?.toUpperCase() ?? "EUR";
  let rate = 1;
  let symbol = "€";

  if (country && !currency) {
    const info = getCurrencyForCountry(country);
    currencyCode = info.currency;
    rate = info.rate;
    symbol = info.symbol;
  } else if (CURRENCY_RATES[currencyCode]) {
    rate = CURRENCY_RATES[currencyCode]!.rate;
    symbol = CURRENCY_RATES[currencyCode]!.symbol;
  }

  const priceLocal = Math.round(plan.priceUsd * rate * 100) / 100;
  const priceDisplay = plan.priceUsd === 0 ? "Gratuit" : `${symbol}${priceLocal.toFixed(2)}`;
  const checkoutId = uuidv4();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await db.insert(checkoutsTable).values({
    id: checkoutId,
    uid,
    planId,
    sessionId: sessionId ?? null,
    status: "pending",
    priceDisplay,
    currency: currencyCode,
    expiresAt,
  });

  res.json({ checkoutId, planId, status: "pending", priceDisplay, expiresAt: expiresAt.toISOString() });
});

router.post("/payments/confirm", async (req, res) => {
  const { checkoutId, uid, sessionId } = req.body as { checkoutId: string; uid: string; sessionId?: string };

  if (!checkoutId || !uid) { res.status(400).json({ error: "checkoutId and uid required" }); return; }

  const [checkout] = await db.select().from(checkoutsTable).where(eq(checkoutsTable.id, checkoutId)).limit(1);
  if (!checkout) { res.status(404).json({ error: "Checkout not found" }); return; }

  await db.update(checkoutsTable).set({ status: "paid" }).where(eq(checkoutsTable.id, checkoutId));

  const planId = checkout.planId;
  const unlockedFeatures = PLAN_FEATURES[planId] ?? ["top3"];

  const existing = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.uid, uid)).limit(1);

  if (existing.length > 0) {
    const current = existing[0]!;
    const sessionIds = ((current.sessionIds as string[]) ?? []);
    if (sessionId && !sessionIds.includes(sessionId)) sessionIds.push(sessionId);
    await db.update(subscriptionsTable).set({ planId, status: "active", purchasedAt: new Date(), sessionIds }).where(eq(subscriptionsTable.uid, uid));
  } else {
    await db.insert(subscriptionsTable).values({
      uid,
      planId,
      status: "active",
      purchasedAt: new Date(),
      sessionIds: sessionId ? [sessionId] : [],
    });
  }

  if (sessionId) {
    await db.update(resultsTable).set({ unlockedPlan: planId }).where(eq(resultsTable.sessionId, sessionId));
  }

  res.json({ success: true, planId, unlockedFeatures, message: `Pack ${planId} activé avec succès !` });
});

router.get("/payments/subscription/:uid", async (req, res) => {
  const { uid } = req.params;
  const [sub] = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.uid, uid)).limit(1);

  if (!sub) {
    res.json({ uid, planId: "free", status: "active", purchasedAt: null, sessionIds: [] });
    return;
  }

  res.json({
    uid: sub.uid,
    planId: sub.planId,
    status: sub.status,
    purchasedAt: sub.purchasedAt?.toISOString() ?? null,
    sessionIds: sub.sessionIds ?? [],
  });
});

export default router;
