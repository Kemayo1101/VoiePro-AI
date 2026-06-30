import { getQuestionsData, getAllQuestions, type Question, type QuestionOption } from "./data";

const STANDARD_MAX = 30;

export interface NormalizedQuestion {
  id: string;
  texte: string;
  sous_texte: string | null;
  type: string;
  module: string;
  options: Array<{ valeur: string; label: string }> | null;
  scaleMin: number | null;
  scaleMax: number | null;
  scaleLabels: string[] | null;
  maxChoices: number | null;
  obligatoire: boolean;
  progressPercent: number;
  questionNumber: number;
  totalQuestions: number;
}

export function normalizeQuestion(q: Question, index: number, total: number, moduleName: string): NormalizedQuestion {
  let options: Array<{ valeur: string; label: string }> | null = null;
  let scaleMin: number | null = null;
  let scaleMax: number | null = null;
  let scaleLabels: string[] | null = null;

  if (Array.isArray(q.options)) {
    if (q.options.length > 0 && typeof (q.options[0] as QuestionOption).valeur === "string") {
      options = q.options as Array<{ valeur: string; label: string }>;
    } else if (q.options.length > 0 && typeof q.options[0] === "string") {
      options = (q.options as string[]).map((s) => ({ valeur: s, label: s }));
    }
  } else if (q.options && typeof q.options === "object" && !Array.isArray(q.options)) {
    const opts = q.options as { min?: number; max?: number; etiquettes?: string[]; labels?: string[] };
    scaleMin = opts.min ?? 1;
    scaleMax = opts.max ?? 10;
    scaleLabels = opts.etiquettes ?? opts.labels ?? null;
  }

  if (q.type === "scale" || q.type === "scale_bipolar") {
    if (!scaleMin) scaleMin = 1;
    if (!scaleMax) scaleMax = 5;
  }

  return {
    id: q.id,
    texte: q.texte,
    sous_texte: q.sous_texte ?? null,
    type: q.type,
    module: moduleName,
    options,
    scaleMin,
    scaleMax,
    scaleLabels,
    maxChoices: q.maxChoices ?? (q.type === "rank_top3" ? 3 : q.type === "rank_top5" ? 5 : null),
    obligatoire: q.obligatoire,
    progressPercent: Math.round(((index + 1) / total) * 100),
    questionNumber: index + 1,
    totalQuestions: total,
  };
}

export function getStandardQuestions(answeredIds: string[] = []): {
  questions: Array<{ question: Question; moduleName: string }>;
  total: number;
} {
  const data = getQuestionsData();
  const modules = data.modules;

  const all: Array<{ question: Question; moduleName: string }> = [];
  for (const mod of modules) {
    for (const q of mod.questions) {
      all.push({ question: q, moduleName: mod.nom });
    }
  }

  const unanswered = all.filter((q) => !answeredIds.includes(q.question.id));
  const selected = unanswered.slice(0, STANDARD_MAX);
  return { questions: selected, total: Math.min(STANDARD_MAX, all.length) };
}

export function getNextQuestion(
  mode: string,
  answeredIds: string[],
  scores: Record<string, number> = {}
): { question: Question; moduleName: string; questionIndex: number; total: number } | null {
  const data = getQuestionsData();

  if (mode === "standard") {
    const all: Array<{ question: Question; moduleName: string }> = [];
    for (const mod of data.modules) {
      for (const q of mod.questions) {
        all.push({ question: q, moduleName: mod.nom });
      }
    }
    const unanswered = all.filter((q) => !answeredIds.includes(q.question.id));
    if (unanswered.length === 0 || answeredIds.length >= STANDARD_MAX) return null;

    const next = unanswered[0];
    return {
      question: next.question,
      moduleName: next.moduleName,
      questionIndex: answeredIds.length,
      total: STANDARD_MAX,
    };
  }

  if (mode === "intelligent" || mode === "hybrid") {
    const maxQ = mode === "intelligent" ? 25 : 30;
    if (answeredIds.length >= maxQ) return null;

    const all: Array<{ question: Question; moduleName: string; priority: number }> = [];
    for (const mod of data.modules) {
      for (const q of mod.questions) {
        if (answeredIds.includes(q.id)) continue;
        const dimScore = scores[q.dimension_analysee] ?? 5;
        const priority = dimScore > 7 ? 2 : dimScore < 3 ? 2 : 1;
        all.push({ question: q, moduleName: mod.nom, priority });
      }
    }

    if (all.length === 0) return null;
    all.sort((a, b) => b.priority - a.priority);
    const next = all[0];
    return {
      question: next.question,
      moduleName: next.moduleName,
      questionIndex: answeredIds.length,
      total: maxQ,
    };
  }

  return null;
}

export function calculateDimensionScores(answers: Record<string, string>): Record<string, number> {
  const allQ = getAllQuestions();
  const dimScores: Record<string, number[]> = {};

  for (const q of allQ) {
    const answer = answers[q.id];
    if (!answer) continue;

    const dim = q.dimension_analysee;
    if (!dimScores[dim]) dimScores[dim] = [];

    let score = 5;
    if (q.type === "scale" || q.type === "scale_bipolar") {
      const v = parseFloat(answer);
      if (!isNaN(v)) score = (v / 10) * 10;
    } else if (q.type === "boolean") {
      score = answer === "oui" || answer === "true" ? 8 : 3;
    } else if (q.type === "number") {
      const v = parseFloat(answer);
      if (!isNaN(v)) score = Math.min(10, Math.max(0, v / 10));
    } else if (q.type === "single_choice" || q.type === "dropdown") {
      score = 6;
    } else if (q.type === "multi_choice" || q.type === "rank_top3" || q.type === "rank_top5") {
      score = 7;
    } else if (q.type === "open_text") {
      score = answer.length > 50 ? 8 : 5;
    } else if (q.type === "scenario") {
      score = 6.5;
    }

    dimScores[dim].push(score);
  }

  const result: Record<string, number> = {};
  for (const [dim, scores] of Object.entries(dimScores)) {
    result[dim] = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
  }
  return result;
}
