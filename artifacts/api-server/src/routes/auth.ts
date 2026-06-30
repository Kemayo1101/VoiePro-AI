import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/auth/profile", async (req, res) => {
  const { uid } = req.query as { uid?: string };
  if (!uid) { res.status(400).json({ error: "uid required" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.uid, uid)).limit(1);
  if (!user) { res.status(404).json({ error: "Not found" }); return; }

  res.json({
    uid: user.uid,
    email: user.email,
    name: user.name,
    country: user.country,
    currency: user.currency,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
  });
});

router.post("/auth/profile", async (req, res) => {
  const { uid, email, name, country, currency, avatarUrl } = req.body as {
    uid: string;
    email: string;
    name: string;
    country?: string;
    currency?: string;
    avatarUrl?: string;
  };

  if (!uid || !email || !name) { res.status(400).json({ error: "uid, email, name required" }); return; }

  const existing = await db.select().from(usersTable).where(eq(usersTable.uid, uid)).limit(1);

  if (existing.length > 0) {
    await db.update(usersTable).set({ name, country, currency, avatarUrl, updatedAt: new Date() }).where(eq(usersTable.uid, uid));
  } else {
    await db.insert(usersTable).values({ uid, email, name, country, currency, avatarUrl });
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.uid, uid)).limit(1);
  res.json({
    uid: user.uid,
    email: user.email,
    name: user.name,
    country: user.country,
    currency: user.currency,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
  });
});

export default router;
