import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { CareerCard } from "@/components/CareerCard";
import { ConfidenceScore } from "@/components/ConfidenceScore";
import { PaymentModal } from "@/components/PaymentModal";
import { api } from "@/lib/api";

interface CareerMatch {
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

interface Results {
  sessionId: string;
  uid: string | null;
  topCareers: CareerMatch[];
  confidenceScore: number;
  confidenceLabel: string;
  profileSummary: string;
  personalityTraits: string[];
  recommendedFormations: string[];
  recommendedActivities: string[];
  unlockedPlan: string | null;
  createdAt: string;
}

interface Plan {
  id: string;
  name: string;
  description: string;
  priceUsd: number;
  priceDisplay: string;
  features: string[];
  highlightedFeatures: string[];
  isPopular: boolean;
}

interface Subscription {
  uid: string;
  planId: string;
  status: string;
}

export default function ResultsPage() {
  const params = useParams<{ sessionId: string }>();
  const sessionId = params.sessionId;
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [results, setResults] = useState<Results | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [pdfUrl, setPdfUrl] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [activeTab, setActiveTab] = useState<"careers" | "profile" | "formations" | "report">("careers");

  const effectivePlan = results?.unlockedPlan ?? subscription?.planId ?? "free";

  useEffect(() => {
    const load = async () => {
      try {
        const [r, p] = await Promise.all([
          api.get<Results>(`/results/${sessionId}`),
          api.get<Plan[]>("/plans"),
        ]);
        setResults(r);
        setPlans(p);

        if (user) {
          const sub = await api.get<Subscription>(`/payments/subscription/${user.uid}`);
          setSubscription(sub);
        }
      } catch (e: unknown) {
        setError((e as Error).message ?? "Erreur de chargement");
      } finally {
        setLoading(false);
      }
    };
    if (sessionId) load();
  }, [sessionId, user]);

  const handlePaymentSuccess = async (planId: string) => {
    setSelectedPlan(null);
    const r = await api.get<Results>(`/results/${sessionId}`);
    setResults(r);
    if (user) {
      const sub = await api.get<Subscription>(`/payments/subscription/${user.uid}`);
      setSubscription(sub);
    }
  };

  const generatePdf = async () => {
    if (!results || !user) return;
    setGenerating(true);
    try {
      const { url } = await api.post<{ url: string }>("/pdf/generate", {
        sessionId,
        uid: user.uid,
        planId: effectivePlan,
        userName: user.displayName ?? user.email?.split("@")[0],
        country: null,
      });
      setPdfUrl(url);
      window.open(url, "_blank");
    } catch {
    } finally {
      setGenerating(false);
    }
  };

  const sendEmail = async () => {
    if (!results || !user) return;
    setSending(true);
    try {
      await api.post("/email/send-report", {
        to: user.email,
        userName: user.displayName ?? user.email?.split("@")[0],
        sessionId,
        planId: effectivePlan,
        pdfUrl: pdfUrl || null,
      });
      setEmailSent(true);
    } catch {
    } finally {
      setSending(false);
    }
  };

  const visibleCareers = effectivePlan === "free" ? results?.topCareers.slice(0, 3) : results?.topCareers;

  if (loading) {
    return (
      <div style={{ minHeight: "80vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1rem" }}>
        <div style={{ fontSize: "3rem" }}>🔬</div>
        <h2>Analyse de votre profil en cours...</h2>
        <p style={{ color: "var(--text-secondary)" }}>Calcul des compatibilités sur 120 métiers</p>
      </div>
    );
  }

  if (error || !results) {
    return (
      <div style={{ minHeight: "80vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>❌</div>
        <p style={{ color: "#ef4444" }}>{error || "Résultats introuvables"}</p>
        <button className="btn-primary" style={{ marginTop: "1rem" }} onClick={() => navigate("/quiz")}>Refaire le test</button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "2rem 1rem" }}>
      <div className="animate-slide-up" style={{ textAlign: "center", marginBottom: "2.5rem" }}>
        <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.5rem" }}>
          🎯 Vos résultats d'orientation
        </h1>
        <p style={{ color: "var(--text-secondary)" }}>Analyse basée sur vos réponses — {new Date(results.createdAt).toLocaleDateString("fr-FR")}</p>
      </div>

      <div style={{ display: "flex", gap: "1.5rem", justifyContent: "center", alignItems: "center", flexWrap: "wrap", marginBottom: "2.5rem" }}>
        <ConfidenceScore score={results.confidenceScore} label={results.confidenceLabel} />
        <div style={{ flex: 1, minWidth: 250 }}>
          <div className="card">
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem", color: "var(--text-secondary)" }}>Résumé de profil</h3>
            <p style={{ margin: 0, lineHeight: 1.7, fontSize: "0.925rem" }}>{results.profileSummary}</p>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem", overflowX: "auto", paddingBottom: "0.25rem" }}>
        {(["careers", "profile", "formations", "report"] as const).map((tab) => {
          const labels: Record<typeof tab, string> = { careers: "🎯 Métiers", profile: "👤 Profil", formations: "📚 Formations", report: "📄 Rapport" };
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{ padding: "0.5rem 1.25rem", borderRadius: "2rem", border: "1px solid var(--border)", background: activeTab === tab ? "var(--purple)" : "var(--card-bg)", color: activeTab === tab ? "white" : "var(--text-secondary)", cursor: "pointer", whiteSpace: "nowrap", fontWeight: 600, fontSize: "0.875rem", transition: "all 0.2s" }}
            >
              {labels[tab]}
            </button>
          );
        })}
      </div>

      {activeTab === "careers" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 700 }}>
              Métiers compatibles {effectivePlan !== "free" ? `(Top ${results.topCareers.length})` : "(Top 3 — Gratuit)"}
            </h2>
            {effectivePlan === "free" && (
              <span className="badge badge-orange">🔒 {results.topCareers.length - 3} métiers verrouillés</span>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "1rem", marginBottom: "1.5rem" }}>
            {visibleCareers?.map((c, i) => (
              <CareerCard key={c.id} career={c} rank={i + 1} locked={false} />
            ))}
            {effectivePlan === "free" && results.topCareers.slice(3, 5).map((c, i) => (
              <CareerCard key={c.id} career={c} rank={i + 4} locked={true} />
            ))}
          </div>

          {effectivePlan === "free" && (
            <div style={{ textAlign: "center", padding: "2rem", background: "rgba(168,85,247,0.06)", borderRadius: "1rem", border: "1px dashed var(--purple)" }}>
              <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>🔓</div>
              <h3 style={{ margin: "0 0 0.5rem" }}>Débloquez tous vos métiers</h3>
              <p style={{ color: "var(--text-secondary)", marginBottom: "1.25rem", fontSize: "0.9rem" }}>
                Accédez aux 10 métiers compatibles avec analyses détaillées, données salariales et plan d'action
              </p>
              <button className="btn-primary" onClick={() => {
                const plan = plans.find((p) => p.id === "metiers");
                if (plan) setSelectedPlan(plan);
              }}>
                🚀 Pack Métiers — {plans.find((p) => p.id === "metiers")?.priceDisplay ?? "€1.00"}
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === "profile" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🧠 Traits de personnalité</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {results.personalityTraits.map((t) => (
                <span key={t} className="badge badge-purple" style={{ fontSize: "0.875rem", padding: "0.4rem 1rem" }}>✨ {t}</span>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>📊 Score de fiabilité</h3>
            <div style={{ display: "flex", alignItems: "center", gap: "1.5rem" }}>
              <ConfidenceScore score={results.confidenceScore} label={results.confidenceLabel} size={100} />
              <div>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.6, margin: 0 }}>
                  Le score de fiabilité mesure la qualité de votre analyse basée sur la complétude et la cohérence de vos réponses.
                </p>
                {results.confidenceScore < 60 && (
                  <button className="btn-secondary" style={{ marginTop: "0.75rem", fontSize: "0.875rem", padding: "0.5rem 1rem" }} onClick={() => navigate("/quiz")}>
                    Améliorer mon score →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "formations" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {effectivePlan === "free" || effectivePlan === "metiers" ? (
            <div style={{ textAlign: "center", padding: "3rem 2rem", background: "rgba(168,85,247,0.06)", borderRadius: "1rem", border: "1px dashed var(--purple)" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>📚</div>
              <h3 style={{ margin: "0 0 0.5rem" }}>Formations & Activités</h3>
              <p style={{ color: "var(--text-secondary)", marginBottom: "1.25rem" }}>Débloquez les formations recommandées et activités complémentaires</p>
              <button className="btn-primary" onClick={() => { const p = plans.find((pl) => pl.id === "formations"); if (p) setSelectedPlan(p); }}>
                Pack Formations — {plans.find((p) => p.id === "formations")?.priceDisplay ?? "€3.99"}
              </button>
            </div>
          ) : (
            <>
              <div className="card">
                <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🎓 Formations recommandées</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {results.recommendedFormations.map((f) => (
                    <div key={f} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.75rem", background: "var(--bg-primary)", borderRadius: "0.5rem" }}>
                      <span>📖</span>
                      <span style={{ fontSize: "0.9rem" }}>{f}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card">
                <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>⚡ Activités complémentaires</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {results.recommendedActivities.map((a) => (
                    <div key={a} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.75rem", background: "var(--bg-primary)", borderRadius: "0.5rem" }}>
                      <span>🚀</span>
                      <span style={{ fontSize: "0.9rem" }}>{a}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === "report" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>📄 Rapport PDF</h3>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginBottom: "1.25rem" }}>
              Téléchargez votre rapport complet d'orientation au format PDF pour le consulter ou le partager.
            </p>
            {(effectivePlan === "formations" || effectivePlan === "premium") && user ? (
              <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                <button className="btn-primary" onClick={generatePdf} disabled={generating}>
                  {generating ? "⏳ Génération..." : "📥 Télécharger PDF"}
                </button>
                {pdfUrl && <a className="btn-secondary" href={pdfUrl} target="_blank" rel="noopener noreferrer">Voir le PDF</a>}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                <div style={{ fontSize: "0.875rem", color: "var(--text-secondary)", padding: "0.75rem", background: "var(--bg-primary)", borderRadius: "0.5rem" }}>
                  🔒 Disponible avec Pack Formations ou Premium
                </div>
                <button className="btn-primary" onClick={() => { const p = plans.find((pl) => pl.id === "formations"); if (p) setSelectedPlan(p); }}>
                  Débloquer — {plans.find((p) => p.id === "formations")?.priceDisplay}
                </button>
              </div>
            )}
          </div>

          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>📧 Recevoir par email</h3>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginBottom: "1.25rem" }}>
              Recevez votre rapport directement dans votre boîte mail.
            </p>
            {effectivePlan === "premium" && user?.email ? (
              <div>
                <p style={{ fontSize: "0.875rem", marginBottom: "0.75rem" }}>Envoi à : <strong>{user.email}</strong></p>
                {emailSent ? (
                  <div style={{ color: "#22c55e", fontWeight: 600 }}>✅ Email envoyé avec succès !</div>
                ) : (
                  <button className="btn-primary" onClick={sendEmail} disabled={sending}>
                    {sending ? "⏳ Envoi..." : "📧 Envoyer par email"}
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                <div style={{ fontSize: "0.875rem", color: "var(--text-secondary)", padding: "0.75rem", background: "var(--bg-primary)", borderRadius: "0.5rem" }}>
                  🔒 Disponible avec Pack Premium
                </div>
                <button className="btn-primary" onClick={() => { const p = plans.find((pl) => pl.id === "premium"); if (p) setSelectedPlan(p); }}>
                  Pack Premium — {plans.find((p) => p.id === "premium")?.priceDisplay}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ marginTop: "2.5rem", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        <button className="btn-secondary" onClick={() => navigate("/quiz")}>🔄 Refaire le test</button>
        {user && <button className="btn-secondary" onClick={() => navigate("/dashboard")}>📊 Mon dashboard</button>}
        <button className="btn-secondary" onClick={() => navigate("/pricing")}>💎 Voir les packs</button>
      </div>

      {selectedPlan && user && (
        <PaymentModal
          plan={selectedPlan}
          uid={user.uid}
          sessionId={sessionId}
          onClose={() => setSelectedPlan(null)}
          onSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
}
