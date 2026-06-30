import { Router } from "express";
import { CURRENCY_RATES, getCurrencyForCountry } from "./currency";

const router = Router();

export const PLANS = [
  {
    id: "free",
    name: "Gratuit",
    description: "Découvrez vos 3 premiers métiers compatibles",
    priceUsd: 0,
    features: ["Top 3 métiers", "Score de compatibilité", "Profil de personnalité"],
    highlightedFeatures: [],
    isPopular: false,
  },
  {
    id: "metiers",
    name: "Pack Métiers",
    description: "Accédez à tous vos métiers compatibles avec analyses détaillées",
    priceUsd: 1.0,
    features: [
      "Top 10 métiers détaillés",
      "Analyse de marché",
      "Salaires par pays",
      "Tendances emploi",
      "Plan d'action 12 mois",
    ],
    highlightedFeatures: ["Top 10 métiers détaillés", "Plan d'action 12 mois"],
    isPopular: false,
  },
  {
    id: "formations",
    name: "Pack Formations",
    description: "Formations et parcours personnalisés pour votre profil",
    priceUsd: 3.99,
    features: [
      "Tout du Pack Métiers",
      "Formations recommandées",
      "Activités complémentaires",
      "Simulateur de vie",
      "Rapport PDF complet",
    ],
    highlightedFeatures: ["Rapport PDF complet", "Simulateur de vie"],
    isPopular: true,
  },
  {
    id: "premium",
    name: "Pack Premium",
    description: "L'orientation complète avec email et toutes les données",
    priceUsd: 7.99,
    features: [
      "Tout du Pack Formations",
      "Envoi rapport par email",
      "Comparaison de carrières",
      "Accès illimité historique",
      "Mises à jour données marché",
    ],
    highlightedFeatures: ["Envoi rapport par email", "Comparaison de carrières"],
    isPopular: false,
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
    const info = CURRENCY_RATES[currencyCode];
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
