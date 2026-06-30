import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { api } from "@/lib/api";

interface CareerDetail {
  id: string;
  metier: string;
  secteur: string;
  description: string | null;
  competencesRequises: string[];
  softSkills: string[];
  niveauEtudes: string | null;
  formationsRecommandees: string[];
  tendance: string | null;
  tendanceGlobale: Record<string, unknown>;
  tendanceMarche: Record<string, unknown>;
  salairesByCountry: Record<string, { moyen?: number; minimum?: number; eleve?: number; unite?: string }>;
  simulateurVie: Record<string, unknown>;
  planAction: Array<Record<string, unknown>>;
  statsEmploi: Record<string, unknown>;
  scoreMarche: number | null;
}

const COUNTRY_LABELS: Record<string, string> = {
  "Côte d'Ivoire": "🇨🇮", France: "🇫🇷", Sénégal: "🇸🇳", Cameroun: "🇨🇲", Maroc: "🇲🇦", Algérie: "🇩🇿", Tunisie: "🇹🇳", Nigeria: "🇳🇬", "Afrique du Sud": "🇿🇦", Canada: "🇨🇦", "États-Unis": "🇺🇸"
};

export default function CareerDetailPage() {
  const params = useParams<{ careerId: string }>();
  const careerId = params.careerId;
  const [, navigate] = useLocation();
  const [career, setCareer] = useState<CareerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "market" | "salary" | "simulator" | "action">("overview");

  useEffect(() => {
    api.get<CareerDetail>(`/careers/${careerId}`)
      .then(setCareer)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [careerId]);

  if (loading) {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>🔍</div>
          <p style={{ color: "var(--text-secondary)" }}>Chargement des données...</p>
        </div>
      </div>
    );
  }

  if (!career) {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>❌</div>
          <p>Métier introuvable</p>
          <button className="btn-primary" style={{ marginTop: "1rem" }} onClick={() => window.history.back()}>Retour</button>
        </div>
      </div>
    );
  }

  const tendanceGlobal = career.tendanceGlobale as { statut?: string; croissance_emplois_mondiale_2023_2025?: string; score_tendance?: number };
  const simVie = career.simulateurVie as Record<string, { statut?: string; salaire_estime?: string; description?: string }>;
  const salaryCountries = Object.entries(career.salairesByCountry).filter(([, v]) => v?.moyen);

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "2rem 1rem" }}>
      <button onClick={() => window.history.back()} style={{ background: "none", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "0.4rem 0.875rem", cursor: "pointer", color: "var(--text-secondary)", marginBottom: "1.5rem", fontSize: "0.875rem" }}>
        ← Retour
      </button>

      <div className="animate-slide-up" style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
          <div>
            <span className="badge badge-purple" style={{ marginBottom: "0.5rem", display: "inline-block" }}>{career.secteur}</span>
            <h1 style={{ margin: 0, fontSize: "2rem", fontWeight: 900 }}>{career.metier}</h1>
          </div>
          {career.scoreMarche && (
            <div style={{ textAlign: "center", background: "rgba(168,85,247,0.1)", borderRadius: "0.75rem", padding: "0.75rem 1.25rem" }}>
              <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--purple)" }}>{career.scoreMarche}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Score marché</div>
            </div>
          )}
        </div>
        {career.description && <p style={{ color: "var(--text-secondary)", lineHeight: 1.7, margin: 0 }}>{career.description}</p>}
      </div>

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem", overflowX: "auto", paddingBottom: "0.25rem" }}>
        {(["overview", "market", "salary", "simulator", "action"] as const).map((tab) => {
          const labels = { overview: "📋 Aperçu", market: "📈 Marché", salary: "💰 Salaires", simulator: "🔮 Simulateur", action: "🗺️ Plan d'action" };
          return (
            <button key={tab} onClick={() => setActiveTab(tab)} style={{ padding: "0.5rem 1.25rem", borderRadius: "2rem", border: "1px solid var(--border)", background: activeTab === tab ? "var(--purple)" : "var(--card-bg)", color: activeTab === tab ? "white" : "var(--text-secondary)", cursor: "pointer", whiteSpace: "nowrap", fontWeight: 600, fontSize: "0.875rem", transition: "all 0.2s" }}>
              {labels[tab]}
            </button>
          );
        })}
      </div>

      {activeTab === "overview" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🛠️ Compétences requises</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {career.competencesRequises.map((c) => <span key={c} className="badge badge-purple">{c}</span>)}
            </div>
          </div>
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>💡 Soft Skills</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {career.softSkills.map((s) => <span key={s} className="badge badge-orange">{s}</span>)}
            </div>
          </div>
          {career.niveauEtudes && (
            <div className="card">
              <h3 style={{ margin: "0 0 0.5rem", fontWeight: 700 }}>🎓 Niveau d'études</h3>
              <span className="badge badge-green">{career.niveauEtudes}</span>
            </div>
          )}
          {career.formationsRecommandees.length > 0 && (
            <div className="card">
              <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>📚 Formations recommandées</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {career.formationsRecommandees.map((f) => (
                  <div key={f} style={{ display: "flex", gap: "0.5rem", fontSize: "0.9rem", color: "var(--text-secondary)" }}><span>📖</span>{f}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "market" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🌍 Tendance mondiale</h3>
            {tendanceGlobal.statut && <div className="badge badge-green" style={{ marginBottom: "0.75rem" }}>{tendanceGlobal.statut}</div>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
              {tendanceGlobal.croissance_emplois_mondiale_2023_2025 && (
                <div className="card" style={{ padding: "1rem", flex: "1 1 150px", textAlign: "center" }}>
                  <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#22c55e" }}>{String(tendanceGlobal.croissance_emplois_mondiale_2023_2025)}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Croissance mondiale</div>
                </div>
              )}
              {tendanceGlobal.score_tendance && (
                <div className="card" style={{ padding: "1rem", flex: "1 1 150px", textAlign: "center" }}>
                  <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--purple)" }}>{tendanceGlobal.score_tendance}/100</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Score tendance</div>
                </div>
              )}
            </div>
            <div style={{ marginTop: "1rem", display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {Object.entries(career.tendanceGlobale)
                .filter(([k]) => !["statut","croissance_emplois_mondiale_2023_2025","score_tendance","rang_wef_jobs_of_the_future"].includes(k))
                .slice(0, 4)
                .map(([k, v]) => (
                  <div key={k} style={{ fontSize: "0.8rem", color: "var(--text-secondary)", padding: "0.4rem 0.75rem", background: "var(--bg-primary)", borderRadius: "0.5rem" }}>
                    <strong>{k.replace(/_/g, " ")}:</strong> {String(v)}
                  </div>
                ))}
            </div>
          </div>
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>📊 Statistiques d'emploi</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
              {Object.entries(career.statsEmploi).slice(0, 6).map(([k, v]) => (
                <div key={k} style={{ background: "var(--bg-primary)", borderRadius: "0.75rem", padding: "0.75rem 1rem", flex: "1 1 140px", textAlign: "center" }}>
                  <div style={{ fontWeight: 700, color: "var(--purple)", fontSize: "1.1rem" }}>{String(v)}</div>
                  <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>{k.replace(/_/g, " ")}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "salary" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {salaryCountries.length > 0 ? (
            salaryCountries.slice(0, 10).map(([country, data]) => (
              <div key={country} className="card">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ fontSize: "1.25rem" }}>{COUNTRY_LABELS[country] ?? "🌍"}</span>
                    <strong>{country}</strong>
                  </div>
                  <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
                    {data.minimum && <div style={{ textAlign: "center" }}><div style={{ fontWeight: 700, color: "#f97316" }}>{data.minimum.toLocaleString()}</div><div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>Minimum</div></div>}
                    {data.moyen && <div style={{ textAlign: "center" }}><div style={{ fontWeight: 700, color: "var(--purple)", fontSize: "1.1rem" }}>{data.moyen.toLocaleString()}</div><div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>Moyen</div></div>}
                    {data.eleve && <div style={{ textAlign: "center" }}><div style={{ fontWeight: 700, color: "#22c55e" }}>{data.eleve.toLocaleString()}</div><div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>Élevé</div></div>}
                  </div>
                  {data.unite && <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{data.unite}</span>}
                </div>
              </div>
            ))
          ) : (
            <div className="card" style={{ textAlign: "center", padding: "2rem" }}>
              <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>💰</div>
              <p style={{ color: "var(--text-secondary)" }}>Données salariales non disponibles pour ce métier</p>
            </div>
          )}
        </div>
      )}

      {activeTab === "simulator" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🔮 Simulateur de vie professionnelle</h3>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginBottom: "1.25rem" }}>Projection de votre parcours sur 10 ans en tant que {career.metier}</p>
            {Object.keys(simVie).length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {Object.entries(simVie).map(([periode, data]) => (
                  <div key={periode} style={{ display: "flex", gap: "1rem", alignItems: "flex-start", padding: "1rem", background: "var(--bg-primary)", borderRadius: "0.75rem" }}>
                    <div style={{ background: "linear-gradient(135deg,#7c3aed,#a855f7)", color: "white", borderRadius: "0.5rem", padding: "0.25rem 0.75rem", fontSize: "0.75rem", fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0 }}>
                      {periode.replace(/_/g, " ")}
                    </div>
                    <div style={{ flex: 1 }}>
                      {data.statut && <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{data.statut}</div>}
                      {data.salaire_estime && <div style={{ color: "var(--purple)", fontWeight: 700, marginTop: "0.25rem" }}>💰 {data.salaire_estime}</div>}
                      {data.description && <div style={{ color: "var(--text-secondary)", fontSize: "0.8rem", marginTop: "0.25rem" }}>{data.description}</div>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: "var(--text-secondary)" }}>Données de simulation non disponibles</p>
            )}
          </div>
        </div>
      )}

      {activeTab === "action" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🗺️ Plan d'action 12 mois</h3>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginBottom: "1.25rem" }}>Votre feuille de route pour devenir {career.metier}</p>
            {career.planAction.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {career.planAction.map((step, i) => {
                  const s = step as Record<string, string>;
                  return (
                    <div key={i} style={{ display: "flex", gap: "1rem", padding: "1rem", background: "var(--bg-primary)", borderRadius: "0.75rem" }}>
                      <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#7c3aed,#a855f7)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 700, fontSize: "0.875rem", flexShrink: 0 }}>
                        {i + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        {s.periode && <div style={{ fontWeight: 700, color: "var(--purple)", fontSize: "0.8rem", marginBottom: "0.25rem" }}>{s.periode}</div>}
                        {s.objectif && <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{s.objectif}</div>}
                        {s.actions && <div style={{ color: "var(--text-secondary)", fontSize: "0.8rem", marginTop: "0.25rem" }}>{s.actions}</div>}
                        {Object.entries(s).filter(([k]) => !["periode", "objectif", "actions"].includes(k)).slice(0, 2).map(([k, v]) => (
                          <div key={k} style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}><strong>{k}:</strong> {v}</div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ color: "var(--text-secondary)" }}>Plan d'action non disponible</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
