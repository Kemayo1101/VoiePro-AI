import { Router } from "express";

const router = Router();

export const CURRENCY_RATES: Record<string, { symbol: string; rate: number; locale: string; currency: string }> = {
  EUR: { symbol: "€", rate: 1, locale: "fr-FR", currency: "EUR" },
  USD: { symbol: "$", rate: 1.08, locale: "en-US", currency: "USD" },
  GBP: { symbol: "£", rate: 0.86, locale: "en-GB", currency: "GBP" },
  XOF: { symbol: "FCFA", rate: 655.96, locale: "fr-CI", currency: "XOF" },
  MAD: { symbol: "MAD", rate: 10.8, locale: "fr-MA", currency: "MAD" },
  DZD: { symbol: "DZD", rate: 146.0, locale: "fr-DZ", currency: "DZD" },
  TND: { symbol: "TND", rate: 3.35, locale: "fr-TN", currency: "TND" },
  CAD: { symbol: "CA$", rate: 1.47, locale: "fr-CA", currency: "CAD" },
  CHF: { symbol: "CHF", rate: 0.96, locale: "fr-CH", currency: "CHF" },
  NGN: { symbol: "₦", rate: 1700, locale: "en-NG", currency: "NGN" },
  ZAR: { symbol: "R", rate: 20.1, locale: "en-ZA", currency: "ZAR" },
  GHS: { symbol: "GH₵", rate: 13.2, locale: "en-GH", currency: "GHS" },
  BRL: { symbol: "R$", rate: 5.35, locale: "pt-BR", currency: "BRL" },
  AED: { symbol: "AED", rate: 3.97, locale: "ar-AE", currency: "AED" },
  SGD: { symbol: "S$", rate: 1.45, locale: "en-SG", currency: "SGD" },
  MXN: { symbol: "MX$", rate: 18.5, locale: "es-MX", currency: "MXN" },
};

const COUNTRY_CURRENCY: Record<string, string> = {
  "France": "EUR",
  "Belgique": "EUR",
  "Suisse": "CHF",
  "Canada": "CAD",
  "Côte d'Ivoire": "XOF",
  "Sénégal": "XOF",
  "Mali": "XOF",
  "Burkina Faso": "XOF",
  "Togo": "XOF",
  "Bénin": "XOF",
  "Niger": "XOF",
  "Guinée": "XOF",
  "Cameroun": "XOF",
  "Maroc": "MAD",
  "Algérie": "DZD",
  "Tunisie": "TND",
  "Nigeria": "NGN",
  "Ghana": "GHS",
  "Afrique du Sud": "ZAR",
  "États-Unis": "USD",
  "Égypte": "USD",
  "Émirats arabes unis": "AED",
  "Singapour": "SGD",
  "Brésil": "BRL",
  "Mexique": "MXN",
};

export function getCurrencyForCountry(country: string) {
  const code = COUNTRY_CURRENCY[country] ?? "EUR";
  return CURRENCY_RATES[code] ?? CURRENCY_RATES["EUR"]!;
}

router.get("/currency/rates", (req, res) => {
  const { country } = req.query as { country: string };
  if (!country) { res.status(400).json({ error: "country required" }); return; }

  const code = COUNTRY_CURRENCY[country] ?? "EUR";
  const info = CURRENCY_RATES[code] ?? CURRENCY_RATES["EUR"]!;

  res.json({
    country,
    currency: code,
    symbol: info.symbol,
    rate: info.rate,
    locale: info.locale,
  });
});

export default router;
