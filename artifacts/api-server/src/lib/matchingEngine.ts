import { getCareersData, getActivitesData, type Career } from "./data";
import { calculateDimensionScores } from "./quizEngine";

export interface CareerMatch {
  id: string;
  metier: string;
  secteur: string;
  description: string | null;
  score: number;
  compatibilite: string;
  tendance: string | null;
  salaireMoyen: string | null;
  tauxEmploi: number | null;
}

const SECTOR_KEYWORDS: Record<string, string[]> = {
  "Technologie & Numérique": ["technologie", "informatique", "numérique", "digital", "code", "programmation", "tech"],
  "Santé & Médecine": ["santé", "médecine", "médical", "soins", "biologie", "pharmacie", "clinique"],
  "Finance & Économie": ["finance", "économie", "banque", "comptabilité", "audit", "investissement", "budget"],
  "Droit & Juridique": ["droit", "juridique", "loi", "légal", "justice", "avocat", "procédure"],
  "Arts & Communication": ["art", "création", "design", "graphique", "communication", "médias", "rédaction"],
  "Éducation & Formation": ["enseignement", "éducation", "formation", "pédagogie", "cours", "apprentissage"],
  "Business & Commerce": ["commerce", "vente", "marketing", "business", "entrepreneuriat", "gestion", "stratégie"],
  "Sciences & Recherche": ["science", "recherche", "laboratoire", "analyse", "données", "expérience"],
  "Ingénierie & BTP": ["ingénierie", "construction", "bâtiment", "mécanique", "électrique", "infrastructure"],
  "Agriculture & Environnement": ["agriculture", "environnement", "nature", "durable", "écologie", "agro"],
  "Social & Humanitaire": ["social", "humanitaire", "communauté", "aide", "accompagnement", "psychologie"],
  "Sport & Bien-être": ["sport", "fitness", "bien-être", "coach", "santé physique", "nutrition"],
};

const SOFT_SKILL_SCORES: Record<string, string[]> = {
  leadership: ["Management & Leadership", "Entrepreneuriat", "Stratégie"],
  creativite: ["Arts & Communication", "Design", "Innovation"],
  analyse: ["Finance & Économie", "Sciences & Recherche", "Data"],
  communication: ["Éducation & Formation", "Social & Humanitaire", "Communication"],
  technique: ["Technologie & Numérique", "Ingénierie & BTP"],
  relation: ["Social & Humanitaire", "Santé & Médecine", "Éducation"],
};

function getSectorScore(career: Career, answers: Record<string, string>): number {
  const sectorKw = SECTOR_KEYWORDS[career.secteur] ?? [];
  const allAnswers = Object.values(answers).join(" ").toLowerCase();

  let matches = 0;
  for (const kw of sectorKw) {
    if (allAnswers.includes(kw.toLowerCase())) matches++;
  }
  return Math.min(100, matches * 20);
}

function getSoftSkillScore(career: Career, dimScores: Record<string, number>): number {
  const careerSoftSkills = career.soft_skills.map((s) => s.toLowerCase());
  let score = 0;

  if (careerSoftSkills.some((s) => s.includes("leader") || s.includes("management"))) {
    score += (dimScores["style_travail"] ?? 5) * 5;
  }
  if (careerSoftSkills.some((s) => s.includes("créat") || s.includes("innov"))) {
    score += (dimScores["interets"] ?? 5) * 5;
  }
  if (careerSoftSkills.some((s) => s.includes("analys") || s.includes("logic"))) {
    score += (dimScores["aptitudes_cognitives"] ?? 5) * 5;
  }
  if (careerSoftSkills.some((s) => s.includes("social") || s.includes("communic") || s.includes("empathi"))) {
    score += (dimScores["intelligence_emotionnelle"] ?? 5) * 5;
  }
  if (careerSoftSkills.some((s) => s.includes("autonom") || s.includes("rigueur"))) {
    score += (dimScores["valeurs"] ?? 5) * 5;
  }

  return Math.min(100, score / Math.max(1, careerSoftSkills.length) * 2);
}

function getCompatibiliteLabel(score: number): string {
  if (score >= 80) return "Très compatible";
  if (score >= 60) return "Compatible";
  if (score >= 40) return "Moyennement compatible";
  return "Peu compatible";
}

function getSalaireMoyen(career: Career): string | null {
  const s = career.salaires_fcfa_detail;
  if (s?.confirme_3_5ans) return s.confirme_3_5ans;
  if (s?.moyen) return String(s.moyen);
  return null;
}

export function matchCareers(answers: Record<string, string>): CareerMatch[] {
  const { careers } = getCareersData();
  const dimScores = calculateDimensionScores(answers);

  const scored = careers.map((career) => {
    const sectorScore = getSectorScore(career, answers);
    const softSkillScore = getSoftSkillScore(career, dimScores);
    const popularityBonus = (career.popularite ?? 50) * 0.1;
    const employmentBonus = (career.taux_emploi ?? 70) * 0.2;

    const dimBase =
      ((dimScores["personnalite"] ?? 5) +
        (dimScores["interets"] ?? 5) +
        (dimScores["aptitudes_cognitives"] ?? 5)) /
      3;

    const rawScore =
      sectorScore * 0.3 +
      softSkillScore * 0.3 +
      dimBase * 4 +
      popularityBonus +
      employmentBonus;

    const normalized = Math.min(99, Math.max(10, Math.round(rawScore)));

    return {
      id: career.id,
      metier: career.metier,
      secteur: career.secteur,
      description: career.description,
      score: normalized,
      compatibilite: getCompatibiliteLabel(normalized),
      tendance: career.tendance,
      salaireMoyen: getSalaireMoyen(career),
      tauxEmploi: career.taux_emploi,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 10);
}

export function calculateConfidence(answers: Record<string, string>): { score: number; label: string } {
  const total = Object.keys(answers).length;
  const base = Math.min(100, Math.round((total / 30) * 100));
  const hasOpenText = Object.values(answers).some((a) => a.length > 50);
  const bonus = hasOpenText ? 10 : 0;
  const score = Math.min(100, base + bonus);

  let label = "Faible";
  if (score >= 80) label = "Très fiable";
  else if (score >= 60) label = "Fiable";
  else if (score >= 40) label = "Modéré";

  return { score, label };
}

export function generateProfileSummary(
  dimScores: Record<string, number>,
  topCareers: CareerMatch[]
): string {
  const dominant = Object.entries(dimScores).sort((a, b) => b[1] - a[1]).slice(0, 2);
  const domNames = dominant.map(([k]) => k.replace(/_/g, " ")).join(" et ");

  const top = topCareers[0]?.metier ?? "votre domaine";
  return `Votre profil révèle des forces marquées en ${domNames}. Vous montrez une excellente compatibilité avec les métiers de ${top} et d'autres domaines connexes. Votre analyse indique un potentiel de réussite élevé dans les secteurs identifiés.`;
}

export function getPersonalityTraits(dimScores: Record<string, number>): string[] {
  const traits: string[] = [];

  if ((dimScores["personnalite"] ?? 0) > 6) traits.push("Personnalité affirmée");
  if ((dimScores["intelligence_emotionnelle"] ?? 0) > 6) traits.push("Grande empathie");
  if ((dimScores["aptitudes_cognitives"] ?? 0) > 6) traits.push("Esprit analytique");
  if ((dimScores["interets"] ?? 0) > 6) traits.push("Curiosité intellectuelle");
  if ((dimScores["valeurs"] ?? 0) > 6) traits.push("Sens éthique fort");
  if ((dimScores["style_travail"] ?? 0) > 6) traits.push("Autonomie et initiative");
  if ((dimScores["objectifs"] ?? 0) > 6) traits.push("Orientation résultats");
  if ((dimScores["competences"] ?? 0) > 6) traits.push("Compétences pratiques avancées");

  if (traits.length === 0) traits.push("Profil polyvalent", "Adaptabilité", "Ouverture d'esprit");

  return traits.slice(0, 5);
}

export function getRecommendedFormations(topCareers: CareerMatch[]): string[] {
  const { careers } = getCareersData();
  const formations = new Set<string>();

  for (const match of topCareers.slice(0, 3)) {
    const career = careers.find((c) => c.id === match.id);
    if (career) {
      for (const f of career.formations_recommandees.slice(0, 2)) {
        formations.add(f);
      }
    }
  }

  return Array.from(formations).slice(0, 6);
}

export function getRecommendedActivities(): string[] {
  try {
    const data = getActivitesData() as { activites?: Array<{ nom: string }> };
    const activities = data?.activites ?? [];
    return activities.slice(0, 5).map((a: { nom: string }) => a.nom);
  } catch {
    return [
      "Participer à des hackathons",
      "Rejoindre des communautés professionnelles",
      "Suivre des MOOCs certifiants",
      "Développer un projet personnel",
      "Faire du réseautage LinkedIn",
    ];
  }
}
