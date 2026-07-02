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
   JEKO MOBILE MONEY ROUTES
────────────────────────────────────────────── */

const JEKO_BASE = "https://api.jeko.africa";
const JEKO_API_KEY = () => process.env.JEKO_API_KEY ?? "";
const JEKO_API_KEY_ID = () => process.env.JEKO_API_KEY_ID ?? "";
const JEKO_STORE_ID = () => process.env.JEKO_STORE_ID ?? "";
const JEKO_WEBHOOK_SECRET = () => process.env.JEKO_WEBHOOK_SECRET ?? "";

function getAppDomain(): string {
  const domains = process.env.REPLIT_DOMAINS ?? process.env.REPLIT_DEV_DOMAIN ?? "";
  const first = domains.split(",")[0]?.trim() ?? "";
  return first ? `https://${first}` : "https://voiepro.replit.app";
}

router.post("/payments/jeko/create", async (req, res) => {
  const { uid, planId, sessionId, country } = req.body as {
    uid: string; planId: string; sessionId?: string; country?: string;
  };
  if (!uid || !planId) { res.status(400).json({ error: "uid and planId required" }); return; }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) { res.status(404).json({ error: "Plan not found" }); return; }

  const reference = uuidv4();
  const xofRate = CURRENCY_RATES["XOF"]?.rate ?? 655.96;
  const amountXOF = Math.round(plan.priceUsd * xofRate);
  const amountCents = amountXOF * 100;

  const appDomain = getAppDomain();
  const successUrl = `${appDomain}/payment/success?ref=${reference}`;
  const errorUrl = `${appDomain}/payment/error?ref=${reference}`;

  try {
    const jekoResp = await fetch(`${JEKO_BASE}/payment-requests`, {
      method: "POST",
      headers: {
        "X-API-KEY": JEKO_API_KEY(),
        "X-API-KEY-ID": JEKO_API_KEY_ID(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amountCents,
        currency: "XOF",
        reference,
        storeId: JEKO_STORE_ID(),
        description: `VoiePro AI — ${plan.name}`,
        paymentDetails: {
          type: "redirect",
          data: {
            successUrl,
            errorUrl,
          },
        },
      }),
    });

    if (!jekoResp.ok) {
      const text = await jekoResp.text();
      req.log.error({ status: jekoResp.status, body: text }, "Jeko create payment error");
      res.status(502).json({ error: "Erreur lors de la création du paiement Mobile Money", detail: text }); return;
    }

    const jekoData = await jekoResp.json() as { id?: string; paymentUrl?: string; redirectUrl?: string; url?: string };
    const paymentUrl = jekoData.paymentUrl ?? jekoData.redirectUrl ?? jekoData.url;

    if (!paymentUrl) {
      req.log.error({ body: jekoData }, "Jeko no payment URL in response");
      res.status(502).json({ error: "Aucune URL de paiement retournée par Jeko", detail: jekoData }); return;
    }

    await db.insert(checkoutsTable).values({
      id: reference,
      uid,
      planId,
      sessionId: sessionId ?? null,
      status: "pending",
      priceDisplay: `${amountXOF} XOF`,
      currency: "XOF",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    res.json({ paymentUrl, reference });
  } catch (err) {
    req.log.error(err, "Jeko create payment exception");
    res.status(500).json({ error: "Erreur interne Mobile Money" });
  }
});

router.get("/payments/jeko/status/:reference", async (req, res) => {
  const { reference } = req.params;
  if (!reference) { res.status(400).json({ error: "reference required" }); return; }

  const [checkout] = await db.select().from(checkoutsTable).where(eq(checkoutsTable.id, reference)).limit(1);
  if (!checkout) { res.json({ paid: false, planId: null }); return; }

  res.json({ paid: checkout.status === "paid", planId: checkout.planId, status: checkout.status });
});

router.post("/payments/jeko/webhook", async (req, res) => {
  const signature = req.headers["jeko-signature"] as string | undefined;
  const rawBody: Buffer = req.body as Buffer;

  if (!Buffer.isBuffer(rawBody)) {
    req.log.warn("Jeko webhook received non-buffer body — check middleware order");
    res.status(400).send("Bad Request"); return;
  }

  const secret = JEKO_WEBHOOK_SECRET();
  if (secret && signature) {
    const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    let valid = false;
    try {
      valid = crypto.timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
    } catch {
      valid = false;
    }
    if (!valid) {
      req.log.warn("Jeko webhook invalid signature");
      res.status(401).send("Invalid signature"); return;
    }
  }

  let data: {
    id?: string;
    status?: string;
    apiTransactionableDetails?: { id?: string; reference?: string };
  };
  try {
    data = JSON.parse(rawBody.toString("utf8"));
  } catch {
    res.status(400).send("Invalid JSON"); return;
  }

  req.log.info({ jekoStatus: data.status, txnId: data.id }, "Jeko webhook received");

  if (data.status !== "success") {
    res.status(200).send("OK"); return;
  }

  const reference = data.apiTransactionableDetails?.reference ?? data.apiTransactionableDetails?.id;
  if (!reference) {
    req.log.warn({ data }, "Jeko webhook success but no reference");
    res.status(200).send("OK"); return;
  }

  const [checkout] = await db.select().from(checkoutsTable).where(eq(checkoutsTable.id, reference)).limit(1);
  if (!checkout) {
    req.log.warn({ reference }, "Jeko webhook: checkout not found");
    res.status(200).send("OK"); return;
  }

  if (checkout.status === "paid") {
    res.status(200).send("OK"); return;
  }

  await db.update(checkoutsTable).set({ status: "paid" }).where(eq(checkoutsTable.id, reference));
  await upsertSubscription(checkout.uid, checkout.planId, checkout.sessionId ?? null);

  req.log.info({ reference, planId: checkout.planId, uid: checkout.uid }, "Jeko payment activated");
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
