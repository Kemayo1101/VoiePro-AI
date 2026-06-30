import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";

export default function LandingPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();

  const features = [
    { icon: "🧠", title: "Analyse Profonde", desc: "30 questions couvrant personnalité, aptitudes, valeurs et contexte de vie" },
    { icon: "🎯", title: "Matching Précis", desc: "Algorithme multi-dimensionnel sur 120 métiers pour des recommandations ultra-personnalisées" },
    { icon: "📊", title: "Score de Confiance", desc: "Indicateur de fiabilité de votre analyse basé sur la complétude de vos réponses" },
    { icon: "🌍", title: "Multi-pays", desc: "Données salariales réelles dans votre devise locale pour 18 pays" },
    { icon: "📈", title: "Tendances Marché", desc: "Analyse des tendances d'emploi en temps réel pour chaque secteur" },
    { icon: "📄", title: "Rapport PDF", desc: "Exportez votre rapport complet d'orientation en PDF" },
  ];

  const testimonials = [
    { name: "Aminata K.", country: "🇨🇮 Côte d'Ivoire", text: "VoiePro m'a aidé à découvrir ma passion pour la data science. Je suis maintenant en formation !", score: 94 },
    { name: "Marc D.", country: "🇫🇷 France", text: "L'analyse est incroyablement précise. Les recommandations correspondaient exactement à ce que je cherchais.", score: 87 },
    { name: "Fatou S.", country: "🇸🇳 Sénégal", text: "Simple, rapide et très utile. Le simulateur de vie m'a vraiment aidé à me projeter.", score: 91 },
  ];

  return (
    <div>
      <section style={{ minHeight: "85vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "4rem 1.5rem", textAlign: "center", background: "radial-gradient(ellipse at top, rgba(124,58,237,0.2) 0%, transparent 70%)" }}>
        <div className="badge badge-purple" style={{ marginBottom: "1.5rem", fontSize: "0.85rem" }}>
          🚀 Orientation professionnelle alimentée par l'IA
        </div>

        <h1 style={{ fontSize: "clamp(2.5rem, 6vw, 4.5rem)", fontWeight: 900, lineHeight: 1.1, marginBottom: "1.5rem", maxWidth: 800 }}>
          Trouvez votre{" "}
          <span className="gradient-text">voie professionnelle</span>{" "}
          idéale
        </h1>

        <p style={{ fontSize: "1.2rem", color: "var(--text-secondary)", maxWidth: 600, lineHeight: 1.7, marginBottom: "2.5rem" }}>
          En 15 minutes, notre algorithme d'analyse multi-dimensionnelle identifie les métiers qui correspondent parfaitement à votre personnalité, vos aptitudes et vos ambitions.
        </p>

        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", justifyContent: "center" }}>
          <button className="btn-primary pulse-glow" style={{ fontSize: "1.1rem", padding: "1rem 2rem" }} onClick={() => navigate("/quiz")}>
            🎯 Démarrer mon analyse gratuite
          </button>
          {!user && (
            <button className="btn-secondary" style={{ fontSize: "1.1rem", padding: "1rem 2rem" }} onClick={() => navigate("/login")}>
              Se connecter
            </button>
          )}
        </div>

        <div style={{ display: "flex", gap: "2.5rem", marginTop: "3rem", flexWrap: "wrap", justifyContent: "center" }}>
          {[["120", "Métiers analysés"], ["18", "Pays couverts"], ["30", "Questions max"], ["95%", "Satisfaction"]].map(([val, label]) => (
            <div key={label} style={{ textAlign: "center" }}>
              <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--purple)" }}>{val}</div>
              <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{label}</div>
            </div>
          ))}
        </div>
      </section>

      <section style={{ padding: "5rem 1.5rem", maxWidth: 1200, margin: "0 auto" }}>
        <h2 style={{ textAlign: "center", fontSize: "2rem", fontWeight: 800, marginBottom: "3rem" }}>
          Pourquoi choisir <span className="gradient-text">VoiePro AI</span> ?
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1.5rem" }}>
          {features.map((f) => (
            <div key={f.title} className="card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <span style={{ fontSize: "2rem" }}>{f.icon}</span>
              <h3 style={{ margin: 0, fontWeight: 700 }}>{f.title}</h3>
              <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.6 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section style={{ padding: "5rem 1.5rem", background: "var(--bg-secondary)" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <h2 style={{ textAlign: "center", fontSize: "2rem", fontWeight: 800, marginBottom: "0.5rem" }}>Comment ça marche ?</h2>
          <p style={{ textAlign: "center", color: "var(--text-secondary)", marginBottom: "3rem" }}>3 étapes simples pour trouver votre voie</p>
          <div style={{ display: "flex", gap: "2rem", flexWrap: "wrap", justifyContent: "center" }}>
            {[
              { step: "1", icon: "📝", title: "Répondez au questionnaire", desc: "30 questions adaptatives sur votre personnalité, vos intérêts et vos compétences" },
              { step: "2", icon: "🔬", title: "Analyse algorithmique", desc: "Notre moteur multi-dimensionnel analyse votre profil sur 8 dimensions clés" },
              { step: "3", icon: "🎯", title: "Découvrez vos métiers", desc: "Recevez vos recommandations personnalisées avec scores de compatibilité" },
            ].map((item) => (
              <div key={item.step} style={{ textAlign: "center", maxWidth: 280, flex: "1 1 250px" }}>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "linear-gradient(135deg,#7c3aed,#a855f7)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem", fontSize: "1.5rem" }}>
                  {item.icon}
                </div>
                <div style={{ background: "linear-gradient(135deg,#7c3aed,#a855f7)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontWeight: 800, fontSize: "0.875rem", marginBottom: "0.5rem" }}>
                  ÉTAPE {item.step}
                </div>
                <h3 style={{ margin: "0 0 0.5rem" }}>{item.title}</h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.6 }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding: "5rem 1.5rem", maxWidth: 1200, margin: "0 auto" }}>
        <h2 style={{ textAlign: "center", fontSize: "2rem", fontWeight: 800, marginBottom: "3rem" }}>Ils ont trouvé leur voie</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.5rem" }}>
          {testimonials.map((t) => (
            <div key={t.name} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{t.name}</div>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{t.country}</div>
                </div>
                <div style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--purple)" }}>{t.score}%</div>
              </div>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.6, margin: 0 }}>"{t.text}"</p>
              <div style={{ marginTop: "0.75rem" }}>{"⭐⭐⭐⭐⭐"}</div>
            </div>
          ))}
        </div>
      </section>

      <section style={{ padding: "5rem 1.5rem", textAlign: "center", background: "radial-gradient(ellipse at center, rgba(124,58,237,0.2) 0%, transparent 70%)" }}>
        <h2 style={{ fontSize: "2.5rem", fontWeight: 900, marginBottom: "1rem" }}>Prêt à découvrir votre voie ?</h2>
        <p style={{ color: "var(--text-secondary)", fontSize: "1.1rem", marginBottom: "2rem" }}>Gratuit, sans inscription requise. Résultats en 15 minutes.</p>
        <button className="btn-primary pulse-glow" style={{ fontSize: "1.15rem", padding: "1rem 2.5rem" }} onClick={() => navigate("/quiz")}>
          🚀 Commencer maintenant — Gratuit
        </button>
      </section>

      <footer style={{ padding: "2rem 1.5rem", borderTop: "1px solid var(--border)", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
          <img src="/logo.png" alt="VoiePro" style={{ height: 24 }} />
          <span style={{ fontWeight: 700 }}>VoiePro AI</span>
        </div>
        <p style={{ margin: 0 }}>© 2026 VoiePro AI — Orientation professionnelle intelligente</p>
      </footer>
    </div>
  );
}
