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
  metiers: ["top10", "pdf_metiers"],
  formations: ["top10", "formations", "activites", "market_trends", "pdf_formations"],
  premium: ["top10", "formations", "activites", "market_trends", "simulateur", "salaires", "pdf_premium", "email"],
};

const PAYPAL_BASE = "https://api-m.paypal.com";

async function getPayPalAccessToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID ?? "";
  const secret = process.env.PAYPAL_SECRET_KEY ?? "";
  const credentials = Buffer.from(`${clientId}:${secret}`).toString("base64");

  const resp = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`PayPal auth failed: ${resp.status} ${text}`);
  }

  const data = await resp.json() as { access_token: string };
  return data.access_token;
}

function computePrice(plan: { priceUsd: number }, country: string | null, currency: string | null): { amount: string; currencyCode: string } {
  let currencyCode = "EUR";
  let rate = 1;

  if (country && !currency) {
    const info = getCurrencyForCountry(country);
    currencyCode = info.currency;
    rate = info.rate;
  } else if (currency && CURRENCY_RATES[currency.toUpperCase()]) {
    currencyCode = currency.toUpperCase();
    rate = CURRENCY_RATES[currencyCode]!.rate;
  }

  const amount = (Math.round(plan.priceUsd * rate * 100) / 100).toFixed(2);
  return { amount, currencyCode };
}

async function upsertSubscription(uid: string, planId: string, sessionId: string | null) {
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

  return unlockedFeatures;
}

router.post("/payments/paypal/create-order", async (req, res) => {
  const { uid, planId, sessionId, country, currency } = req.body as {
    uid: string;
    planId: string;
    sessionId?: string;
    country?: string;
    currency?: string;
  };

  if (!uid || !planId) { res.status(400).json({ error: "uid and planId required" }); return; }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) { res.status(404).json({ error: "Plan not found" }); return; }

  try {
    const { amount, currencyCode } = computePrice(plan, country ?? null, currency ?? null);
    const accessToken = await getPayPalAccessToken();

    const orderResp = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{
          reference_id: `${planId}-${uid.slice(0, 8)}`,
          description: `VoiePro AI — ${plan.name}`,
          amount: {
            currency_code: currencyCode,
            value: amount,
          },
        }],
        payment_source: {
          paypal: {
            experience_context: {
              shipping_preference: "NO_SHIPPING",
              user_action: "PAY_NOW",
              brand_name: "VoiePro AI",
            },
          },
        },
      }),
    });

    if (!orderResp.ok) {
      const text = await orderResp.text();
      req.log.error({ status: orderResp.status, body: text }, "PayPal create-order error");
      res.status(502).json({ error: "Erreur PayPal lors de la création de la commande" });
      return;
    }

    const order = await orderResp.json() as { id: string };
    res.json({ orderId: order.id });
  } catch (err) {
    req.log.error(err, "PayPal create-order exception");
    res.status(500).json({ error: "Erreur interne PayPal" });
  }
});

router.post("/payments/paypal/capture-order", async (req, res) => {
  const { orderId, uid, planId, sessionId } = req.body as {
    orderId: string;
    uid: string;
    planId: string;
    sessionId?: string;
  };

  if (!orderId || !uid || !planId) { res.status(400).json({ error: "orderId, uid, planId required" }); return; }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) { res.status(404).json({ error: "Plan not found" }); return; }

  try {
    const accessToken = await getPayPalAccessToken();

    const captureResp = await fetch(`${PAYPAL_BASE}/v2/checkout/orders/${orderId}/capture`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!captureResp.ok) {
      const text = await captureResp.text();
      req.log.error({ status: captureResp.status, body: text }, "PayPal capture error");
      res.status(502).json({ error: "Erreur PayPal lors de la capture" });
      return;
    }

    const capture = await captureResp.json() as { status: string; id: string };
    if (capture.status !== "COMPLETED") {
      res.status(400).json({ error: `Paiement non complété: ${capture.status}` });
      return;
    }

    const unlockedFeatures = await upsertSubscription(uid, planId, sessionId ?? null);

    await db.insert(checkoutsTable).values({
      id: uuidv4(),
      uid,
      planId,
      sessionId: sessionId ?? null,
      status: "paid",
      priceDisplay: plan.name,
      currency: "EUR",
      expiresAt: new Date(),
    });

    res.json({ success: true, planId, unlockedFeatures, message: `Pack ${planId} activé avec succès !` });
  } catch (err) {
    req.log.error(err, "PayPal capture exception");
    res.status(500).json({ error: "Erreur interne PayPal" });
  }
});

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
  const unlockedFeatures = await upsertSubscription(uid, planId, sessionId ?? null);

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
