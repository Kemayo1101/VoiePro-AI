import { Router } from "express";
import { getCareersData, getSalairesData, getMarketData } from "../lib/data";

const router = Router();

router.get("/careers", (req, res) => {
  const { sector, limit } = req.query as { sector?: string; limit?: string };
  const { careers } = getCareersData();

  let filtered = careers;
  if (sector) filtered = filtered.filter((c) => c.secteur.toLowerCase().includes(sector.toLowerCase()));

  const maxItems = limit ? parseInt(limit, 10) : 20;
  const result = filtered.slice(0, maxItems).map((c) => ({
    id: c.id,
    metier: c.metier,
    secteur: c.secteur,
    description: c.description,
    tendance: c.tendance,
    tauxEmploi: c.taux_emploi,
    niveauEtudes: c.niveau_etudes,
    popularite: c.popularite,
  }));

  res.json(result);
});

router.post("/careers/compare", (req, res) => {
  const { careerIds, country } = req.body as { careerIds: string[]; country?: string };
  if (!careerIds?.length) { res.status(400).json({ error: "careerIds required" }); return; }

  const { careers } = getCareersData();
  const salaires = getSalairesData() as Record<string, unknown>;

  const matched = careerIds.map((id) => {
    const c = careers.find((x) => x.id === id);
    if (!c) return null;

    const salairesByCountry: Record<string, unknown> = {};
    if (country && (salaires as Record<string, Record<string, unknown>>)[country]) {
      const countryData = (salaires as Record<string, Record<string, unknown>>)[country]!;
      const metierData = (countryData as { metiers?: Record<string, unknown> }).metiers?.[c.metier];
      if (metierData) salairesByCountry[country] = metierData;
    }

    return {
      id: c.id,
      metier: c.metier,
      secteur: c.secteur,
      description: c.description,
      competencesRequises: c.competences_requises,
      softSkills: c.soft_skills,
      niveauEtudes: c.niveau_etudes,
      formationsRecommandees: c.formations_recommandees,
      tendance: c.tendance,
      tendanceGlobale: c.tendance_globale_detail,
      tendanceMarche: c.tendance_afrique_ouest ?? {},
      salairesByCountry,
      simulateurVie: c.simulateur_vie ?? {},
      planAction: c.plan_action_12_mois ? Object.values(c.plan_action_12_mois) : [],
      statsEmploi: c.statistiques_emploi,
      scoreMarche: (c.tendance_globale_detail as { score_tendance?: number })?.score_tendance ?? null,
    };
  }).filter(Boolean);

  res.json({ careers: matched });
});

// Match a career name to market.json entry by fuzzy keyword overlap
function findMarketEntry(metierName: string): Record<string, unknown> | null {
  const market = getMarketData() as { metiers?: Array<Record<string, unknown>> };
  if (!market.metiers) return null;
  const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, "");
  const tokens = normalize(metierName).split(/\s+/).filter((t) => t.length > 3);
  let best: Record<string, unknown> | null = null;
  let bestScore = 0;
  for (const m of market.metiers) {
    const nom = normalize(String(m.nom ?? ""));
    const matches = tokens.filter((t) => nom.includes(t)).length;
    if (matches > bestScore) { bestScore = matches; best = m; }
  }
  return bestScore >= 2 ? best : null;
}

router.get("/careers/:careerId", (req, res) => {
  const { careerId } = req.params;
  const { careers } = getCareersData();
  const salaires = getSalairesData() as Record<string, unknown>;

  const career = careers.find((c) => c.id === careerId);
  if (!career) { res.status(404).json({ error: "Career not found" }); return; }

  const salairesByCountry: Record<string, unknown> = {};
  for (const [pays, payData] of Object.entries(salaires)) {
    if (pays === "metadata") continue;
    const metiers = ((payData as Record<string, unknown>).metiers ?? {}) as Record<string, unknown>;
    if (metiers[career.metier]) salairesByCountry[pays] = metiers[career.metier];
  }

  // Enrich with market.json data when available
  const marketEntry = findMarketEntry(career.metier);
  const tendanceGlobal = career.tendance_globale_detail as Record<string, unknown>;
  const tendanceAfrique = (career.tendance_afrique_ouest ?? {}) as Record<string, unknown>;

  res.json({
    id: career.id,
    metier: career.metier,
    secteur: career.secteur,
    description: career.description,
    competencesRequises: career.competences_requises,
    softSkills: career.soft_skills,
    niveauEtudes: career.niveau_etudes,
    formationsRecommandees: career.formations_recommandees,
    tendance: career.tendance,
    tendanceGlobale: tendanceGlobal,
    tendanceMarche: tendanceAfrique,
    salairesByCountry,
    salairesFCFA: career.salaires_fcfa_detail ?? null,
    simulateurVie: career.simulateur_vie ?? {},
    planAction: Array.isArray(career.plan_action_12_mois)
      ? career.plan_action_12_mois
      : career.plan_action_12_mois ? Object.values(career.plan_action_12_mois) : [],
    statsEmploi: career.statistiques_emploi,
    evolutionCarriere: career.evolution_carriere ?? null,
    debouches: career.debouches ?? [],
    alertesMarche: career.alertes_marche ?? [],
    certifications: career.certifications_cles ?? [],
    typeTravail: career.type_travail ?? null,
    recruteurs: (tendanceAfrique.principaux_recruteurs_locaux as string[]) ?? [],
    scoreMarche: (tendanceGlobal.score_tendance as number) ?? null,
    // From market.json (richer skills data)
    competencesMarche: marketEntry
      ? (marketEntry.competences_les_plus_demandees as Array<{ competence: string; score_demande: number }>) ?? []
      : [],
    alertesMarcheRiche: marketEntry
      ? (marketEntry.alertes_marche as string[]) ?? []
      : [],
    certificationsMarche: marketEntry
      ? (marketEntry.certifications_reconnues as Array<{ nom: string; valeur_marche: string; duree_prep: string }>) ?? []
      : [],
  });
});

export default router;
