import { Router } from "express";
import { CURRENCY_RATES, getCurrencyForCountry } from "./currency";

const router = Router();

export const PLANS = [
  {
    id: "free",
    name: "Gratuit",
    description: "Découvrez vos 3 premiers métiers compatibles",
    priceUsd: 0,
    features: [
      "Top 3 métiers compatibles",
      "Score de compatibilité",
      "Profil de personnalité",
    ],
    highlightedFeatures: [],
    isPopular: false,
    unlocks: {
      top_careers: 3,
      pdf: false,
      formations: false,
      activites: false,
      market_trends: false,
      simulateur: false,
      salaires: false,
      email: false,
    },
  },
  {
    id: "metiers",
    name: "Pack Métiers",
    description: "Accédez à vos 10 métiers compatibles avec rapport PDF",
    priceUsd: 1.0,
    features: [
      "Top 10 métiers compatibles",
      "Compatibilités détaillées",
      "Téléchargement rapport PDF Métiers",
    ],
    highlightedFeatures: ["Top 10 métiers compatibles", "Téléchargement rapport PDF Métiers"],
    isPopular: false,
    unlocks: {
      top_careers: 10,
      pdf: true,
      pdf_type: "metiers",
      formations: false,
      activites: false,
      market_trends: false,
      simulateur: false,
      salaires: false,
      email: false,
    },
  },
  {
    id: "formations",
    name: "Pack Formations",
    description: "Formations, activités et tendances marché pour votre profil",
    priceUsd: 3.99,
    features: [
      "Toutes les formations recommandées",
      "Toutes les activités complémentaires",
      "Tendances du marché",
      "Téléchargement rapport PDF Formations & Activités",
    ],
    highlightedFeatures: ["Toutes les formations recommandées", "Tendances du marché"],
    isPopular: true,
    unlocks: {
      top_careers: 10,
      pdf: true,
      pdf_type: "formations",
      formations: true,
      activites: true,
      market_trends: true,
      simulateur: false,
      salaires: false,
      email: false,
    },
  },
  {
    id: "premium",
    name: "Pack Premium",
    description: "L'orientation complète — tout inclus",
    priceUsd: 7.99,
    features: [
      "Rapport complet — tout inclus",
      "Tous les métiers compatibles",
      "Toutes les formations & activités",
      "Simulateur de vie professionnelle",
      "Tendances du marché",
      "Salaires adaptés à votre pays",
      "Téléchargement PDF Premium",
    ],
    highlightedFeatures: [
      "Rapport complet — tout inclus",
      "Simulateur de vie professionnelle",
      "Salaires adaptés à votre pays",
    ],
    isPopular: false,
    unlocks: {
      top_careers: 10,
      pdf: true,
      pdf_type: "premium",
      formations: true,
      activites: true,
      market_trends: true,
      simulateur: true,
      salaires: true,
      email: true,
    },
  },
];

router.get("/plans", (req, res) => {
  const { currency, country } = req.query as { currency?: string; country?: string };

  let currencyCode = currency?.toUpperCase() ?? "EUR";
  let symbol = "€";
  let rate = 1;

  if (country && !currency) {
    const info = getCurrencyForCountry(country);
    if (info) {
      currencyCode = info.currency;
      symbol = info.symbol;
      rate = info.rate;
    }
  } else if (currencyCode && CURRENCY_RATES[currencyCode]) {
    const info = CURRENCY_RATES[currencyCode]!;
    symbol = info.symbol;
    rate = info.rate;
  }

  const plans = PLANS.map((plan) => {
    const priceLocal = plan.priceUsd * rate;
    const priceDisplay = plan.priceUsd === 0 ? "Gratuit" : `${symbol}${priceLocal.toFixed(2)}`;
    return { ...plan, currency: currencyCode, priceLocal: Math.round(priceLocal * 100) / 100, priceDisplay };
  });

  res.json(plans);
});

export default router;
