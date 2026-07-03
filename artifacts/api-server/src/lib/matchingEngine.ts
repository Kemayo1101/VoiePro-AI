import { getCareersData, getActivitesData, type Career } from "./data";
import { calculateDimensionScores } from "./quizEngine";
import { analyzeText } from "./textAnalyzer";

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

// ─────────────────────────────────────────────────────────────────────────────
// SECTOR MAPPING — real career sectors from careers.json
// ─────────────────────────────────────────────────────────────────────────────
const ALL_SECTORS = [
  "Technologie & Numérique",
  "Santé & Médecine",
  "Finance & Comptabilité",
  "Droit & Justice",
  "Éducation & Formation",
  "Construction & Architecture",
  "Artisanat & Métiers Manuels",
  "Alimentation & Restauration",
  "Industrie & Ingénierie",
  "Marketing & Communication",
  "Santé & Bien-être",
  "Transport & Logistique",
  "Ressources Humaines",
  "Environnement & Énergie",
  "Médias & Communication",
  "Entrepreneuriat",
  "Immobilier",
  "Management & Conseil",
  "Langues & International",
  "Arts & Culture",
];

// ─────────────────────────────────────────────────────────────────────────────
// ANSWER VALUE → SECTOR AFFINITIES
// Maps the semantic values of quiz answer options to career sector scores.
// Covers the most important signal questions (QQ047, QQ048, QQ028, QQ035, etc.)
// ─────────────────────────────────────────────────────────────────────────────
const ANSWER_TO_SECTORS: Record<string, Record<string, number>> = {
  // ── QQ047: Domaines qui fascinent ──────────────────────────────────────────
  technologie_ia:          { "Technologie & Numérique": 90 },
  sante_medecine:          { "Santé & Médecine": 85, "Santé & Bien-être": 35 },
  business_entrepreneuriat:{ "Entrepreneuriat": 75, "Management & Conseil": 45 },
  finance_investissement:  { "Finance & Comptabilité": 85 },
  psychologie_comportement:{ "Santé & Médecine": 40, "Ressources Humaines": 55, "Éducation & Formation": 30 },
  arts_culture:            { "Arts & Culture": 85, "Médias & Communication": 40 },
  droit_justice:           { "Droit & Justice": 90 },
  science_recherche:       { "Industrie & Ingénierie": 50, "Technologie & Numérique": 35 },
  environnement_ecologie:  { "Environnement & Énergie": 85 },
  spiritualite_philosophie:{ "Éducation & Formation": 30 },
  histoire_civilisations:  { "Éducation & Formation": 40, "Médias & Communication": 30 },
  sport_performance:       { "Santé & Bien-être": 75 },
  education_pedagogie:     { "Éducation & Formation": 90 },
  architecture_urbanisme:  { "Construction & Architecture": 85 },
  mode_beaute:             { "Arts & Culture": 55, "Marketing & Communication": 35 },
  cuisine_gastronomie:     { "Alimentation & Restauration": 90 },
  voyage_geographie:       { "Langues & International": 60, "Transport & Logistique": 40 },
  agriculture_nature:      { "Environnement & Énergie": 70 },

  // ── QQ048: Passer une journée avec qui ? ──────────────────────────────────
  medecin_chirurgien:      { "Santé & Médecine": 85 },
  entrepreneur_tech:       { "Technologie & Numérique": 60, "Entrepreneuriat": 65 },
  avocat_penal:            { "Droit & Justice": 85 },
  artiste_createur:        { "Arts & Culture": 85, "Médias & Communication": 40 },
  scientifique_labo:       { "Industrie & Ingénierie": 55, "Technologie & Numérique": 35 },
  manager_international:   { "Management & Conseil": 70, "Langues & International": 55 },
  journaliste_terrain:     { "Médias & Communication": 85 },
  architecte:              { "Construction & Architecture": 85 },
  trader_finance:          { "Finance & Comptabilité": 85 },
  prof_formateur:          { "Éducation & Formation": 85 },
  diplomat_politique:      { "Langues & International": 75, "Droit & Justice": 30 },
  cuisinier_chef:          { "Alimentation & Restauration": 85 },
  militaire_special:       { "Transport & Logistique": 40 },
  agriculteur_innovant:    { "Environnement & Énergie": 65 },
  influenceur_createur:    { "Médias & Communication": 75, "Marketing & Communication": 50 },

  // ── QQ028: Matières préférées ──────────────────────────────────────────────
  mathematiques:           { "Finance & Comptabilité": 50, "Technologie & Numérique": 55, "Industrie & Ingénierie": 40 },
  physique_chimie:         { "Industrie & Ingénierie": 65, "Environnement & Énergie": 35 },
  biologie_svt:            { "Santé & Médecine": 65, "Environnement & Énergie": 40 },
  francais_litterature:    { "Médias & Communication": 55, "Éducation & Formation": 45, "Arts & Culture": 35 },
  histoire_geo:            { "Éducation & Formation": 45, "Langues & International": 35 },
  philosophie:             { "Éducation & Formation": 50 },
  informatique:            { "Technologie & Numérique": 85 },
  arts_plastiques:         { "Arts & Culture": 75, "Construction & Architecture": 30 },
  sport_eps:               { "Santé & Bien-être": 60 },
  economie_gestion:        { "Finance & Comptabilité": 60, "Management & Conseil": 55, "Entrepreneuriat": 40 },
  droit:                   { "Droit & Justice": 85 },

  // ── QQ035: RIASEC ─────────────────────────────────────────────────────────
  realiste:                { "Artisanat & Métiers Manuels": 55, "Construction & Architecture": 50, "Industrie & Ingénierie": 45, "Environnement & Énergie": 35 },
  investigateur:           { "Technologie & Numérique": 55, "Industrie & Ingénierie": 50, "Finance & Comptabilité": 35 },
  artistique:              { "Arts & Culture": 75, "Médias & Communication": 55, "Construction & Architecture": 30 },
  social:                  { "Éducation & Formation": 65, "Santé & Médecine": 50, "Ressources Humaines": 55 },
  entreprenant:            { "Entrepreneuriat": 75, "Management & Conseil": 65, "Marketing & Communication": 50 },
  conventionnel:           { "Finance & Comptabilité": 65, "Ressources Humaines": 45, "Management & Conseil": 35 },

  // ── QQ026: Intelligences naturelles ───────────────────────────────────────
  logique_maths:           { "Finance & Comptabilité": 55, "Technologie & Numérique": 65, "Industrie & Ingénierie": 40 },
  langage_mots:            { "Médias & Communication": 65, "Éducation & Formation": 55, "Droit & Justice": 40 },
  musique_rythme:          { "Arts & Culture": 65 },
  espace_visuel:           { "Arts & Culture": 60, "Construction & Architecture": 55, "Technologie & Numérique": 30 },
  corps_mouvement:         { "Santé & Bien-être": 70, "Artisanat & Métiers Manuels": 45 },
  nature_biologie:         { "Environnement & Énergie": 65, "Santé & Médecine": 55 },
  introspection:           { "Santé & Médecine": 35, "Éducation & Formation": 35 },
  relations_humaines:      { "Ressources Humaines": 65, "Éducation & Formation": 55, "Santé & Médecine": 45 },
  systemes_abstraits:      { "Technologie & Numérique": 75, "Finance & Comptabilité": 50, "Industrie & Ingénierie": 40 },

  // ── QQ029: Type de problèmes résolus ─────────────────────────────────────
  abstrait_logique:        { "Technologie & Numérique": 65, "Finance & Comptabilité": 55, "Industrie & Ingénierie": 40 },
  humains_relationnels:    { "Ressources Humaines": 65, "Santé & Médecine": 55, "Éducation & Formation": 55 },
  createurs_esthetiques:   { "Arts & Culture": 75, "Médias & Communication": 55, "Construction & Architecture": 35 },
  concrets_manuels:        { "Artisanat & Métiers Manuels": 75, "Construction & Architecture": 55 },
  systemiques:             { "Technologie & Numérique": 55, "Management & Conseil": 55, "Industrie & Ingénierie": 40 },
  empiriques:              { "Santé & Médecine": 55, "Industrie & Ingénierie": 45, "Environnement & Énergie": 40 },
  commerciaux:             { "Marketing & Communication": 65, "Entrepreneuriat": 65, "Management & Conseil": 45 },

  // ── QQ052: Impact dans 10 ans ─────────────────────────────────────────────
  bati_entreprise:         { "Entrepreneuriat": 80 },
  sauve_vies:              { "Santé & Médecine": 80 },
  enseigne_genere:         { "Éducation & Formation": 80 },
  cree_oeuvres:            { "Arts & Culture": 80, "Médias & Communication": 50 },
  change_politique:        { "Droit & Justice": 55, "Langues & International": 45 },
  bati_patrimoine:         { "Construction & Architecture": 80, "Immobilier": 55 },
  inspire_autres:          { "Éducation & Formation": 55, "Médias & Communication": 55 },
  explorer_monde:          { "Langues & International": 70 },
  expert_reconnu:          { "Industrie & Ingénierie": 40, "Technologie & Numérique": 40 },

  // ── QQ046: Loisirs ────────────────────────────────────────────────────────
  tech_bricolage:          { "Technologie & Numérique": 45, "Artisanat & Métiers Manuels": 35 },
  art_creation:            { "Arts & Culture": 55, "Médias & Communication": 35 },
  gaming:                  { "Technologie & Numérique": 35 },
  ecriture:                { "Médias & Communication": 45, "Éducation & Formation": 30 },
  benevolat:               { "Ressources Humaines": 35, "Éducation & Formation": 35, "Santé & Médecine": 25 },
  nature:                  { "Environnement & Énergie": 40 },
  musique:                 { "Arts & Culture": 45 },
  sport:                   { "Santé & Bien-être": 45 },
  cinema_series:           { "Médias & Communication": 40, "Arts & Culture": 30 },
  jeux_strategie:          { "Management & Conseil": 35, "Finance & Comptabilité": 25 },
  cuisine:                 { "Alimentation & Restauration": 50 },
  voyage:                  { "Langues & International": 45, "Transport & Logistique": 30 },

  // ── QQ053: Rapport à la technologie ──────────────────────────────────────
  passionnee:              { "Technologie & Numérique": 50 },
  utilisateur_confort:     { "Technologie & Numérique": 15 },
  reserve:                 { "Technologie & Numérique": -20 },
  hostile:                 { "Technologie & Numérique": -40 },

  // ── QQ018: Environnement de travail ───────────────────────────────────────
  terrain:                 { "Construction & Architecture": 30, "Environnement & Énergie": 30, "Artisanat & Métiers Manuels": 25 },
  labo_atelier:            { "Industrie & Ingénierie": 35, "Santé & Médecine": 30 },
  contact_public:          { "Médias & Communication": 30, "Alimentation & Restauration": 30, "Santé & Médecine": 25 },

  // ── QQ037: Type d'organisation ───────────────────────────────────────────
  startup:                 { "Technologie & Numérique": 30, "Entrepreneuriat": 40 },
  propre_entreprise:       { "Entrepreneuriat": 60 },
  independant:             { "Entrepreneuriat": 45 },

  // ── QQ011: Rôle dans un groupe ───────────────────────────────────────────
  leader_formel:           { "Management & Conseil": 30, "Entrepreneuriat": 25 },
  createur_idees:          { "Arts & Culture": 25, "Technologie & Numérique": 20 },
  mediateur:               { "Ressources Humaines": 30, "Éducation & Formation": 20 },
  specialiste:             { "Technologie & Numérique": 20, "Finance & Comptabilité": 15 },

  // ── QQ023: Moteur principal ───────────────────────────────────────────────
  impact_social:           { "Éducation & Formation": 35, "Santé & Médecine": 35, "Ressources Humaines": 25 },
  creation:                { "Arts & Culture": 40, "Technologie & Numérique": 25 },
  liberte:                 { "Entrepreneuriat": 40 },
  connaissance:            { "Éducation & Formation": 30, "Industrie & Ingénierie": 25 },

  // ── QQ059: Compétences en programmation ──────────────────────────────────
  avance_prog:             { "Technologie & Numérique": 50 },
  expert_prog:             { "Technologie & Numérique": 70 },
  intermediaire_prog:      { "Technologie & Numérique": 30 },

  // ── QQ065: Outils numériques ─────────────────────────────────────────────
  design_graphique:        { "Arts & Culture": 45, "Marketing & Communication": 40 },
  analyse_donnees:         { "Finance & Comptabilité": 40, "Technologie & Numérique": 40 },
  comptabilite_logiciels:  { "Finance & Comptabilité": 50 },
  cad_conception:          { "Construction & Architecture": 50, "Industrie & Ingénierie": 40 },
  reseaux_sociaux_pro:     { "Marketing & Communication": 45, "Médias & Communication": 35 },

  // ── QQ064: Compétences manuelles ─────────────────────────────────────────
  menuiserie_bois:         { "Artisanat & Métiers Manuels": 65, "Construction & Architecture": 35 },
  electricite:             { "Artisanat & Métiers Manuels": 60, "Industrie & Ingénierie": 45 },
  mecanique:               { "Artisanat & Métiers Manuels": 60, "Transport & Logistique": 30 },
  plomberie:               { "Artisanat & Métiers Manuels": 65 },
  maconnerie:              { "Construction & Architecture": 65, "Artisanat & Métiers Manuels": 50 },
  couture_textile:         { "Arts & Culture": 55, "Artisanat & Métiers Manuels": 60 },
  cuisine_pro:             { "Alimentation & Restauration": 75 },
  agriculture_tech:        { "Environnement & Énergie": 65 },
  impression_3d:           { "Technologie & Numérique": 40, "Industrie & Ingénierie": 40 },
  soudure_metallurgie:     { "Industrie & Ingénierie": 65, "Artisanat & Métiers Manuels": 50 },

  // ── QQ076 / Q076: Métiers déjà en tête ───────────────────────────────────
  // (free text — handled by textAnalyzer, not here)
};

// ─────────────────────────────────────────────────────────────────────────────
// REFUSAL PENALTIES — what user refuses to do → penalise certain sectors
// ─────────────────────────────────────────────────────────────────────────────
const REFUSAL_PENALTIES: Record<string, Record<string, number>> = {
  contact_mort:       { "Santé & Médecine": -40 },
  travail_physique:   { "Artisanat & Métiers Manuels": -50, "Construction & Architecture": -40, "Transport & Logistique": -30 },
  bureau_sedentaire:  { "Finance & Comptabilité": -25, "Technologie & Numérique": -15, "Droit & Justice": -20 },
  vente_pression:     { "Marketing & Communication": -40, "Entrepreneuriat": -20 },
  hierarchie_rigide:  { "Management & Conseil": -20 },
  repetitif:          { "Artisanat & Métiers Manuels": -25, "Transport & Logistique": -20 },
  sans_sens:          {}, // affects nothing specific, it's a motivation cue
  jugement_public:    { "Médias & Communication": -30, "Arts & Culture": -20 },
  voyages_frequents:  { "Langues & International": -30, "Transport & Logistique": -25 },
  pression_extreme:   { "Finance & Comptabilité": -20, "Santé & Médecine": -15 },
};

// ─────────────────────────────────────────────────────────────────────────────
// SOFT SKILL → DIMENSION mapping
// Maps a career's soft skills (lowercased) to user dimension score keys
// ─────────────────────────────────────────────────────────────────────────────
const SOFT_SKILL_TO_DIM: Array<{ patterns: string[]; dim: string; weight: number }> = [
  { patterns: ["leadership", "direction", "diriger"],                  dim: "objectifs",              weight: 1.2 },
  { patterns: ["entrepreneuri", "stratég"],                            dim: "objectifs",              weight: 1.0 },
  { patterns: ["autonomie", "indépendance", "initiative"],             dim: "style_travail",          weight: 1.1 },
  { patterns: ["organisation", "planification", "rigueur"],            dim: "style_travail",          weight: 1.0 },
  { patterns: ["empathie", "écoute", "relation", "social"],            dim: "personnalite",           weight: 1.1 },
  { patterns: ["communication", "pédagogie", "vulgarisation"],         dim: "personnalite",           weight: 1.0 },
  { patterns: ["créativ", "innovation", "design thinking"],            dim: "interets",               weight: 1.2 },
  { patterns: ["curiosité", "veille", "apprentissage"],                dim: "interets",               weight: 1.0 },
  { patterns: ["esprit analytique", "analyse", "logique", "rigueur scientifique"], dim: "aptitudes_cognitives", weight: 1.2 },
  { patterns: ["résolution de problème", "problem solving"],           dim: "aptitudes_cognitives",   weight: 1.1 },
  { patterns: ["pensée systémique", "vision globale", "stratégie"],    dim: "aptitudes_cognitives",   weight: 1.0 },
  { patterns: ["gestion du stress", "résilience", "résistance"],       dim: "valeurs",                weight: 1.0 },
  { patterns: ["sens du service", "altruisme", "humanisme"],           dim: "valeurs",                weight: 1.0 },
  { patterns: ["travail en équipe", "coopération", "collaboration"],   dim: "style_travail",          weight: 0.9 },
  { patterns: ["précision", "minutie", "vigilance", "fiabilité"],      dim: "aptitudes_cognitives",   weight: 1.0 },
  { patterns: ["adaptabilité", "flexibilité"],                         dim: "personnalite",           weight: 0.9 },
  { patterns: ["prise de décision", "sang-froid"],                     dim: "objectifs",              weight: 1.0 },
  { patterns: ["négociation", "persuasion"],                           dim: "objectifs",              weight: 0.9 },
  { patterns: ["compétences", "technique"],                            dim: "competences",            weight: 0.8 },
];

// ─────────────────────────────────────────────────────────────────────────────
// COMPETENCE SIGNALS — map answer values to career technical skill keywords
// ─────────────────────────────────────────────────────────────────────────────
const COMPETENCE_SIGNALS: Record<string, string[]> = {
  // programming skill levels
  avance:             ["programmation", "développement", "code", "python", "javascript", "logiciel", "data"],
  expert:             ["programmation", "développement", "code", "algorithme", "architecture", "cloud", "ia"],
  intermediaire:      ["programmation", "web", "digital", "numérique"],
  // manual skills
  menuiserie_bois:    ["menuiserie", "bois", "charpente", "ébénisterie"],
  electricite:        ["électricité", "électrique", "réseau", "câblage"],
  mecanique:          ["mécanique", "moteur", "maintenance", "réparation"],
  maconnerie:         ["maçonnerie", "béton", "construction", "bâtiment"],
  couture_textile:    ["textile", "couture", "mode", "confection"],
  cuisine_pro:        ["cuisine", "gastronomie", "restauration", "pâtisserie"],
  soudure_metallurgie:["soudure", "métallurgie", "forge", "usinage"],
  // tool skills
  excel_avance:       ["excel", "tableur", "données", "analyse"],
  design_graphique:   ["design", "graphique", "adobe", "figma", "illustration"],
  analyse_donnees:    ["données", "statistiques", "sql", "python", "tableau"],
  comptabilite_logiciels: ["comptabilité", "finance", "audit", "bilan"],
  cad_conception:     ["autocad", "conception", "architecture", "bureau d'études"],
  crm_salesforce:     ["commercial", "vente", "crm", "relation client"],
  // language skills
  anglais_pro:        ["international", "anglais", "négociation internationale"],
  bilingue:           ["international", "traduction", "diplomatie", "export"],
};

// ─────────────────────────────────────────────────────────────────────────────
// CORE FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Extract sector affinity scores from quiz answers.
 * Returns a map of sector → score (0-100+, cumulative, will be normalised later).
 */
function extractSectorAffinities(
  answers: Record<string, string>,
  textSignals?: Record<string, number>
): Record<string, number> {
  const affinities: Record<string, number> = {};

  // Initialise all known sectors to 0
  for (const s of ALL_SECTORS) affinities[s] = 0;

  // Process each answer value (handles comma-separated multi-choice too)
  for (const rawValue of Object.values(answers)) {
    if (!rawValue || rawValue === "free_text") continue;
    const tokens = rawValue.split(",").map((t) => t.trim());

    for (const token of tokens) {
      // Special case: QQ059 programming level prefixed mapping
      let lookupToken = token;
      if (token === "avance" || token === "expert") {
        // Might be programming (QQ059) or project management (QQ061) — handled by ANSWER_TO_SECTORS
        lookupToken = token + "_prog";
        const progMap = ANSWER_TO_SECTORS[lookupToken];
        if (progMap) {
          for (const [sec, pts] of Object.entries(progMap)) {
            affinities[sec] = (affinities[sec] ?? 0) + pts;
          }
          lookupToken = token; // also try plain token below
        }
      }

      const sectorMap = ANSWER_TO_SECTORS[lookupToken];
      if (sectorMap) {
        for (const [sec, pts] of Object.entries(sectorMap)) {
          affinities[sec] = (affinities[sec] ?? 0) + pts;
        }
      }
    }
  }

  // Merge text analysis signals (from description_libre or hybrid mode)
  if (textSignals) {
    for (const [sec, pts] of Object.entries(textSignals)) {
      if (affinities[sec] !== undefined) {
        affinities[sec] += pts * 1.2; // text signals are high-quality, boost slightly
      }
    }
  }

  // Apply refusal penalties (QQ039 — things user refuses to do)
  const refusals = answers["QQ039"] ?? answers["Q039"] ?? "";
  if (refusals) {
    const refusalTokens = refusals.split(",").map((t) => t.trim());
    for (const ref of refusalTokens) {
      const penalty = REFUSAL_PENALTIES[ref];
      if (penalty) {
        for (const [sec, pts] of Object.entries(penalty)) {
          affinities[sec] = (affinities[sec] ?? 0) + pts;
        }
      }
    }
  }

  // Clamp each sector to [0, 300] before normalising
  for (const s of ALL_SECTORS) {
    affinities[s] = Math.max(0, Math.min(300, affinities[s] ?? 0));
  }

  return affinities;
}

/**
 * Score how well a career's soft skills match the user's dimension scores.
 * Returns 0-100.
 */
function scoreSoftSkillMatch(career: Career, dimScores: Record<string, number>): number {
  if (!career.soft_skills || career.soft_skills.length === 0) return 50;

  let totalScore = 0;
  let totalWeight = 0;

  for (const skill of career.soft_skills) {
    const skillLower = skill.toLowerCase();

    for (const { patterns, dim, weight } of SOFT_SKILL_TO_DIM) {
      if (patterns.some((p) => skillLower.includes(p))) {
        const dimScore = dimScores[dim] ?? 5;
        // Convert 0-10 dim score to 0-100 contribution
        totalScore += (dimScore / 10) * 100 * weight;
        totalWeight += weight;
        break; // use first matching rule per skill
      }
    }
  }

  if (totalWeight === 0) return 50;
  return Math.min(100, Math.round(totalScore / totalWeight));
}

/**
 * Score competence overlap between what user can do and what career requires.
 * Returns 0-100 (boost score, default 50 = neutral).
 */
function scoreCompetenceMatch(career: Career, answers: Record<string, string>): number {
  const careerSkills = [
    ...career.competences_requises,
    ...career.soft_skills,
  ]
    .join(" ")
    .toLowerCase();

  let matchPoints = 0;
  let checked = 0;

  for (const [answerValue, keywords] of Object.entries(COMPETENCE_SIGNALS)) {
    // Check if user has this skill
    const userHas = Object.values(answers).some(
      (v) => v.split(",").map((t) => t.trim()).includes(answerValue)
    );
    if (!userHas) continue;

    checked++;
    // Check if career requires it
    if (keywords.some((kw) => careerSkills.includes(kw))) {
      matchPoints += 30;
    }
  }

  if (checked === 0) return 50;
  return Math.min(100, 50 + matchPoints);
}

/**
 * Score sector alignment: how well career's sector matches user's affinities.
 * Returns 0-100.
 */
function scoreSectorAlignment(career: Career, affinities: Record<string, number>): number {
  const maxPossible = Math.max(...Object.values(affinities), 1);
  const careerSectorScore = affinities[career.secteur] ?? 0;

  // Normalise against the max sector score the user has
  const normalised = Math.round((careerSectorScore / maxPossible) * 100);
  return Math.max(0, Math.min(100, normalised));
}

/**
 * Bonus for careers with high employment and market signal.
 */
function getMarketBonus(career: Career): number {
  const emp = career.taux_emploi ?? 70;
  const pop = career.popularite ?? 50;
  return (emp * 0.15 + pop * 0.05);
}

function getCompatibiliteLabel(score: number): string {
  if (score >= 82) return "Très compatible";
  if (score >= 65) return "Compatible";
  if (score >= 48) return "Moyennement compatible";
  return "Peu compatible";
}

function getSalaireMoyen(career: Career): string | null {
  const s = career.salaires_fcfa_detail;
  if (s?.confirme_3_5ans) return s.confirme_3_5ans;
  if (s?.moyen) return String(s.moyen);
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// OPEN TEXT MINING
// Scan open-text answers for job/domain mentions that boost specific sectors
// ─────────────────────────────────────────────────────────────────────────────
const TEXT_ANSWER_SECTOR_HINTS: Array<{ terms: string[]; sectors: Record<string, number> }> = [
  { terms: ["développeur", "programmer", "coder", "informaticien", "devops", "data scientist", "data analyst", "cybersécurité"],
    sectors: { "Technologie & Numérique": 60 } },
  { terms: ["médecin", "infirmier", "pharmacien", "chirurgien", "sage-femme", "dentiste", "kinésithérapeute"],
    sectors: { "Santé & Médecine": 60 } },
  { terms: ["avocat", "magistrat", "notaire", "juriste", "juge"],
    sectors: { "Droit & Justice": 60 } },
  { terms: ["comptable", "auditeur", "financier", "banquier", "contrôleur de gestion", "actuaire"],
    sectors: { "Finance & Comptabilité": 60 } },
  { terms: ["enseignant", "professeur", "formateur", "instituteur"],
    sectors: { "Éducation & Formation": 60 } },
  { terms: ["architecte", "urbaniste", "géomètre"],
    sectors: { "Construction & Architecture": 60 } },
  { terms: ["cuisinier", "chef", "restaurateur", "pâtissier"],
    sectors: { "Alimentation & Restauration": 60 } },
  { terms: ["journaliste", "rédacteur", "community manager", "communication", "attaché de presse"],
    sectors: { "Médias & Communication": 60 } },
  { terms: ["entrepreneur", "fondateur", "créer mon entreprise", "startup"],
    sectors: { "Entrepreneuriat": 60 } },
  { terms: ["designer", "graphiste", "illustrateur", "artiste", "musicien"],
    sectors: { "Arts & Culture": 60 } },
  { terms: ["ingénieur", "technicien", "électricien", "mécanicien"],
    sectors: { "Industrie & Ingénierie": 50 } },
  { terms: ["marketing", "commercial", "chef de produit", "brand manager"],
    sectors: { "Marketing & Communication": 60 } },
  { terms: ["rh", "ressources humaines", "recruteur", "psychologue du travail"],
    sectors: { "Ressources Humaines": 60 } },
  { terms: ["environnement", "énergie renouvelable", "écologie", "agronome"],
    sectors: { "Environnement & Énergie": 60 } },
  { terms: ["logistique", "transport", "supply chain", "douanier"],
    sectors: { "Transport & Logistique": 60 } },
  { terms: ["coach", "kiné", "sport", "diététicien", "bien-être"],
    sectors: { "Santé & Bien-être": 60 } },
  { terms: ["conseiller", "consultant", "manager", "directeur"],
    sectors: { "Management & Conseil": 50 } },
  { terms: ["agent immobilier", "promoteur immobilier"],
    sectors: { "Immobilier": 60 } },
  { terms: ["traducteur", "diplomate", "international", "import export"],
    sectors: { "Langues & International": 60 } },
  { terms: ["menuisier", "électricien", "plombier", "soudeur", "artisan"],
    sectors: { "Artisanat & Métiers Manuels": 60 } },
];

function mineOpenTextAnswers(answers: Record<string, string>): Record<string, number> {
  const extraSignals: Record<string, number> = {};
  // Also mine the free_text field for description_libre / hybrid modes
  const openTextQuestions = ["free_text", "Q040", "Q047", "Q049", "Q050", "Q051", "Q067", "Q068", "Q071", "Q076", "Q077", "Q078", "Q094", "Q098", "Q106", "Q112", "Q114", "Q115", "Q116", "Q117", "Q120", "Q132", "Q135"];

  for (const qId of openTextQuestions) {
    const text = answers[qId] ?? "";
    if (text.length < 5) continue;
    const lower = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    for (const { terms, sectors } of TEXT_ANSWER_SECTOR_HINTS) {
      if (terms.some((t) => lower.includes(t))) {
        for (const [sec, pts] of Object.entries(sectors)) {
          extraSignals[sec] = (extraSignals[sec] ?? 0) + pts;
        }
      }
    }
  }

  return extraSignals;
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN EXPORT: matchCareers
// ─────────────────────────────────────────────────────────────────────────────
export function matchCareers(
  answers: Record<string, string>,
  textSignals?: Record<string, number>
): CareerMatch[] {
  const { careers } = getCareersData();
  const dimScores = calculateDimensionScores(answers);

  // If there's a free_text answer, run textAnalyzer on it
  let mergedTextSignals: Record<string, number> | undefined = textSignals;
  const freeText = answers["free_text"] ?? "";
  if (freeText.length > 20) {
    const textResult = analyzeText(freeText);
    mergedTextSignals = textSignals
      ? mergeSignals(textSignals, textResult.sectorSignals)
      : textResult.sectorSignals;
  }

  // Mine open-text answers for additional sector signals
  const openTextBoosts = mineOpenTextAnswers(answers);
  if (Object.keys(openTextBoosts).length > 0) {
    mergedTextSignals = mergeSignals(mergedTextSignals ?? {}, openTextBoosts);
  }

  // Build sector affinities from all signals
  const sectorAffinities = extractSectorAffinities(answers, mergedTextSignals);

  const hasAnySectorSignal = Object.values(sectorAffinities).some((v) => v > 10);

  const scored = careers.map((career) => {
    // Component 1: Sector alignment (40% weight)
    const sectorScore = hasAnySectorSignal
      ? scoreSectorAlignment(career, sectorAffinities)
      : 50; // neutral if no sector signals

    // Component 2: Soft skill match (30% weight)
    const softScore = scoreSoftSkillMatch(career, dimScores);

    // Component 3: Competence overlap (15% weight)
    const competenceScore = scoreCompetenceMatch(career, answers);

    // Component 4: Core personality/interest/cognitive base (15% weight)
    // Normalise dim scores (0-10) to 0-100 range
    const personalityBase =
      ((dimScores["personnalite"] ?? 5) +
        (dimScores["interets"] ?? 5) +
        (dimScores["aptitudes_cognitives"] ?? 5)) /
      3;
    const baseScore = (personalityBase / 10) * 100;

    // Weighted combination
    const weighted =
      sectorScore * 0.40 +
      softScore * 0.30 +
      competenceScore * 0.15 +
      baseScore * 0.15;

    // Market bonus (small — max ~20 points)
    const marketBonus = getMarketBonus(career);

    // Final score: map to 30-99 range to be meaningful
    // weighted is 0-100, marketBonus is 0-20
    const rawScore = weighted + marketBonus;
    const normalized = Math.min(99, Math.max(30, Math.round(rawScore)));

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

  // Return top 10 with diversity: ensure at least 2 different sectors in top 5
  return ensureDiversity(scored);
}

/**
 * Ensure top results aren't all from the same sector.
 * Keeps the best match from each sector until we have 10.
 */
function ensureDiversity(sorted: CareerMatch[]): CareerMatch[] {
  if (sorted.length <= 10) return sorted;

  const top5 = sorted.slice(0, 5);
  const uniqueSectors = new Set(top5.map((c) => c.secteur));

  // If top 5 has at least 3 different sectors, results are diverse enough
  if (uniqueSectors.size >= 3) return sorted.slice(0, 10);

  // Otherwise, interleave results from different sectors
  const seen = new Set<string>();
  const result: CareerMatch[] = [];
  const fallback: CareerMatch[] = [];

  for (const career of sorted) {
    if (result.length >= 10) break;
    if (!seen.has(career.secteur) || result.length >= 6) {
      result.push(career);
      seen.add(career.secteur);
    } else {
      fallback.push(career);
    }
  }

  // Fill remaining slots with best fallback
  for (const c of fallback) {
    if (result.length >= 10) break;
    result.push(c);
  }

  result.sort((a, b) => b.score - a.score);
  return result.slice(0, 10);
}

function mergeSignals(
  a: Record<string, number>,
  b: Record<string, number>
): Record<string, number> {
  const out: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = (out[k] ?? 0) + v;
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// CONFIDENCE SCORE — based on answer completeness and richness
// ─────────────────────────────────────────────────────────────────────────────
export function calculateConfidence(answers: Record<string, string>): { score: number; label: string } {
  const total = Object.keys(answers).length;
  const base = Math.min(85, Math.round((total / 30) * 85));

  // Rich open-text answers boost confidence
  const richTextCount = Object.values(answers).filter((a) => a.length > 80).length;
  const textBonus = Math.min(15, richTextCount * 5);

  // Having key signal questions answered boosts confidence
  const keyQuestions = ["QQ047", "QQ048", "QQ035", "QQ028", "QQ029", "QQ052"];
  const keyAnswered = keyQuestions.filter((q) => answers[q] && answers[q].length > 0).length;
  const keyBonus = Math.min(10, keyAnswered * 2);

  const score = Math.min(100, base + textBonus + keyBonus);

  let label = "Faible";
  if (score >= 80) label = "Très fiable";
  else if (score >= 60) label = "Fiable";
  else if (score >= 40) label = "Modéré";

  return { score, label };
}

// ─────────────────────────────────────────────────────────────────────────────
// PROFILE SUMMARY — narrative description of the user's profile
// ─────────────────────────────────────────────────────────────────────────────
export function generateProfileSummary(
  dimScores: Record<string, number>,
  topCareers: CareerMatch[]
): string {
  const sorted = Object.entries(dimScores)
    .filter(([k]) => k !== "contexte_vie")
    .sort((a, b) => b[1] - a[1]);

  const dominant = sorted.slice(0, 2);

  const DIM_LABELS: Record<string, string> = {
    personnalite: "traits de personnalité affirmés",
    intelligence_emotionnelle: "forte intelligence émotionnelle",
    aptitudes_cognitives: "aptitudes analytiques et cognitives",
    interets: "intérêts intellectuels marqués",
    valeurs: "valeurs professionnelles solides",
    style_travail: "style de travail structuré",
    objectifs: "orientation vers les résultats et l'ambition",
    competences: "compétences pratiques développées",
  };

  const domNames = dominant
    .map(([k]) => DIM_LABELS[k] ?? k.replace(/_/g, " "))
    .join(" et ");

  const uniqueSectors = [...new Set(topCareers.slice(0, 3).map((c) => c.secteur))];
  const sectorStr = uniqueSectors.slice(0, 2).join(", ");
  const top = topCareers[0]?.metier ?? "votre domaine";

  return `Votre profil révèle des forces marquées en ${domNames}. L'analyse de vos réponses montre une excellente compatibilité avec des métiers comme ${top} et d'autres professions dans les secteurs ${sectorStr}. Votre profil indique un potentiel de réussite élevé dans les domaines identifiés — les recommandations ci-dessous sont calibrées sur vos aptitudes naturelles, vos intérêts et votre style de travail.`;
}

// ─────────────────────────────────────────────────────────────────────────────
// PERSONALITY TRAITS
// ─────────────────────────────────────────────────────────────────────────────
export function getPersonalityTraits(dimScores: Record<string, number>): string[] {
  const traits: string[] = [];

  if ((dimScores["objectifs"] ?? 0) > 6) traits.push("Orienté(e) résultats");
  if ((dimScores["personnalite"] ?? 0) > 6) traits.push("Personnalité affirmée");
  if ((dimScores["personnalite"] ?? 0) > 6.5) traits.push("Charisme naturel");
  if ((dimScores["intelligence_emotionnelle"] ?? 0) > 6) traits.push("Grande empathie");
  if ((dimScores["aptitudes_cognitives"] ?? 0) > 6.5) traits.push("Esprit analytique");
  if ((dimScores["aptitudes_cognitives"] ?? 0) > 7) traits.push("Logique affûtée");
  if ((dimScores["interets"] ?? 0) > 6) traits.push("Curiosité intellectuelle");
  if ((dimScores["interets"] ?? 0) > 6.5) traits.push("Passion du savoir");
  if ((dimScores["valeurs"] ?? 0) > 6) traits.push("Sens éthique fort");
  if ((dimScores["style_travail"] ?? 0) > 6) traits.push("Autonomie et initiative");
  if ((dimScores["competences"] ?? 0) > 6) traits.push("Compétences pratiques avancées");

  if (traits.length === 0) traits.push("Profil polyvalent", "Adaptabilité", "Ouverture d'esprit");

  return traits.slice(0, 5);
}

// ─────────────────────────────────────────────────────────────────────────────
// FORMATIONS — derived from top matching careers
// ─────────────────────────────────────────────────────────────────────────────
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

// ─────────────────────────────────────────────────────────────────────────────
// ACTIVITIES
// ─────────────────────────────────────────────────────────────────────────────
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
