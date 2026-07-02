import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { PaymentModal } from "@/components/PaymentModal";
import { api } from "@/lib/api";

interface Plan {
  id: string;
  name: string;
  description: string;
  priceUsd: number;
  priceDisplay: string;
  features: string[];
  highlightedFeatures: string[];
  isPopular: boolean;
  currency: string;
}

const COUNTRIES = ["France", "Côte d'Ivoire", "Sénégal", "Cameroun", "Maroc", "Algérie", "Tunisie", "Nigeria", "Ghana", "Canada", "Belgique", "Suisse", "États-Unis", "Afrique du Sud"];

export default function PricingPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedCountry, setSelectedCountry] = useState("France");
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState<{ planId: string } | null>(null);

  const loadPlans = async (country: string) => {
    setLoading(true);
    try {
      const data = await api.get<Plan[]>(`/plans?country=${encodeURIComponent(country)}`);
      setPlans(data);
    } catch { }
    setLoading(false);
  };

  useEffect(() => {
    loadPlans(selectedCountry);
    if (user) {
      api.get<{ planId: string }>(`/payments/subscription/${user.uid}`).then(setSubscription).catch(() => { });
    }
  }, [user]);

  const handleCountryChange = (country: string) => {
    setSelectedCountry(country);
    loadPlans(country);
  };

  const handlePlanSelect = (plan: Plan) => {
    if (plan.priceUsd === 0) { navigate("/quiz"); return; }
    if (!user) { navigate("/login"); return; }
    setSelectedPlan(plan);
  };

  const planIcons = { free: "🆓", metiers: "💼", formations: "🎓", premium: "⭐" };

  /* Override plan features with the exact spec */
  const getFeatures = (plan: Plan): { text: string; highlighted: boolean }[] => {
    const specs: Record<string, { text: string; highlighted: boolean }[]> = {
      free: [
        { text: "Top 3 métiers compatibles", highlighted: false },
        { text: "Score de compatibilité", highlighted: false },
        { text: "Profil de personnalité", highlighted: false },
      ],
      metiers: [
        { text: "Top 10 métiers compatibles", highlighted: true },
        { text: "Compatibilités détaillées", highlighted: false },
        { text: "Téléchargement rapport PDF Métiers", highlighted: true },
      ],
      formations: [
        { text: "Toutes les formations recommandées", highlighted: true },
        { text: "Toutes les activités complémentaires", highlighted: false },
        { text: "Tendances du marché", highlighted: false },
        { text: "Téléchargement rapport PDF Formations & Activités", highlighted: true },
      ],
      premium: [
        { text: "Rapport complet — tout inclus", highlighted: true },
        { text: "Tous les métiers compatibles", highlighted: false },
        { text: "Toutes les formations & activités", highlighted: false },
        { text: "Simulateur de vie professionnelle", highlighted: true },
        { text: "Tendances du marché", highlighted: false },
        { text: "Salaires adaptés à votre pays", highlighted: true },
        { text: "Téléchargement PDF Premium", highlighted: false },
      ],
    };
    return specs[plan.id] ?? plan.features.map((f) => ({ text: f, highlighted: plan.highlightedFeatures.includes(f) }));
  };

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "3rem 1rem" }}>
      <div style={{ textAlign: "center", marginBottom: "3rem" }}>
        <h1 style={{ fontSize: "2.5rem", fontWeight: 900, marginBottom: "0.75rem" }}>
          Tarifs <span className="gradient-text">transparents</span>
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "1.1rem", marginBottom: "2rem" }}>
          Commencez gratuitement. Débloquez plus quand vous en avez besoin.
        </p>

        <div style={{ display: "inline-flex", alignItems: "center", gap: "0.75rem", background: "var(--card-bg)", border: "1px solid var(--border)", borderRadius: "0.75rem", padding: "0.5rem 1rem" }}>
          <span style={{ fontSize: "0.875rem", color: "var(--text-secondary)", fontWeight: 600 }}>🌍 Votre pays :</span>
          <select
            value={selectedCountry}
            onChange={(e) => handleCountryChange(e.target.value)}
            style={{ background: "transparent", border: "none", color: "var(--text-primary)", fontWeight: 700, fontSize: "0.9rem", cursor: "pointer", width: "auto" }}
          >
            {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>⏳ Chargement des tarifs...</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1.5rem", marginBottom: "3rem" }}>
          {plans.map((plan) => {
            const isCurrentPlan = subscription?.planId === plan.id;
            const icon = planIcons[plan.id as keyof typeof planIcons] ?? "📦";
            const features = getFeatures(plan);

            return (
              <div
                key={plan.id}
                style={{
                  background: "var(--card-bg)",
                  border: plan.isPopular ? "2px solid var(--blue)" : "1px solid var(--border)",
                  borderRadius: "1.25rem",
                  padding: "1.75rem",
                  display: "flex",
                  flexDirection: "column",
                  position: "relative",
                  transition: "all 0.3s",
                  boxShadow: plan.isPopular ? "0 8px 30px rgba(29,78,216,0.15)" : "none",
                }}
              >
                {plan.isPopular && (
                  <div style={{ position: "absolute", top: -12, left: "50%", transform: "translateX(-50%)", background: "var(--blue)", color: "white", padding: "0.25rem 1rem", borderRadius: "9999px", fontSize: "0.75rem", fontWeight: 700, whiteSpace: "nowrap" }}>
                    ⭐ Le plus populaire
                  </div>
                )}

                <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>{icon}</div>
                <h3 style={{ margin: "0 0 0.25rem", fontSize: "1.1rem", fontWeight: 800 }}>{plan.name}</h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "1.25rem", lineHeight: 1.5 }}>{plan.description}</p>

                <div style={{ marginBottom: "1.5rem" }}>
                  <span style={{ fontSize: "2.25rem", fontWeight: 900, color: plan.priceUsd === 0 ? "#22c55e" : "var(--blue)" }}>
                    {plan.priceDisplay}
                  </span>
                  {plan.priceUsd > 0 && <span style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}> paiement unique</span>}
                </div>

                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1.5rem" }}>
                  {features.map((f) => (
                    <div key={f.text} style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem", fontSize: "0.875rem" }}>
                      <span style={{ color: "#22c55e", flexShrink: 0, marginTop: "0.1rem" }}>✓</span>
                      <span style={{ color: f.highlighted ? "var(--text-primary)" : "var(--text-secondary)", fontWeight: f.highlighted ? 600 : 400 }}>
                        {f.text}
                      </span>
                    </div>
                  ))}
                </div>

                {isCurrentPlan ? (
                  <div style={{ textAlign: "center", padding: "0.75rem", background: "rgba(34,197,94,0.1)", borderRadius: "0.75rem", color: "#22c55e", fontWeight: 700, fontSize: "0.875rem" }}>
                    ✅ Plan actuel
                  </div>
                ) : (
                  <button
                    style={{
                      justifyContent: "center",
                      width: "100%",
                      background: plan.isPopular ? "var(--blue)" : "transparent",
                      color: plan.isPopular ? "white" : "var(--blue)",
                      padding: "0.75rem 1.5rem",
                      borderRadius: "0.75rem",
                      fontWeight: 600,
                      border: `2px solid var(--blue)`,
                      cursor: "pointer",
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onClick={() => handlePlanSelect(plan)}
                    onMouseEnter={(e) => { if (!plan.isPopular) { (e.currentTarget as HTMLButtonElement).style.background = "var(--blue)"; (e.currentTarget as HTMLButtonElement).style.color = "white"; } }}
                    onMouseLeave={(e) => { if (!plan.isPopular) { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; (e.currentTarget as HTMLButtonElement).style.color = "var(--blue)"; } }}
                  >
                    {plan.priceUsd === 0 ? "Commencer gratuitement" : "Choisir ce pack"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ background: "var(--bg-secondary)", borderRadius: "1.25rem", padding: "2.5rem", marginBottom: "2rem", border: "1px solid var(--border)" }}>
        <h2 style={{ textAlign: "center", margin: "0 0 2rem", fontWeight: 800 }}>Questions fréquentes</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.5rem" }}>
          {[
            { q: "Le paiement est-il sécurisé ?", r: "Oui. Tous les paiements sont traités via PayPal, l'un des leaders mondiaux du paiement sécurisé. Vous pouvez payer par carte bancaire ou compte PayPal. Vos données bancaires ne nous parviennent jamais." },
            { q: "Est-ce un abonnement ?", r: "Non ! Tous nos packs sont des paiements uniques. Vous achetez une fois et accédez aux données pour toujours." },
            { q: "Puis-je refaire le test ?", r: "Oui, vous pouvez refaire le test autant de fois que vous voulez. Chaque test génère une nouvelle analyse indépendante." },
            { q: "Les prix varient selon les pays ?", r: "Oui, nous adaptons les prix à votre devise locale pour rendre l'orientation accessible partout en Afrique et dans le monde." },
          ].map((faq) => (
            <div key={faq.q}>
              <h4 style={{ margin: "0 0 0.5rem", fontWeight: 700, fontSize: "0.95rem" }}>{faq.q}</h4>
              <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.875rem", lineHeight: 1.6 }}>{faq.r}</p>
            </div>
          ))}
        </div>
      </div>

      {selectedPlan && user && (
        <PaymentModal
          plan={selectedPlan}
          uid={user.uid}
          sessionId={undefined}
          country={selectedCountry}
          onClose={() => setSelectedPlan(null)}
          onSuccess={() => { setSelectedPlan(null); if (user) api.get<{ planId: string }>(`/payments/subscription/${user.uid}`).then(setSubscription).catch(() => {}); }}
        />
      )}
    </div>
  );
}
