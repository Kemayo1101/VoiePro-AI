import { Router } from "express";
import { getCareersData, getSalairesData } from "../lib/data";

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
    tendanceGlobale: career.tendance_globale_detail,
    tendanceMarche: career.tendance_afrique_ouest ?? {},
    salairesByCountry,
    simulateurVie: career.simulateur_vie ?? {},
    planAction: career.plan_action_12_mois ? Object.values(career.plan_action_12_mois) : [],
    statsEmploi: career.statistiques_emploi,
    scoreMarche: (career.tendance_globale_detail as { score_tendance?: number })?.score_tendance ?? null,
  });
});

export default router;
