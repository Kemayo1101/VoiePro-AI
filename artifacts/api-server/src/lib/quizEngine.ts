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

// Semantic mappings for specific answer values that directly signal dimension level
const ANSWER_DIM_SCORE: Record<string, number> = {
  // Personnalité — ambition / drive
  tres_positif: 9, adapte_bien: 7, accepte_difficilement: 4, difficile: 3, tres_difficile: 2,
  tres_competitif: 9, competitif: 7, collaboratif: 5, non_competitif: 3,
  leader_formel: 9, leader_informel: 8, specialiste: 6, executant_efficace: 5, mediateur: 6, observateur: 4, createur_idees: 7,
  // Personnalité — rigueur
  tres_rigoureux: 9, rigoureux_quand_besoin: 7, creatif_desordre: 5, besoin_aide: 4, desorganise: 2,
  // Personnalité — réaction à l'échec
  rebondit_vite: 9, apprend_continue: 8, affecte_mais_surmonte: 6, demotivant: 3, evite_risques: 3,
  // Stabilité émotionnelle
  tres_stable: 9, stable: 7, variable: 5, intense: 4, tres_emotif: 3,
  // Aptitudes cognitives — compétences en prog
  expert: 10, avance: 8, intermediaire: 6, debutant: 4, notions: 3, aucune: 1,
  // Aptitudes cognitives — vitesse
  tres_rapide_surface: 7, rapide_efficace: 8, lent_profond: 6, variable_speed: 5,
  // Objectifs — horizon
  "3_mois": 9, "6_mois": 8, "1_an": 7, "2_3_ans": 6, "5_ans_plus": 4,
  // Valeurs — impact social
  imperatif: 9, important: 7, bonus: 5, indifferent: 3, non: 1,
  // Compétences — auto-évaluation vs pairs
  top5: 10, top20: 8, dans_la_moyenne: 5, en_dessous: 3, tres_en_dessous: 1,
  // Style travail — gestion deadlines
  anticipe_toujours: 9, dans_les_temps: 7, procrastine_mais_livre: 5, sous_pression_meilleur: 6, deadline_probleme: 2,
  // Formation longue
  oui_absolument: 9, oui_conditions: 7, prefere_court: 4, impossible: 1,
  // Temps formation/semaine
  temps_plein: 9, "10_20h": 7, "5_10h": 5, "2_5h": 3, moins_2h: 1,
};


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
      if (!isNaN(v)) {
        // Normalise to 0-10 range.
        // When q.options is an array (text choices added), use q.echelle for the max.
        // When q.options is an object with min/max (old slider format), use those.
        const opts = q.options as { min?: number; max?: number } | null;
        const isLegacySliderOpts = opts && typeof opts === "object" && !Array.isArray(opts);
        const scaleMin = isLegacySliderOpts ? (opts!.min ?? 1) : 1;
        const scaleMax = isLegacySliderOpts ? (opts!.max ?? 5) : (q.echelle ?? 5);
        const range = Math.max(1, scaleMax - scaleMin);
        score = ((v - scaleMin) / range) * 10;
      }
    } else if (q.type === "boolean") {
      score = answer === "oui" || answer === "true" ? 8 : 3;
    } else if (q.type === "number") {
      const v = parseFloat(answer);
      if (!isNaN(v)) score = Math.min(10, Math.max(0, v / 10));
    } else if (q.type === "single_choice" || q.type === "dropdown") {
      // Use semantic mapping if available, otherwise neutral 6
      score = ANSWER_DIM_SCORE[answer] ?? 6;
    } else if (q.type === "multi_choice" || q.type === "rank_top3" || q.type === "rank_top5") {
      // For multi-choice: count how many high-signal choices were made
      const tokens = answer.split(",").map((t) => t.trim()).filter(Boolean);
      const tokenScores = tokens
        .map((t) => ANSWER_DIM_SCORE[t])
        .filter((s): s is number => s !== undefined);
      score = tokenScores.length > 0
        ? tokenScores.reduce((a, b) => a + b, 0) / tokenScores.length
        : 7;
    } else if (q.type === "open_text") {
      // Longer, more detailed answers signal stronger engagement with this dimension
      const len = answer.trim().length;
      if (len > 200) score = 9;
      else if (len > 100) score = 8;
      else if (len > 50) score = 7;
      else if (len > 20) score = 5;
      else score = 3;
    } else if (q.type === "scenario") {
      score = ANSWER_DIM_SCORE[answer] ?? 6.5;
    }

    dimScores[dim].push(Math.max(0, Math.min(10, score)));
  }

  const result: Record<string, number> = {};
  for (const [dim, scores] of Object.entries(dimScores)) {
    result[dim] = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
  }
  return result;
}
