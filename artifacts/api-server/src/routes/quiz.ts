import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { db } from "@workspace/db";
import { quizSessionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getNextQuestion, normalizeQuestion } from "../lib/quizEngine";
import { getAllQuestions } from "../lib/data";

const router = Router();

router.post("/quiz/session", async (req, res) => {
  const { uid, mode, country } = req.body as { uid?: string; mode: string; country?: string };
  const id = uuidv4();
  const totalQuestions = mode === "intelligent" ? 25 : 30;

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

router.post("/quiz/analyze-text", async (req, res) => {
  const { text, sessionId } = req.body as { text: string; sessionId: string; uid?: string };

  const words = text.toLowerCase().split(/\s+/);
  const traits: string[] = [];

  const keywordMap: Record<string, string> = {
    créat: "Créativité",
    innov: "Innovation",
    techn: "Technologie",
    data: "Données",
    social: "Social",
    écologi: "Environnement",
    financ: "Finance",
    enseign: "Éducation",
    médecin: "Médecine",
    communic: "Communication",
    design: "Design",
    sport: "Sport",
    art: "Arts",
    droit: "Droit",
    science: "Sciences",
  };

  for (const word of words) {
    for (const [kw, trait] of Object.entries(keywordMap)) {
      if (word.includes(kw) && !traits.includes(trait)) traits.push(trait);
    }
  }

  const [session] = await db.select().from(quizSessionsTable).where(eq(quizSessionsTable.id, sessionId)).limit(1);
  const answeredIds = session?.answers ? Object.keys(session.answers as Record<string, string>) : [];

  const next = getNextQuestion("hybrid", answeredIds, {});
  const followUpQuestions = next
    ? [normalizeQuestion(next.question, answeredIds.length, 30, next.moduleName)]
    : [];

  res.json({ detectedTraits: traits.slice(0, 5), followUpQuestions, sessionId });
});

export default router;
