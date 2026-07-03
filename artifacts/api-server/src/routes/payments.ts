import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import crypto from "crypto";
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

/* ──────────────────────────────────────────────
   SHARED HELPERS
────────────────────────────────────────────── */

function computePrice(
  plan: { priceUsd: number },
  country: string | null,
  currency: string | null,
): { amount: string; currencyCode: string } {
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
}

/* ──────────────────────────────────────────────
   PAYPAL ROUTES
────────────────────────────────────────────── */

const PAYPAL_BASE = "https://api-m.paypal.com";

async function getPayPalAccessToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID ?? "";
  const secret = process.env.PAYPAL_SECRET_KEY ?? "";
  const credentials = Buffer.from(`${clientId}:${secret}`).toString("base64");

  const resp = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!resp.ok) throw new Error(`PayPal auth failed: ${resp.status}`);
  const data = await resp.json() as { access_token: string };
  return data.access_token;
}

router.post("/payments/paypal/create-order", async (req, res) => {
  const { uid, planId, sessionId, country, currency } = req.body as {
    uid: string; planId: string; sessionId?: string; country?: string; currency?: string;
  };
  if (!uid || !planId) { res.status(400).json({ error: "uid and planId required" }); return; }
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) { res.status(404).json({ error: "Plan not found" }); return; }

  try {
    const { amount, currencyCode } = computePrice(plan, country ?? null, currency ?? null);
    const accessToken = await getPayPalAccessToken();

    const orderResp = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{
          reference_id: `${planId}-${uid.slice(0, 8)}`,
          description: `VoiePro AI — ${plan.name}`,
          amount: { currency_code: currencyCode, value: amount },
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
      res.status(502).json({ error: "Erreur PayPal lors de la création de la commande" }); return;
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
    orderId: string; uid: string; planId: string; sessionId?: string;
  };
  if (!orderId || !uid || !planId) { res.status(400).json({ error: "orderId, uid, planId required" }); return; }
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) { res.status(404).json({ error: "Plan not found" }); return; }

  try {
    const accessToken = await getPayPalAccessToken();
    const captureResp = await fetch(`${PAYPAL_BASE}/v2/checkout/orders/${orderId}/capture`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    });

    if (!captureResp.ok) {
      const text = await captureResp.text();
      req.log.error({ status: captureResp.status, body: text }, "PayPal capture error");
      res.status(502).json({ error: "Erreur PayPal lors de la capture" }); return;
    }

    const capture = await captureResp.json() as { status: string };
    if (capture.status !== "COMPLETED") {
      res.status(400).json({ error: `Paiement non complété: ${capture.status}` }); return;
    }

    await upsertSubscription(uid, planId, sessionId ?? null);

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

    res.json({ success: true, planId, message: `Pack ${planId} activé avec succès !` });
  } catch (err) {
    req.log.error(err, "PayPal capture exception");
    res.status(500).json({ error: "Erreur interne PayPal" });
  }
});

/* ──────────────────────────────────────────────
   GENIUSPAY MOBILE MONEY ROUTES
────────────────────────────────────────────── */

const GENIUSPAY_BASE = "https://geniuspay.ci/api/v1/merchant";
const GENIUSPAY_PK = () => process.env.GENIUSPAY_PUBLIC_KEY ?? "";
const GENIUSPAY_SK = () => process.env.GENIUSPAY_SECRET_KEY ?? "";

function getAppDomain(): string {
  const domains = process.env.REPLIT_DOMAINS ?? process.env.REPLIT_DEV_DOMAIN ?? "";
  const first = domains.split(",")[0]?.trim() ?? "";
  return first ? `https://${first}` : "https://voiepro.replit.app";
}

router.post("/payments/geniuspay/create", async (req, res) => {
  const { uid, planId, sessionId, country } = req.body as {
    uid: string; planId: string; sessionId?: string; country?: string;
  };
  if (!uid || !planId) { res.status(400).json({ error: "uid and planId required" }); return; }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) { res.status(404).json({ error: "Plan not found" }); return; }

  const xofRate = CURRENCY_RATES["XOF"]?.rate ?? 655.96;
  const amountXOF = Math.max(200, Math.round(plan.priceUsd * xofRate));

  const internalRef = uuidv4();
  const appDomain = getAppDomain();

  try {
    // First call GP to get the gpReference, then build success URL with it
    const gpResp = await fetch(`${GENIUSPAY_BASE}/payments`, {
      method: "POST",
      headers: {
        "X-API-Key": GENIUSPAY_PK(),
        "X-API-Secret": GENIUSPAY_SK(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountXOF,
        currency: "XOF",
        description: `VoiePro AI — ${plan.name}`,
        // success/error URLs include both our ref and GP ref (added after response below)
        success_url: `${appDomain}/payment/success?ref=${internalRef}`,
        error_url: `${appDomain}/payment/error?ref=${internalRef}`,
        metadata: { uid, planId, sessionId: sessionId ?? null, internalRef },
      }),
    });

    if (!gpResp.ok) {
      const text = await gpResp.text();
      req.log.error({ status: gpResp.status, body: text }, "GeniusPay create payment error");
      res.status(502).json({ error: "Erreur lors de la création du paiement Mobile Money", detail: text }); return;
    }

    const gpData = await gpResp.json() as {
      success?: boolean;
      data?: { reference?: string; checkout_url?: string; payment_url?: string };
    };

    const gpReference = gpData.data?.reference;
    const paymentUrl = gpData.data?.checkout_url ?? gpData.data?.payment_url;

    if (!paymentUrl || !gpReference) {
      req.log.error({ body: gpData }, "GeniusPay no checkout URL in response");
      res.status(502).json({ error: "Aucune URL de paiement retournée par GeniusPay", detail: gpData }); return;
    }

    // Store checkout with GP reference so status endpoint can verify live
    await db.insert(checkoutsTable).values({
      id: internalRef,
      uid,
      planId,
      sessionId: sessionId ?? null,
      status: "pending",
      priceDisplay: gpReference, // repurpose priceDisplay to carry gpReference
      currency: "XOF",
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    res.json({ paymentUrl, reference: internalRef, gpReference });
  } catch (err) {
    req.log.error(err, "GeniusPay create payment exception");
    res.status(500).json({ error: "Erreur interne Mobile Money" });
  }
});

router.get("/payments/geniuspay/status/:reference", async (req, res) => {
  const { reference } = req.params;
  if (!reference) { res.status(400).json({ error: "reference required" }); return; }

  const [checkout] = await db.select().from(checkoutsTable).where(eq(checkoutsTable.id, reference)).limit(1);
  if (!checkout) { res.json({ paid: false, planId: null }); return; }

  // Already paid — return immediately
  if (checkout.status === "paid") {
    res.json({ paid: true, planId: checkout.planId, status: "paid", sessionId: checkout.sessionId }); return;
  }

  // Pending — verify live with GeniusPay API using stored gpReference
  const gpReference = checkout.priceDisplay; // stored in priceDisplay field
  if (gpReference && gpReference.startsWith("MTX-")) {
    try {
      const gpResp = await fetch(`${GENIUSPAY_BASE}/payments/${gpReference}`, {
        headers: { "X-API-Key": GENIUSPAY_PK(), "X-API-Secret": GENIUSPAY_SK() },
      });
      if (gpResp.ok) {
        const gpData = await gpResp.json() as { data?: { status?: string; metadata?: { uid?: string; planId?: string; sessionId?: string } } };
        if (gpData.data?.status === "completed") {
          // Activate subscription immediately
          await db.update(checkoutsTable).set({ status: "paid" }).where(eq(checkoutsTable.id, reference));
          await upsertSubscription(checkout.uid, checkout.planId, checkout.sessionId ?? null);
          req.log.info({ reference, planId: checkout.planId }, "GeniusPay payment verified & activated on return");
          res.json({ paid: true, planId: checkout.planId, status: "paid", sessionId: checkout.sessionId }); return;
        }
      }
    } catch (err) {
      req.log.warn({ err, gpReference }, "GeniusPay live status check failed, falling back to DB");
    }
  }

  res.json({ paid: false, planId: checkout.planId, status: checkout.status, sessionId: checkout.sessionId });
});

router.post("/payments/geniuspay/webhook", async (req, res) => {
  let body: string;
  if (Buffer.isBuffer(req.body)) {
    body = req.body.toString("utf8");
  } else if (typeof req.body === "string") {
    body = req.body;
  } else {
    body = JSON.stringify(req.body);
  }

  let data: { success?: boolean; data?: { reference?: string; status?: string; metadata?: { uid?: string; planId?: string; sessionId?: string; internalRef?: string } } };
  try {
    data = JSON.parse(body);
  } catch {
    res.status(400).send("Invalid JSON"); return;
  }

  req.log.info({ gpStatus: data.data?.status, ref: data.data?.reference }, "GeniusPay webhook received");

  if (data.data?.status !== "completed") {
    res.status(200).send("OK"); return;
  }

  const internalRef = data.data?.metadata?.internalRef;
  if (!internalRef) {
    req.log.warn({ data }, "GeniusPay webhook: no internalRef in metadata");
    res.status(200).send("OK"); return;
  }

  const [checkout] = await db.select().from(checkoutsTable).where(eq(checkoutsTable.id, internalRef)).limit(1);
  if (!checkout) {
    req.log.warn({ internalRef }, "GeniusPay webhook: checkout not found");
    res.status(200).send("OK"); return;
  }

  if (checkout.status === "paid") {
    res.status(200).send("OK"); return;
  }

  await db.update(checkoutsTable).set({ status: "paid" }).where(eq(checkoutsTable.id, internalRef));
  await upsertSubscription(checkout.uid, checkout.planId, checkout.sessionId ?? null);

  req.log.info({ internalRef, planId: checkout.planId, uid: checkout.uid }, "GeniusPay payment activated");
  res.status(200).send("OK");
});

/* ──────────────────────────────────────────────
   LEGACY / FALLBACK CHECKOUT ROUTES
────────────────────────────────────────────── */

router.post("/payments/checkout", async (req, res) => {
  const { uid, planId, sessionId, currency, country } = req.body as {
    uid: string; planId: string; sessionId?: string; currency?: string; country?: string;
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
    id: checkoutId, uid, planId, sessionId: sessionId ?? null,
    status: "pending", priceDisplay, currency: currencyCode, expiresAt,
  });

  res.json({ checkoutId, planId, status: "pending", priceDisplay, expiresAt: expiresAt.toISOString() });
});

router.post("/payments/confirm", async (req, res) => {
  const { checkoutId, uid, sessionId } = req.body as { checkoutId: string; uid: string; sessionId?: string };
  if (!checkoutId || !uid) { res.status(400).json({ error: "checkoutId and uid required" }); return; }

  const [checkout] = await db.select().from(checkoutsTable).where(eq(checkoutsTable.id, checkoutId)).limit(1);
  if (!checkout) { res.status(404).json({ error: "Checkout not found" }); return; }

  await db.update(checkoutsTable).set({ status: "paid" }).where(eq(checkoutsTable.id, checkoutId));
  await upsertSubscription(uid, checkout.planId, sessionId ?? null);

  res.json({ success: true, planId: checkout.planId, message: `Pack ${checkout.planId} activé avec succès !` });
});

router.get("/payments/subscription/:uid", async (req, res) => {
  const { uid } = req.params;
  const [sub] = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.uid, uid)).limit(1);

  if (!sub) {
    res.json({ uid, planId: "free", status: "active", purchasedAt: null, sessionIds: [] }); return;
  }

  res.json({
    uid: sub.uid, planId: sub.planId, status: sub.status,
    purchasedAt: sub.purchasedAt?.toISOString() ?? null, sessionIds: sub.sessionIds ?? [],
  });
});

export default router;
