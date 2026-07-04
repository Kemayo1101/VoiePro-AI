import fs from "fs";
import path from "path";

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const dataDir = path.resolve(workspaceRoot, "artifacts/api-server/data");

function loadJson<T>(filename: string): T {
  const filePath = path.join(dataDir, filename);
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

export interface QuestionOption {
  valeur: string;
  label: string;
}

export interface Question {
  id: string;
  texte: string;
  sous_texte?: string;
  type: string;
  options?: QuestionOption[] | string[] | { min: number; max: number; unite?: string };
  obligatoire: boolean;
  dimension_analysee: string;
  impact_scoring: string;
  maxChoices?: number;
  scaleMin?: number;
  scaleMax?: number;
  scaleLabels?: string[];
  echelle?: number;
  pole_gauche?: string;
  pole_droit?: string;
}

export interface Module {
  id: string;
  nom: string;
  description: string;
  icone: string;
  ordre: number;
  questions: Question[];
}

export interface Career {
  id: string;
  metier: string;
  secteur: string;
  description: string;
  competences_requises: string[];
  niveau_etudes: string;
  formations_recommandees: string[];
  popularite: number;
  debouches: string[];
  taux_emploi: number;
  evolution_carriere: string[];
  soft_skills: string[];
  type_travail: string;
  tendance: string;
  tendance_globale_detail: Record<string, unknown>;
  tendance_afrique_ouest?: Record<string, unknown>;
  salaires_fcfa_detail: Record<string, string>;
  statistiques_emploi: Record<string, unknown>;
  certifications_cles?: string[];
  alertes_marche?: string[];
  plan_action_12_mois?: Record<string, unknown>;
  simulateur_vie?: Record<string, unknown>;
}

let _questionsData: { metadata: Record<string, unknown>; modules: Module[] } | null = null;
let _careersData: { metadata: Record<string, unknown>; careers: Career[] } | null = null;
let _salairesData: Record<string, unknown> | null = null;
let _activitesData: unknown | null = null;
let _marketData: unknown | null = null;

export function getQuestionsData() {
  if (!_questionsData) {
    _questionsData = loadJson("questions.json");
  }
  return _questionsData!;
}

export function getCareersData() {
  if (!_careersData) {
    _careersData = loadJson("careers.json");
  }
  return _careersData!;
}

export function getSalairesData() {
  if (!_salairesData) {
    _salairesData = loadJson("salaires.json");
  }
  return _salairesData!;
}

export function getActivitesData() {
  if (!_activitesData) {
    _activitesData = loadJson("activites.json");
  }
  return _activitesData!;
}

export function getMarketData() {
  if (!_marketData) {
    try {
      _marketData = loadJson("market.json");
    } catch {
      _marketData = {};
    }
  }
  return _marketData!;
}

export function getAllQuestions(): Question[] {
  const data = getQuestionsData();
  return data.modules.flatMap((m) => m.questions);
}

export function getQuestionById(id: string): Question | undefined {
  return getAllQuestions().find((q) => q.id === id);
}
