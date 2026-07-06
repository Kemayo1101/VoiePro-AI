import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { api } from "@/lib/api";

/* ── Types ──────────────────────────────────────────────────── */
interface SimVieYear {
  salaire_fcfa?: string;
  statut?: string;
  competences?: string;
}

interface PlanStep {
  mois?: number;
  etape?: string;
  periode?: string;
  objectif?: string;
  actions?: string | string[];
}

interface CompetenceMarche {
  competence: string;
  score_demande: number;
}

interface CertificationMarche {
  nom: string;
  valeur_marche: string;
  duree_prep: string;
}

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
  salairesFCFA: Record<string, unknown> | null;
  simulateurVie: Record<string, SimVieYear>;
  planAction: PlanStep[];
  statsEmploi: Record<string, unknown>;
  evolutionCarriere: string | null;
  debouches: string[];
  alertesMarche: string[];
  alertesMarcheRiche: string[];
  certifications: string[];
  certificationsMarche: CertificationMarche[];
  typeTravail: string | null;
  recruteurs: string[];
  scoreMarche: number | null;
  competencesMarche: CompetenceMarche[];
}

/* ── Helpers ─────────────────────────────────────────────────── */
const COUNTRY_FLAGS: Record<string, string> = {
  "Côte d'Ivoire": "🇨🇮", France: "🇫🇷", Sénégal: "🇸🇳", Cameroun: "🇨🇲",
  Maroc: "🇲🇦", Algérie: "🇩🇿", Tunisie: "🇹🇳", Nigeria: "🇳🇬",
  "Afrique du Sud": "🇿🇦", Canada: "🇨🇦", "États-Unis": "🇺🇸", Allemagne: "🇩🇪",
  Australie: "🇦🇺", Belgique: "🇧🇪", Suisse: "🇨🇭", Dubaï: "🇦🇪",
};

function Stars({ value, max = 5 }: { value: number; max?: number }) {
  return (
    <span style={{ color: "#f59e0b", fontSize: "1.1rem" }}>
      {Array.from({ length: max }, (_, i) => i < Math.round(value) ? "★" : "☆").join("")}
    </span>
  );
}

function Bar({ value, max = 100, color = "var(--blue)" }: { value: number; max?: number; color?: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div style={{ background: "rgba(0,0,0,0.12)", borderRadius: 999, height: 10, overflow: "hidden", flex: 1 }}>
      <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 999, transition: "width 0.8s ease" }} />
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const r = 52, stroke = 8;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 80 ? "#22c55e" : score >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <div style={{ position: "relative", width: 130, height: 130, margin: "0 auto" }}>
      <svg width={130} height={130} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={65} cy={65} r={r} fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth={stroke} />
        <circle cx={65} cy={65} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" style={{ transition: "stroke-dasharray 1s ease" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontSize: "1.75rem", fontWeight: 900, color }}>{score}</span>
        <span style={{ fontSize: "0.65rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>/ 100</span>
      </div>
    </div>
  );
}

/* ── Parse automation risk from string ───────────────────────── */
function parseAutomationRisk(menace?: unknown): number {
  if (!menace) return 30;
  const s = String(menace).toLowerCase();
  if (s.includes("très élevée") || s.includes("très forte")) return 85;
  if (s.includes("élevée") || s.includes("fort")) return 65;
  if (s.includes("modéré") || s.includes("moyenne")) return 45;
  if (s.includes("faible")) return 20;
  if (s.includes("très faible") || s.includes("minimal")) return 8;
  return 35;
}

function fcfaToEur(fcfaStr: string): string {
  const matches = fcfaStr.match(/\d[\d\s]*/g);
  if (!matches) return "";
  const nums = matches
    .map((m) => parseInt(m.replace(/\s/g, ""), 10))
    .filter((n) => !isNaN(n) && n > 1000);
  if (nums.length === 0) return "";
  const eur = nums.map((n) => Math.round(n / 655.957).toLocaleString("fr-FR"));
  return eur.join(" – ") + " €";
}

function parsePct(s?: unknown): number {
  if (!s) return 0;
  const m = String(s).match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

const PLAN_RANK: Record<string, number> = { free: 0, metiers: 1, formations: 2, premium: 3 };
function planAtLeast(plan: string, required: string) {
  return (PLAN_RANK[plan] ?? 0) >= (PLAN_RANK[required] ?? 0);
}

function LockedTabOverlay({ message, planName, price, onUpgrade }: { message: string; planName: string; price: string; onUpgrade: () => void }) {
  return (
    <div style={{ textAlign: "center", padding: "4rem 2rem", background: "rgba(29,78,216,0.04)", borderRadius: "1rem", border: "1px dashed var(--blue)" }}>
      <div style={{ fontSize: "3rem", marginBottom: "0.75rem" }}>🔒</div>
      <h3 style={{ margin: "0 0 0.5rem", fontWeight: 800 }}>{message}</h3>
      <p style={{ color: "var(--text-secondary)", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
        Disponible avec le <strong>{planName}</strong>
      </p>
      <button
        className="btn-primary"
        style={{ fontSize: "1rem", padding: "0.75rem 2rem" }}
        onClick={onUpgrade}
      >
        🚀 {planName} — {price}
      </button>
    </div>
  );
}

/* ── Main Page ───────────────────────────────────────────────── */
export default function CareerDetailPage() {
  const params = useParams<{ careerId: string }>();
  const careerId = params.careerId;
  const [career, setCareer] = useState<CareerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "market" | "simulator" | "salary" | "action">("overview");
  const [simYear, setSimYear] = useState<"annee_1" | "annee_3" | "annee_5" | "annee_10">("annee_1");

  // Read plan from URL search params (passed by ResultsPage)
  const urlPlan = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("plan") ?? "free" : "free";
  const effectivePlan = PLAN_RANK[urlPlan] !== undefined ? urlPlan : "free";

  const canSeeMarket = planAtLeast(effectivePlan, "formations");
  const canSeeSimulator = planAtLeast(effectivePlan, "premium");
  const canSeeSalary = planAtLeast(effectivePlan, "premium");
  const canSeePlanAction = planAtLeast(effectivePlan, "premium");

  useEffect(() => {
    api.get<CareerDetail>(`/careers/${careerId}`)
      .then(setCareer).catch(() => {}).finally(() => setLoading(false));
  }, [careerId]);

  if (loading) {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>🔍</div>
          <p style={{ color: "var(--text-secondary)" }}>Chargement des données...</p>
        </div>
      </div>
    );
  }

  if (!career) {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <p>Métier introuvable</p>
          <button className="btn-primary" style={{ marginTop: "1rem" }} onClick={() => window.history.back()}>Retour</button>
        </div>
      </div>
    );
  }

  const tg = career.tendanceGlobale;
  const ta = career.tendanceMarche;
  const stats = career.statsEmploi;

  const scoreMarche = career.scoreMarche ?? 70;
  const demande = (tg.score_tendance as number) ?? 70;
  const croissanceMondiale = String(tg.croissance_emplois_mondiale_2023_2025 ?? "N/A");
  const croissanceLocale = String(ta.croissance_locale_2023_2025 ?? "N/A");
  const tauxEmploi = parsePct(stats.taux_emploi_diplomes_12mois ?? stats.taux_emploi_12mois);
  const remoteRate = parsePct(stats.pourcentage_travail_remote ?? stats.taux_remote);
  const evolutionSalaire = String(stats.evolution_salaire_5ans ?? "N/A");
  const automationRisk = parseAutomationRisk(tg.menace_automatisation);
  const delaiEmploi = (stats.delai_moyen_premier_emploi_mois ?? stats.delai_1er_emploi_mois) as number ?? 3;
  const recruteurs = career.recruteurs;
  const gapOffre = String(ta.gap_offre_demande ?? "");
  const nbPostes = String(ta.nombre_postes_declares_ci_2024 ?? "");

  const simData = career.simulateurVie;
  const currentSim = simData[simYear] ?? {};
  const simYearLabel: Record<string, string> = {
    annee_1: "1 an", annee_3: "3 ans", annee_5: "5 ans", annee_10: "10 ans"
  };

  // Derive stability from score
  const stability = Math.min(100, Math.round(scoreMarche * 0.95));

  // Skills: prefer market.json rich data, fallback to competencesRequises
  const skillsToShow: CompetenceMarche[] = career.competencesMarche.length > 0
    ? career.competencesMarche.slice(0, 8)
    : career.competencesRequises.slice(0, 8).map((s, i) => ({ competence: s, score_demande: 90 - i * 5 }));

  const tabs = [
    { key: "overview", label: "📋 Aperçu", locked: false },
    { key: "market", label: `📈 Tendances${!canSeeMarket ? " 🔒" : ""}`, locked: !canSeeMarket },
    { key: "simulator", label: `🔮 Simulateur${!canSeeSimulator ? " 🔒" : ""}`, locked: !canSeeSimulator },
    { key: "salary", label: `💰 Salaires${!canSeeSalary ? " 🔒" : ""}`, locked: !canSeeSalary },
    { key: "action", label: `🗺️ Plan d'action${!canSeePlanAction ? " 🔒" : ""}`, locked: !canSeePlanAction },
  ] as const;

  const salaryCountries = Object.entries(career.salairesByCountry).filter(([, v]) => v?.moyen);

  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: "2rem 1rem" }}>
      <button onClick={() => window.history.back()}
        style={{ background: "none", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "0.4rem 0.875rem", cursor: "pointer", color: "var(--text-secondary)", marginBottom: "1.5rem", fontSize: "0.875rem" }}>
        ← Retour
      </button>

      {/* ── Header ── */}
      <div className="animate-slide-up" style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
          <div>
            <span className="badge badge-purple" style={{ marginBottom: "0.5rem", display: "inline-block" }}>{career.secteur}</span>
            <h1 style={{ margin: 0, fontSize: "2rem", fontWeight: 900 }}>{career.metier}</h1>
            {career.typeTravail && <p style={{ margin: "0.25rem 0 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>🏢 {career.typeTravail}</p>}
          </div>
          <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
            {scoreMarche && (
              <div style={{ textAlign: "center", background: "rgba(29,78,216,0.08)", borderRadius: "0.75rem", padding: "0.75rem 1.25rem" }}>
                <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--blue)" }}>{scoreMarche}<span style={{ fontSize: "0.875rem", fontWeight: 500 }}>/100</span></div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Score marché</div>
              </div>
            )}
            <div style={{ textAlign: "center", background: "rgba(34,197,94,0.08)", borderRadius: "0.75rem", padding: "0.75rem 1.25rem" }}>
              <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "#22c55e" }}>{tauxEmploi}%</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Emploi / 12 mois</div>
            </div>
          </div>
        </div>
        {career.description && <p style={{ color: "var(--text-secondary)", lineHeight: 1.7, margin: 0 }}>{career.description}</p>}
      </div>

      {/* ── Tabs ── */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.75rem", overflowX: "auto", paddingBottom: "0.25rem" }}>
        {tabs.map(({ key, label }) => (
          <button key={key} onClick={() => setActiveTab(key as typeof activeTab)}
            style={{ padding: "0.5rem 1.1rem", borderRadius: "2rem", border: "1px solid var(--border)", background: activeTab === key ? "var(--blue)" : "var(--card-bg)", color: activeTab === key ? "white" : "var(--text-secondary)", cursor: "pointer", whiteSpace: "nowrap", fontWeight: 600, fontSize: "0.85rem", transition: "all 0.2s" }}>
            {label}
          </button>
        ))}
      </div>

      {/* ═══════════════════════════════════════════════════════ */}
      {/* ── OVERVIEW ── */}
      {/* ═══════════════════════════════════════════════════════ */}
      {activeTab === "overview" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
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
          {career.debouches.length > 0 && (
            <div className="card">
              <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🎯 Débouchés</h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {career.debouches.map((d) => <span key={d} className="badge badge-green">{d}</span>)}
              </div>
            </div>
          )}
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

      {/* ═══════════════════════════════════════════════════════ */}
      {/* ── MARCHÉ ── */}
      {/* ═══════════════════════════════════════════════════════ */}
      {activeTab === "market" && !canSeeMarket && (
        <LockedTabOverlay
          message="Tendances du marché verrouillées"
          planName="Pack Formations"
          price="$3.99"
          onUpgrade={() => window.history.back()}
        />
      )}
      {activeTab === "market" && canSeeMarket && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>

          {/* Score global + mini KPIs */}
          <div className="card">
            <h3 style={{ margin: "0 0 1.25rem", fontWeight: 700 }}>🏆 Score global du marché</h3>
            <div style={{ display: "flex", alignItems: "center", gap: "2.5rem", flexWrap: "wrap" }}>
              <ScoreRing score={scoreMarche} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "0.75rem", flex: 1, minWidth: 240 }}>
                {[
                  { label: "Demande actuelle", val: demande },
                  { label: "Employabilité", val: tauxEmploi },
                  { label: "Télétravail", val: remoteRate },
                  { label: "Stabilité", val: stability },
                ].map(({ label, val }) => (
                  <div key={label} style={{ background: "var(--bg-primary)", borderRadius: "0.75rem", padding: "0.75rem", textAlign: "center" }}>
                    <div style={{ fontWeight: 800, fontSize: "1.25rem", color: "var(--blue)" }}>{val}%</div>
                    <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>{label}</div>
                  </div>
                ))}
              </div>
            </div>
            {/* Criteria breakdown */}
            <div style={{ marginTop: "1.5rem", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0.5rem" }}>
              {[
                { label: "Demande actuelle", score: demande },
                { label: "Évolution du marché", score: Math.min(100, demande + 5) },
                { label: "Employabilité", score: tauxEmploi },
                { label: "Salaire (attractivité)", score: Math.max(50, scoreMarche - 5) },
                { label: "Stabilité", score: stability },
                { label: "Anti-automatisation", score: 100 - automationRisk },
              ].map(({ label, score }) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.75rem", fontSize: "0.82rem" }}>
                  <div style={{ minWidth: 120, color: "var(--text-secondary)" }}>{label}</div>
                  <Bar value={score} color={score >= 80 ? "#22c55e" : score >= 60 ? "var(--blue)" : "#f59e0b"} />
                  <div style={{ minWidth: 28, fontWeight: 700, color: "var(--text-primary)", textAlign: "right" }}>{score}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Évolution & demande */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem" }}>
            <div className="card" style={{ textAlign: "center" }}>
              <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>📈 Évolution mondiale</div>
              <div style={{ fontSize: "2.25rem", fontWeight: 900, color: "#22c55e" }}>{croissanceMondiale}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>Croissance 2023–2025</div>
            </div>
            <div className="card" style={{ textAlign: "center" }}>
              <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>🌍 Croissance locale</div>
              <div style={{ fontSize: "2.25rem", fontWeight: 900, color: "#f97316" }}>{croissanceLocale}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>Afrique de l'Ouest</div>
            </div>
            <div className="card" style={{ textAlign: "center" }}>
              <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>⏱️ Délai 1er emploi</div>
              <div style={{ fontSize: "2.25rem", fontWeight: 900, color: "var(--blue)" }}>{delaiEmploi}m</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>mois en moyenne</div>
            </div>
            <div className="card" style={{ textAlign: "center" }}>
              <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>💰 Évolution salaire</div>
              <div style={{ fontSize: "2.25rem", fontWeight: 900, color: "#22c55e" }}>{evolutionSalaire}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>sur 5 ans</div>
            </div>
          </div>

          {/* Risque d'automatisation */}
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🤖 Risque d'automatisation</h3>
            <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "0.5rem" }}>
              <Bar value={automationRisk} color={automationRisk > 60 ? "#ef4444" : automationRisk > 35 ? "#f59e0b" : "#22c55e"} />
              <div style={{ fontWeight: 800, fontSize: "1.25rem", minWidth: 50, color: automationRisk > 60 ? "#ef4444" : automationRisk > 35 ? "#f59e0b" : "#22c55e" }}>
                {automationRisk}%
              </div>
            </div>
            <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              {tg.menace_automatisation ? String(tg.menace_automatisation) : automationRisk < 30 ? "Faible risque d'automatisation — métier créatif ou relationnel." : "Certaines tâches pourront être automatisées."}
            </p>
          </div>

          {/* Taux de recrutement */}
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>👜 Taux de recrutement</h3>
            <div style={{ display: "flex", alignItems: "center", gap: "1.5rem", flexWrap: "wrap" }}>
              <Stars value={Math.round(tauxEmploi / 20)} />
              <div style={{ fontSize: "2rem", fontWeight: 900, color: "#22c55e" }}>{tauxEmploi}%</div>
            </div>
            <p style={{ margin: "0.75rem 0 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              {tauxEmploi >= 90 ? "Ce métier offre d'excellentes perspectives d'embauche." : tauxEmploi >= 75 ? "Bonnes perspectives d'embauche dans ce domaine." : "Marché compétitif — un bon portfolio est essentiel."}
            </p>
            {nbPostes && <div style={{ marginTop: "0.5rem", fontSize: "0.8rem", color: "var(--blue)", fontWeight: 600 }}>📍 {nbPostes} en Côte d'Ivoire (2024)</div>}
          </div>

          {/* Pénurie */}
          {gapOffre && (
            <div className="card" style={{ borderLeft: "4px solid #f59e0b" }}>
              <h3 style={{ margin: "0 0 0.5rem", fontWeight: 700 }}>⚡ Niveau de pénurie</h3>
              <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#f59e0b" }}>{gapOffre}</div>
              <p style={{ margin: "0.25rem 0 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>Les employeurs ont du mal à trouver des profils qualifiés — avantage pour vous.</p>
            </div>
          )}

          {/* Compétences les plus recherchées */}
          {skillsToShow.length > 0 && (
            <div className="card">
              <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>✅ Compétences les plus recherchées</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                {skillsToShow.map(({ competence, score_demande }) => (
                  <div key={competence} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    <div style={{ minWidth: 180, fontSize: "0.875rem", fontWeight: 600, color: "var(--text-primary)" }}>✔ {competence}</div>
                    <Bar value={score_demande} color="var(--blue)" />
                    <div style={{ minWidth: 36, fontWeight: 700, fontSize: "0.8rem", color: "var(--blue)", textAlign: "right" }}>{score_demande}%</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Secteurs qui recrutent */}
          {recruteurs.length > 0 && (
            <div className="card">
              <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🏢 Secteurs qui recrutent</h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {recruteurs.map((r) => (
                  <div key={r} style={{ display: "flex", alignItems: "center", gap: "0.4rem", padding: "0.4rem 0.875rem", background: "rgba(29,78,216,0.08)", borderRadius: "9999px", fontSize: "0.875rem", color: "var(--blue)", fontWeight: 600 }}>
                    ✔ {r}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Prévision 5 ans */}
          <div className="card" style={{ background: "rgba(29,78,216,0.04)", border: "1px solid rgba(29,78,216,0.15)" }}>
            <h3 style={{ margin: "0 0 0.75rem", fontWeight: 700 }}>🔭 Prévision à 5 ans</h3>
            <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "#22c55e", marginBottom: "0.25rem" }}>
              {tg.horizon_saturation ? `Horizon : ${tg.horizon_saturation}` : "Le métier devrait continuer à recruter."}
            </div>
            <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              La demande devrait augmenter de {croissanceMondiale} sur 5 ans selon les prévisions mondiales.
            </p>
          </div>

          {/* Alertes marché */}
          {(career.alertesMarche.length > 0 || career.alertesMarcheRiche.length > 0) && (
            <div className="card">
              <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>⚡ Alertes & opportunités</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                {[...career.alertesMarche, ...career.alertesMarcheRiche].map((a, i) => (
                  <div key={i} style={{ padding: "0.625rem 0.875rem", background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)", borderRadius: "0.5rem", fontSize: "0.875rem", color: "var(--text-primary)" }}>
                    {a}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Certifications */}
          {(career.certificationsMarche.length > 0 || career.certifications.length > 0) && (
            <div className="card">
              <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🏅 Certifications reconnues</h3>
              {career.certificationsMarche.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                  {career.certificationsMarche.map((c) => (
                    <div key={c.nom} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.625rem 0.875rem", background: "var(--bg-primary)", borderRadius: "0.5rem", flexWrap: "wrap", gap: "0.5rem" }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{c.nom}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Prépa : {c.duree_prep}</div>
                      </div>
                      <span className={`badge ${c.valeur_marche.toLowerCase().includes("très") ? "badge-green" : "badge-orange"}`}>{c.valeur_marche}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                  {career.certifications.map((c) => <span key={c} className="badge badge-green">🏅 {c}</span>)}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* ── SIMULATEUR DE VIE ── */}
      {/* ═══════════════════════════════════════════════════════ */}
      {activeTab === "simulator" && !canSeeSimulator && (
        <LockedTabOverlay
          message="Simulateur de vie verrouillé"
          planName="Pack Premium"
          price="$7.99"
          onUpgrade={() => window.history.back()}
        />
      )}
      {activeTab === "simulator" && canSeeSimulator && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>

          {/* Année slider */}
          <div className="card">
            <h3 style={{ margin: "0 0 1.25rem", fontWeight: 700 }}>🔮 Simulateur de vie — {career.metier}</h3>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", margin: "0 0 1.25rem" }}>
              Projetez-vous dans l'avenir. Choisissez un horizon temporel pour voir où vous pourriez en être.
            </p>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              {(["annee_1", "annee_3", "annee_5", "annee_10"] as const).map((key) => (
                <button key={key} onClick={() => setSimYear(key)}
                  style={{ padding: "0.6rem 1.25rem", borderRadius: "2rem", border: "1px solid var(--border)", background: simYear === key ? "var(--blue)" : "var(--card-bg)", color: simYear === key ? "white" : "var(--text-secondary)", cursor: "pointer", fontWeight: 700, fontSize: "0.9rem", transition: "all 0.2s" }}>
                  {simYearLabel[key]}
                </button>
              ))}
            </div>
          </div>

          {/* Simulation card for selected year */}
          {Object.keys(currentSim).length > 0 ? (
            <div className="card" style={{ background: "rgba(29,78,216,0.03)", border: "1px solid rgba(29,78,216,0.15)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
                <div style={{ background: "var(--blue)", color: "white", borderRadius: "0.5rem", padding: "0.3rem 0.875rem", fontWeight: 700, fontSize: "0.875rem" }}>
                  {simYearLabel[simYear]}
                </div>
                {currentSim.statut && <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>{currentSim.statut}</div>}
              </div>
              {currentSim.salaire_fcfa && (
                <div style={{ marginBottom: "1rem" }}>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>💰 Salaire estimé</div>
                  <div style={{ fontSize: "1.75rem", fontWeight: 900, color: "#22c55e" }}>{currentSim.salaire_fcfa} FCFA/mois</div>
                </div>
              )}
              {currentSim.competences && (
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>🛠️ Compétences attendues</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                    {currentSim.competences.split(/,|;/).map((s) => s.trim()).filter(Boolean).map((s) => (
                      <span key={s} className="badge badge-purple">{s}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="card" style={{ textAlign: "center", padding: "2rem", color: "var(--text-secondary)" }}>
              Données de simulation non disponibles pour cette période
            </div>
          )}

          {/* Salary timeline */}
          {Object.keys(simData).length > 0 && (
            <div className="card">
              <h3 style={{ margin: "0 0 1.25rem", fontWeight: 700 }}>💰 Évolution salariale projetée</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
                {(["annee_1", "annee_3", "annee_5", "annee_10"] as const).map((key, i, arr) => {
                  const d = simData[key];
                  if (!d) return null;
                  const isLast = i === arr.length - 1;
                  const isSelected = simYear === key;
                  return (
                    <div key={key} style={{ display: "flex", gap: "1rem", alignItems: "stretch" }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 40, flexShrink: 0 }}>
                        <div style={{ width: 16, height: 16, borderRadius: "50%", background: isSelected ? "var(--blue)" : "var(--border)", border: "3px solid var(--blue)", flexShrink: 0, marginTop: 4 }} />
                        {!isLast && <div style={{ width: 2, flex: 1, background: "var(--border)", margin: "2px 0" }} />}
                      </div>
                      <div style={{ padding: "0.5rem 0 1rem", flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: "0.8rem", color: "var(--blue)", marginBottom: "0.2rem" }}>{simYearLabel[key]}</div>
                        <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{d.statut}</div>
                        {d.salaire_fcfa && <div style={{ color: "#22c55e", fontWeight: 700, fontSize: "0.875rem", marginTop: "0.2rem" }}>💰 {d.salaire_fcfa} FCFA</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Career evolution path */}
          {career.evolutionCarriere && (
            <div className="card">
              <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>🚀 Évolution de carrière possible</h3>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" }}>
                {career.evolutionCarriere.split(/→|->|>/).map((step, i, arr) => (
                  <span key={i} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ padding: "0.4rem 0.875rem", background: "rgba(29,78,216,0.08)", color: "var(--blue)", borderRadius: "9999px", fontWeight: 600, fontSize: "0.875rem" }}>{step.trim()}</span>
                    {i < arr.length - 1 && <span style={{ color: "var(--text-secondary)", fontWeight: 700 }}>→</span>}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Remote / freelance indicators */}
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>📊 Indicateurs de vie</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {[
                { label: "🌐 Télétravail possible", value: remoteRate, color: "#22c55e" },
                { label: "💼 Freelance viable", value: parsePct(stats.pourcentage_freelance_viable ?? stats.taux_freelance_viable), color: "var(--blue)" },
                { label: "🔄 Reconversion réussie", value: parsePct(stats.taux_reconversion_reussie ?? stats.taux_reconversion), color: "#f97316" },
                { label: "🛡️ Sécurité de l'emploi", value: stability, color: "#8b5cf6" },
              ].map(({ label, value, color }) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <div style={{ minWidth: 200, fontSize: "0.875rem", fontWeight: 600 }}>{label}</div>
                  <Bar value={value} color={color} />
                  <div style={{ minWidth: 40, fontWeight: 700, color, textAlign: "right" }}>{value}%</div>
                </div>
              ))}
            </div>
          </div>

          {/* Risk triangle */}
          <div className="card">
            <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>⚖️ Simulateur de risque</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "1rem" }}>
              {[
                { label: "🤖 Automatisation", value: automationRisk, invert: true, desc: automationRisk < 30 ? "Faible risque" : "Risque modéré" },
                { label: "🛡️ Sécurité", value: stability, invert: false, desc: stability >= 80 ? "Très stable" : "Stable" },
                { label: "🌍 Demande mondiale", value: demande, invert: false, desc: demande >= 80 ? "Très forte" : "Forte" },
              ].map(({ label, value, invert, desc }) => {
                const displayVal = invert ? value : value;
                const color = invert ? (value > 60 ? "#ef4444" : value > 35 ? "#f59e0b" : "#22c55e") : (value >= 80 ? "#22c55e" : value >= 60 ? "#f59e0b" : "#ef4444");
                return (
                  <div key={label} style={{ textAlign: "center", padding: "1.25rem", background: "var(--bg-primary)", borderRadius: "0.75rem" }}>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>{label}</div>
                    <div style={{ fontSize: "2rem", fontWeight: 900, color }}>{displayVal}%</div>
                    <div style={{ fontSize: "0.75rem", color, fontWeight: 600, marginTop: "0.25rem" }}>{desc}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Remote potential */}
          {(career.simulateurVie as Record<string, string>)?.remote_potentiel_usd && (
            <div className="card" style={{ borderLeft: "4px solid #22c55e" }}>
              <h3 style={{ margin: "0 0 0.5rem", fontWeight: 700 }}>🌍 Potentiel international (Remote)</h3>
              <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#22c55e" }}>{(career.simulateurVie as Record<string, string>).remote_potentiel_usd} / mois</div>
              <p style={{ margin: "0.25rem 0 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>Revenus potentiels en travaillant pour des entreprises internationales</p>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* ── SALAIRES ── */}
      {/* ═══════════════════════════════════════════════════════ */}
      {activeTab === "salary" && !canSeeSalary && (
        <LockedTabOverlay
          message="Salaires adaptés au pays verrouillés"
          planName="Pack Premium"
          price="$7.99"
          onUpgrade={() => window.history.back()}
        />
      )}
      {activeTab === "salary" && canSeeSalary && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {/* FCFA detail */}
          {career.salairesFCFA && (
            <div className="card">
              <h3 style={{ margin: "0 0 1rem", fontWeight: 700 }}>💶 Salaires (FCFA & Euros)</h3>
              <p style={{ margin: "0 0 1rem", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                1 € = 655,957 FCFA (taux officiel fixe)
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0.75rem" }}>
                {Object.entries(career.salairesFCFA).filter(([, v]) => v && typeof v === "string").map(([k, v]) => {
                  const fcfaStr = String(v);
                  const eurStr = fcfaToEur(fcfaStr);
                  return (
                    <div key={k} style={{ background: "var(--bg-primary)", borderRadius: "0.75rem", padding: "1rem", textAlign: "center" }}>
                      <div style={{ fontWeight: 700, color: "var(--blue)", fontSize: "1rem" }}>{fcfaStr} FCFA</div>
                      {eurStr && <div style={{ fontWeight: 600, color: "#22c55e", fontSize: "0.9rem", marginTop: "0.25rem" }}>≈ {eurStr}</div>}
                      <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginTop: "0.3rem" }}>{k.replace(/_/g, " ")}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {salaryCountries.length > 0 ? (
            salaryCountries.slice(0, 12).map(([country, data]) => (
              <div key={country} className="card">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ fontSize: "1.25rem" }}>{COUNTRY_FLAGS[country] ?? "🌍"}</span>
                    <strong>{country}</strong>
                  </div>
                  <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap" }}>
                    {data.minimum && <div style={{ textAlign: "center" }}><div style={{ fontWeight: 700, color: "#f97316" }}>{data.minimum.toLocaleString()}</div><div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>Minimum</div></div>}
                    {data.moyen && <div style={{ textAlign: "center" }}><div style={{ fontWeight: 700, color: "var(--blue)", fontSize: "1.1rem" }}>{data.moyen.toLocaleString()}</div><div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>Moyen</div></div>}
                    {data.eleve && <div style={{ textAlign: "center" }}><div style={{ fontWeight: 700, color: "#22c55e" }}>{data.eleve.toLocaleString()}</div><div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>Élevé</div></div>}
                  </div>
                  {data.unite && <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{data.unite}</span>}
                </div>
              </div>
            ))
          ) : (
            <div className="card" style={{ textAlign: "center", padding: "2rem" }}>
              <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>💰</div>
              <p style={{ color: "var(--text-secondary)" }}>Données salariales mondiales non disponibles pour ce métier</p>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* ── PLAN D'ACTION ── */}
      {/* ═══════════════════════════════════════════════════════ */}
      {activeTab === "action" && !canSeePlanAction && (
        <LockedTabOverlay
          message="Plan d'action personnalisé verrouillé"
          planName="Pack Premium"
          price="€7,99"
          onUpgrade={() => window.history.back()}
        />
      )}
      {activeTab === "action" && canSeePlanAction && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <div className="card">
            <h3 style={{ margin: "0 0 0.5rem", fontWeight: 700 }}>🗺️ Plan d'action 12 mois</h3>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", margin: "0 0 1.5rem" }}>
              Votre feuille de route étape par étape pour devenir <strong>{career.metier}</strong>
            </p>
            {career.planAction.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
                {career.planAction.map((step, i) => {
                  const isLast = i === career.planAction.length - 1;
                  const actions = Array.isArray(step.actions) ? step.actions : typeof step.actions === "string" ? [step.actions] : [];
                  const titre = step.etape ?? step.objectif ?? `Étape ${i + 1}`;
                  const periode = step.mois ? `Mois ${step.mois}` : (step.periode ?? "");
                  return (
                    <div key={i} style={{ display: "flex", gap: "1rem", alignItems: "stretch" }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 44, flexShrink: 0 }}>
                        <div style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--blue)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 700, fontSize: "0.875rem", flexShrink: 0 }}>
                          {step.mois ?? i + 1}
                        </div>
                        {!isLast && <div style={{ width: 2, flex: 1, background: "var(--border)", margin: "4px 0" }} />}
                      </div>
                      <div style={{ padding: "0.25rem 0 1.5rem", flex: 1 }}>
                        {periode && <div style={{ fontWeight: 700, color: "var(--blue)", fontSize: "0.8rem", marginBottom: "0.25rem" }}>{periode}</div>}
                        <div style={{ fontWeight: 700, fontSize: "1rem", marginBottom: "0.5rem" }}>{titre}</div>
                        {actions.length > 0 && (
                          <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                            {actions.map((a, ai) => (
                              <div key={ai} style={{ display: "flex", gap: "0.5rem", fontSize: "0.875rem", color: "var(--text-secondary)", alignItems: "flex-start" }}>
                                <span style={{ color: "#22c55e", flexShrink: 0, marginTop: 2 }}>✔</span>
                                <span>{a}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ color: "var(--text-secondary)" }}>Plan d'action non disponible pour ce métier</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
