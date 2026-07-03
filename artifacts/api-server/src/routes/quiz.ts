import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { db } from "@workspace/db";
import { quizSessionsTable, resultsTable } from "@workspace/db/schema";
import { eq, and, isNull } from "drizzle-orm";
import { getNextQuestion, normalizeQuestion } from "../lib/quizEngine";
import { getAllQuestions } from "../lib/data";
import { analyzeText, generateTargetedQuestions, mergeTextAndAnswers } from "../lib/textAnalyzer";

const router = Router();

router.post("/quiz/session", async (req, res) => {
  const { uid, mode, country } = req.body as { uid?: string; mode: string; country?: string };
  const id = uuidv4();
  const totalQuestions = mode === "intelligent" ? 25 : mode === "description_libre" ? 1 : 30;

  await db.insert(quizSessionsTable).values({
    id,
    uid: uid ?? null,
    mode: mode ?? "standard",
    status: "in_progress",
    country: country ?? null,
    answers: {},
    answeredCount: 0,
    totalQuestions,
  });

  res.status(201).json({ id, uid: uid ?? null, mode, status: "in_progress", answeredCount: 0, totalQuestions, createdAt: new Date().toISOString() });
});

router.get("/quiz/questions", async (req, res) => {
  const { sessionId, mode = "standard", answeredIds = "", scores = "{}" } = req.query as {
    sessionId?: string;
    mode?: string;
    answeredIds?: string;
    scores?: string;
  };

  const answered = answeredIds ? answeredIds.split(",").filter(Boolean) : [];
  let parsedScores: Record<string, number> = {};
  try { parsedScores = JSON.parse(scores); } catch { parsedScores = {}; }

  let sessionAnswers: string[] = answered;

  if (sessionId) {
    const [session] = await db.select().from(quizSessionsTable).where(eq(quizSessionsTable.id, sessionId)).limit(1);
    if (session?.answers) {
      sessionAnswers = Object.keys(session.answers as Record<string, string>);
    }
  }

  const result = getNextQuestion(mode, sessionAnswers, parsedScores);

  if (!result) {
    const allQ = getAllQuestions();
    const dummyQ = normalizeQuestion(allQ[0], 0, 30, "Général");
    res.json({ question: dummyQ, isComplete: true, progress: 100, sessionId: sessionId ?? null });
    return;
  }

  const { question, moduleName, questionIndex, total } = result;
  const normalized = normalizeQuestion(question, questionIndex, total, moduleName);
  const progress = Math.round((questionIndex / total) * 100);

  res.json({ question: normalized, isComplete: false, progress, sessionId: sessionId ?? null });
});

router.post("/quiz/answer", async (req, res) => {
  const { sessionId, questionId, answer, uid } = req.body as {
    sessionId: string;
    questionId: string;
    answer: string;
    uid?: string;
  };

  if (!sessionId || !questionId) { res.status(400).json({ error: "sessionId and questionId required" }); return; }

  const [session] = await db.select().from(quizSessionsTable).where(eq(quizSessionsTable.id, sessionId)).limit(1);
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  const currentAnswers = (session.answers as Record<string, string>) ?? {};
  currentAnswers[questionId] = answer;
  const answeredCount = Object.keys(currentAnswers).length;
  const total = session.totalQuestions ?? 30;

  const isComplete = answeredCount >= total;

  await db
    .update(quizSessionsTable)
    .set({
      answers: currentAnswers,
      answeredCount,
      status: isComplete ? "completed" : "in_progress",
      updatedAt: new Date(),
    })
    .where(eq(quizSessionsTable.id, sessionId));

  if (isComplete) {
    res.json({ isComplete: true, progress: 100, sessionId, resultId: null, nextQuestion: null });
    return;
  }

  const answeredIds = Object.keys(currentAnswers);
  const next = getNextQuestion(session.mode, answeredIds, {});

  if (!next) {
    res.json({ isComplete: true, progress: 100, sessionId, resultId: null, nextQuestion: null });
    return;
  }

  const normalized = normalizeQuestion(next.question, answeredCount, total, next.moduleName);
  res.json({
    isComplete: false,
    progress: Math.round((answeredCount / total) * 100),
    sessionId,
    resultId: null,
    nextQuestion: normalized,
  });
});

/**
 * Description Libre: user submits free text, we analyze it and mark session complete.
 */
router.post("/quiz/submit-description", async (req, res) => {
  const { sessionId, text, uid } = req.body as { sessionId: string; text: string; uid?: string };

  if (!sessionId || !text?.trim()) { res.status(400).json({ error: "sessionId and text required" }); return; }

  const analysis = analyzeText(text);

  const syntheticAnswers: Record<string, string> = { free_text: text };
  for (const [dim, score] of Object.entries(analysis.dimensionScores)) {
    syntheticAnswers[`dim_${dim}`] = String(score);
  }
  for (const [sector, score] of Object.entries(analysis.sectorSignals)) {
    const key = sector.replace(/[^a-z]/gi, "_").toLowerCase();
    syntheticAnswers[`sector_${key}`] = String(score);
  }

  await db
    .update(quizSessionsTable)
    .set({
      answers: syntheticAnswers,
      answeredCount: Object.keys(syntheticAnswers).length,
      status: "completed",
      updatedAt: new Date(),
    })
    .where(eq(quizSessionsTable.id, sessionId));

  res.json({
    sessionId,
    detectedTraits: analysis.detectedTraits,
    sectorSignals: analysis.sectorSignals,
    confidence: analysis.confidence,
    wordCount: analysis.wordCount,
    isComplete: true,
  });
});

/**
 * Hybride step 1: analyze free text, return targeted questions for missing dimensions.
 */
router.post("/quiz/analyze-hybrid", async (req, res) => {
  const { sessionId, text, uid } = req.body as { sessionId: string; text: string; uid?: string };

  if (!sessionId || !text?.trim()) { res.status(400).json({ error: "sessionId and text required" }); return; }

  const analysis = analyzeText(text);
  const targetedQuestions = generateTargetedQuestions(analysis.missingDimensions, Object.keys(analysis.dimensionScores));

  const textAnswers: Record<string, string> = { free_text: text };
  for (const [dim, score] of Object.entries(analysis.dimensionScores)) {
    textAnswers[`dim_${dim}`] = String(score);
  }
  for (const [sector, score] of Object.entries(analysis.sectorSignals)) {
    const key = sector.replace(/[^a-z]/gi, "_").toLowerCase();
    textAnswers[`sector_${key}`] = String(score);
  }

  await db
    .update(quizSessionsTable)
    .set({ answers: textAnswers, answeredCount: Object.keys(textAnswers).length, updatedAt: new Date() })
    .where(eq(quizSessionsTable.id, sessionId));

  res.json({
    sessionId,
    detectedTraits: analysis.detectedTraits,
    missingDimensions: analysis.missingDimensions,
    targetedQuestions,
    questionCount: targetedQuestions.length,
    confidence: analysis.confidence,
    wordCount: analysis.wordCount,
  });
});

/**
 * Hybride step 2: submit targeted answers, merge with text analysis, complete session.
 */
router.post("/quiz/submit-hybrid", async (req, res) => {
  const { sessionId, answers } = req.body as { sessionId: string; answers: Record<string, string>; uid?: string };

  if (!sessionId) { res.status(400).json({ error: "sessionId required" }); return; }

  const [session] = await db.select().from(quizSessionsTable).where(eq(quizSessionsTable.id, sessionId)).limit(1);
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  const existingAnswers = (session.answers as Record<string, string>) ?? {};
  const merged = { ...existingAnswers, ...answers };

  await db
    .update(quizSessionsTable)
    .set({
      answers: merged,
      answeredCount: Object.keys(merged).length,
      status: "completed",
      updatedAt: new Date(),
    })
    .where(eq(quizSessionsTable.id, sessionId));

  res.json({ sessionId, isComplete: true, totalAnswers: Object.keys(merged).length });
});

// Link an anonymous session to a user account after login
router.post("/quiz/claim-session", async (req, res) => {
  const { sessionId, uid } = req.body as { sessionId?: string; uid?: string };
  if (!sessionId || !uid) { res.status(400).json({ error: "sessionId and uid required" }); return; }

  // Only claim if the session exists and has no uid (anonymous)
  const [session] = await db.select().from(quizSessionsTable)
    .where(and(eq(quizSessionsTable.id, sessionId), isNull(quizSessionsTable.uid)))
    .limit(1);

  if (!session) { res.json({ claimed: false, reason: "not_found_or_already_owned" }); return; }

  await db.update(quizSessionsTable).set({ uid }).where(eq(quizSessionsTable.id, sessionId));
  await db.update(resultsTable).set({ uid }).where(
    and(eq(resultsTable.sessionId, sessionId), isNull(resultsTable.uid))
  );

  req.log.info({ sessionId, uid }, "Anonymous quiz session claimed after login");
  res.json({ claimed: true, sessionId });
});

export default router;
