import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { db } from "@workspace/db";
import { quizSessionsTable, resultsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import {
  matchCareers,
  calculateConfidence,
  generateProfileSummary,
  getPersonalityTraits,
  getRecommendedFormations,
  getRecommendedActivities,
} from "../lib/matchingEngine";
import { calculateDimensionScores } from "../lib/quizEngine";
import { analyzeText } from "../lib/textAnalyzer";

const router = Router();

router.get("/results/:sessionId", async (req, res) => {
  const { sessionId } = req.params;

  const [existing] = await db.select().from(resultsTable).where(eq(resultsTable.sessionId, sessionId)).limit(1);
  if (existing) {
    res.json({
      sessionId: existing.sessionId,
      uid: existing.uid,
      topCareers: existing.topCareers,
      confidenceScore: existing.confidenceScore,
      confidenceLabel: existing.confidenceLabel,
      profileSummary: existing.profileSummary,
      personalityTraits: existing.personalityTraits,
      recommendedFormations: existing.recommendedFormations,
      recommendedActivities: existing.recommendedActivities,
      unlockedPlan: existing.unlockedPlan,
      createdAt: existing.createdAt.toISOString(),
    });
    return;
  }

  const [session] = await db.select().from(quizSessionsTable).where(eq(quizSessionsTable.id, sessionId)).limit(1);
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  const answers = (session.answers as Record<string, string>) ?? {};

  // Extract text analysis signals for description_libre and hybrid modes
  let textSignals: Record<string, number> | undefined;
  const freeText = answers["free_text"] ?? "";
  if ((session.mode === "description_libre" || session.mode === "hybrid") && freeText.length > 20) {
    const textResult = analyzeText(freeText);
    textSignals = textResult.sectorSignals;
  }

  const topCareers = matchCareers(answers, textSignals);
  const { score: confidenceScore, label: confidenceLabel } = calculateConfidence(answers);
  const dimScores = calculateDimensionScores(answers);
  const profileSummary = generateProfileSummary(dimScores, topCareers);
  const personalityTraits = getPersonalityTraits(dimScores);
  const recommendedFormations = getRecommendedFormations(topCareers);
  const recommendedActivities = getRecommendedActivities();

  const id = uuidv4();
  await db.insert(resultsTable).values({
    id,
    sessionId,
    uid: session.uid,
    topCareers,
    confidenceScore,
    confidenceLabel,
    profileSummary,
    personalityTraits,
    recommendedFormations,
    recommendedActivities,
    dimensionScores: dimScores,
    mode: session.mode,
    unlockedPlan: null,
  });

  res.json({
    sessionId,
    uid: session.uid,
    topCareers,
    confidenceScore,
    confidenceLabel,
    profileSummary,
    personalityTraits,
    recommendedFormations,
    recommendedActivities,
    unlockedPlan: null,
    createdAt: new Date().toISOString(),
  });
});

router.get("/results/history/:uid", async (req, res) => {
  const { uid } = req.params;
  const results = await db.select().from(resultsTable).where(eq(resultsTable.uid, uid));

  res.json(
    results.map((r) => ({
      sessionId: r.sessionId,
      createdAt: r.createdAt.toISOString(),
      mode: r.mode,
      topCareers: r.topCareers,
      confidenceScore: r.confidenceScore,
      unlockedPlan: r.unlockedPlan,
    }))
  );
});

export default router;
