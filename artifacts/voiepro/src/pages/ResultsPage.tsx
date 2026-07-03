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

const PLAN_RANK: Record<string, number> = { free: 0, metiers: 1, formations: 2, premium: 3 };

function planAtLeast(effectivePlan: string, required: string): boolean {
  return (PLAN_RANK[effectivePlan] ?? 0) >= (PLAN_RANK[required] ?? 0);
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

  const handlePaymentSuccess = async (_planId: string) => {
    setSelectedPlan(null);
    const r = await api.get<Results>(`/results/${sessionId}`);
    setResults(r);
    if (user) {
      const sub = await api.get<Subscription>(`/payments/subscription/${user.uid}`);
      setSubscription(sub);
    }
  };

  const openPlan = (planId: string) => {
    const plan = plans.find((p) => p.id === planId);
    if (plan) setSelectedPlan(plan);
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

  const isFree = effectivePlan === "free";
  const canSeeCareers10 = planAtLeast(effectivePlan, "metiers");
  const canSeeFormations = planAtLeast(effectivePlan, "formations");
  const canDownloadPdf = planAtLeast(effectivePlan, "metiers");
  const canEmail = planAtLeast(effectivePlan, "premium");

  const unlockedCareers = isFree
    ? (results?.topCareers.slice(0, 3) ?? [])
    : (results?.topCareers ?? []);

  const lockedCareers = isFree
    ? (results?.topCareers.slice(3) ?? [])
    : [];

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

      {/* ── Hero: confidence + summary ── */}
      <div style={{ display: "flex", gap: "1.5rem", justifyContent: "center", alignItems: "center", flexWrap: "wrap", marginBottom: "2.5rem" }}>
        <ConfidenceScore score={results.confidenceScore} label={results.confidenceLabel} />
        <div style={{ flex: 1, minWidth: 250 }}>
          <div className="card">
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem", color: "var(--text-secondary)" }}>Résumé de profil</h3>
            <p style={{ margin: 0, lineHeight: 1.7, fontSize: "0.925rem" }}>{results.profileSummary}</p>
          </div>
        </div>
      </div>

      {/* ── Plan badge ── */}
      {!isFree && (
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "1.5rem" }}>
          <span className="badge badge-green" style={{ fontSize: "0.875rem", padding: "0.4rem 1.25rem" }}>
            ✅ {plans.find(p => p.id === effectivePlan)?.name ?? effectivePlan} activé
          </span>
        </div>
      )}

      {/* ── Tabs ── */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem", overflowX: "auto", paddingBottom: "0.25rem" }}>
        {(["careers", "profile", "formations", "report"] as const).map((tab) => {
          const labels: Record<typeof tab, string> = {
            careers: "🎯 Métiers",
            profile: "👤 Profil",
            formations: `📚 Formations${!canSeeFormations ? " 🔒" : ""}`,
            report: `📄 Rapport${!canDownloadPdf ? " 🔒" : ""}`,
          };
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{ padding: "0.5rem 1.25rem", borderRadius: "2rem", border: "1px solid var(--border)", background: activeTab === tab ? "var(--blue)" : "var(--card-bg)", color: activeTab === tab ? "white" : "var(--text-secondary)", cursor: "pointer", whiteSpace: "nowrap", fontWeight: 600, fontSize: "0.875rem", transition: "all 0.2s" }}
            >
              {labels[tab]}
            </button>
          );
        })}
      </div>

      {/* ═══════════════════════════════════════════════════════ */}
      {/* ── TAB: MÉTIERS ── */}
      {/* ═══════════════════════════════════════════════════════ */}
      {activeTab === "careers" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 700 }}>
              Métiers compatibles {canSeeCareers10 ? `(Top ${results.topCareers.length})` : "(Top 3 — Gratuit)"}
            </h2>
            {isFree && (
              <span className="badge badge-orange">🔒 {results.topCareers.length - 3} métiers verrouillés</span>
            )}
          </div>

          {/* Unlocked careers */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem", marginBottom: isFree ? "0" : "1.5rem" }}>
            {unlockedCareers.map((c, i) => (
              <CareerCard key={c.id} career={c} rank={i + 1} locked={false} plan={effectivePlan} sessionId={sessionId} />
            ))}
          </div>

          {/* Locked careers — blurred stack with overlay CTA */}
          {isFree && lockedCareers.length > 0 && (
            <div style={{ position: "relative", marginTop: "1rem" }}>
              {/* Blurred preview (non-interactive) */}
              <div style={{ filter: "blur(5px)", pointerEvents: "none", userSelect: "none", display: "flex", flexDirection: "column", gap: "1rem" }}>
                {lockedCareers.map((c, i) => (
                  <CareerCard key={c.id} career={c} rank={i + 4} locked={false} />
                ))}
              </div>

              {/* Gradient overlay with CTA */}
              <div style={{
                position: "absolute", inset: 0,
                background: "linear-gradient(to bottom, rgba(var(--bg-primary-rgb, 255,255,255), 0) 0%, var(--bg-primary, #fff) 35%)",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end",
                padding: "2rem",
              }}>
                <div style={{ textAlign: "center", maxWidth: 420 }}>
                  <div style={{ fontSize: "2.25rem", marginBottom: "0.5rem" }}>🔓</div>
                  <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.2rem", fontWeight: 800 }}>
                    {lockedCareers.length} métiers verrouillés
                  </h3>
                  <p style={{ color: "var(--text-secondary)", marginBottom: "1.25rem", fontSize: "0.9rem", lineHeight: 1.6 }}>
                    Accédez aux 10 métiers compatibles avec analyses détaillées, données salariales et plan d'action personnalisé.
                  </p>
                  <button className="btn-primary" style={{ fontSize: "1rem", padding: "0.75rem 2rem" }} onClick={() => openPlan("metiers")}>
                    🚀 Pack Métiers — {plans.find((p) => p.id === "metiers")?.priceDisplay ?? "$1.00"}
                  </button>
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.78rem", marginTop: "0.75rem" }}>
                    Paiement unique · Accès immédiat
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Upgrade prompt when metiers unlocked but not premium */}
          {!isFree && !planAtLeast(effectivePlan, "premium") && (
            <div style={{ marginTop: "1.5rem", textAlign: "center", padding: "1.25rem", background: "rgba(29,78,216,0.04)", borderRadius: "0.75rem", border: "1px solid rgba(29,78,216,0.12)" }}>
              <p style={{ margin: "0 0 0.75rem", fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                💎 Débloquez le simulateur de vie, les salaires locaux et le rapport complet
              </p>
              <button className="btn-secondary" style={{ fontSize: "0.85rem" }} onClick={() => openPlan("premium")}>
                Pack Premium — {plans.find((p) => p.id === "premium")?.priceDisplay ?? "$7.99"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* ── TAB: PROFIL ── */}
      {/* ═══════════════════════════════════════════════════════ */}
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

      {/* ═══════════════════════════════════════════════════════ */}
      {/* ── TAB: FORMATIONS ── */}
      {/* ═══════════════════════════════════════════════════════ */}
      {activeTab === "formations" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {!canSeeFormations ? (
            <div style={{ textAlign: "center", padding: "3rem 2rem", background: "rgba(29,78,216,0.04)", borderRadius: "1rem", border: "1px dashed var(--blue)" }}>
              <div style={{ fontSize: "3rem", marginBottom: "0.75rem" }}>📚</div>
              <h3 style={{ margin: "0 0 0.5rem", fontWeight: 800 }}>Formations & Activités verrouillées</h3>
              <p style={{ color: "var(--text-secondary)", marginBottom: "0.5rem", lineHeight: 1.6 }}>
                Formations recommandées, activités complémentaires et tendances du marché sont inclus dans le Pack Formations.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", justifyContent: "center", marginBottom: "1.5rem" }}>
                {["🎓 Formations sur mesure", "⚡ Activités complémentaires", "📈 Tendances du marché", "📄 PDF Formations"].map(f => (
                  <span key={f} className="badge badge-purple" style={{ fontSize: "0.8rem" }}>{f}</span>
                ))}
              </div>
              <button className="btn-primary" style={{ fontSize: "1rem", padding: "0.75rem 2rem" }} onClick={() => openPlan("formations")}>
                Pack Formations — {plans.find((p) => p.id === "formations")?.priceDisplay ?? "$3.99"}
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
              {!planAtLeast(effectivePlan, "premium") && (
                <div style={{ textAlign: "center", padding: "1.25rem", background: "rgba(124,58,237,0.05)", borderRadius: "0.75rem", border: "1px solid rgba(124,58,237,0.15)" }}>
                  <p style={{ margin: "0 0 0.75rem", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                    💎 Simulateur de vie, salaires locaux et rapport complet avec le Pack Premium
                  </p>
                  <button className="btn-secondary" style={{ fontSize: "0.85rem" }} onClick={() => openPlan("premium")}>
                    Pack Premium — {plans.find((p) => p.id === "premium")?.priceDisplay ?? "$7.99"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* ── TAB: RAPPORT ── */}
      {/* ═══════════════════════════════════════════════════════ */}
      {activeTab === "report" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>

          {/* PDF download */}
          <div className="card">
            <h3 style={{ margin: "0 0 0.5rem", fontWeight: 700 }}>📥 Téléchargement PDF</h3>

            {/* Metiers PDF */}
            {!canDownloadPdf ? (
              <div>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginBottom: "1rem" }}>
                  Téléchargez votre rapport complet d'orientation au format PDF.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  <div style={{ fontSize: "0.875rem", color: "var(--text-secondary)", padding: "0.75rem", background: "var(--bg-primary)", borderRadius: "0.5rem" }}>
                    🔒 Disponible à partir du Pack Métiers ($1)
                  </div>
                  <button className="btn-primary" onClick={() => openPlan("metiers")}>
                    Pack Métiers — {plans.find((p) => p.id === "metiers")?.priceDisplay ?? "$1.00"}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginBottom: "1rem" }}>
                  Rapport {effectivePlan === "metiers" ? "Métiers" : effectivePlan === "formations" ? "Formations & Activités" : "Premium complet"} inclus dans votre plan.
                </p>
                {user ? (
                  <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                    <button className="btn-primary" onClick={generatePdf} disabled={generating}>
                      {generating ? "⏳ Génération..." : "📥 Télécharger PDF"}
                    </button>
                    {pdfUrl && <a className="btn-secondary" href={pdfUrl} target="_blank" rel="noopener noreferrer">Voir le PDF</a>}
                  </div>
                ) : (
                  <div style={{ fontSize: "0.875rem", color: "var(--text-secondary)", padding: "0.75rem", background: "var(--bg-primary)", borderRadius: "0.5rem" }}>
                    🔐 Connectez-vous pour télécharger votre PDF
                  </div>
                )}

                {/* Upgrade to formations if on metiers */}
                {effectivePlan === "metiers" && (
                  <div style={{ marginTop: "1rem", padding: "0.875rem", background: "rgba(29,78,216,0.05)", borderRadius: "0.5rem", fontSize: "0.875rem" }}>
                    <strong>📚 Pack Formations</strong> inclut le rapport Formations & Activités +{" "}
                    <button style={{ background: "none", border: "none", color: "var(--blue)", cursor: "pointer", fontWeight: 600, padding: 0, textDecoration: "underline" }} onClick={() => openPlan("formations")}>
                      Débloquer ({plans.find(p => p.id === "formations")?.priceDisplay})
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Email report */}
          <div className="card">
            <h3 style={{ margin: "0 0 0.5rem", fontWeight: 700 }}>📧 Recevoir par email</h3>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginBottom: "1rem" }}>
              Recevez votre rapport complet directement dans votre boîte mail.
            </p>
            {canEmail && user?.email ? (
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
                  🔒 Disponible avec Pack Premium — rapport complet par email
                </div>
                <button className="btn-primary" onClick={() => openPlan("premium")}>
                  Pack Premium — {plans.find((p) => p.id === "premium")?.priceDisplay ?? "$7.99"}
                </button>
              </div>
            )}
          </div>

          {/* Plans comparison */}
          {isFree && (
            <div className="card" style={{ background: "rgba(29,78,216,0.03)" }}>
              <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>💎 Comparer les packs</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {plans.filter(p => p.id !== "free").map(plan => (
                  <div key={plan.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.875rem 1rem", background: "var(--bg-primary)", borderRadius: "0.75rem", gap: "1rem", flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{plan.name}</div>
                      <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{plan.features.slice(0, 2).join(" · ")}</div>
                    </div>
                    <button className="btn-primary" style={{ fontSize: "0.85rem", padding: "0.5rem 1.25rem", whiteSpace: "nowrap" }} onClick={() => setSelectedPlan(plan)}>
                      {plan.priceDisplay}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Bottom actions ── */}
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
