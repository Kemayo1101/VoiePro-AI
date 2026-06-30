import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { ConfidenceScore } from "@/components/ConfidenceScore";

interface HistoryItem {
  sessionId: string;
  createdAt: string;
  mode: string;
  topCareers: Array<{ metier: string; score: number; secteur: string }>;
  confidenceScore: number;
  unlockedPlan: string | null;
}

interface Subscription {
  uid: string;
  planId: string;
  status: string;
  purchasedAt: string | null;
}

const MODE_LABELS: Record<string, string> = {
  standard: "📋 Standard",
  intelligent: "🧠 Intelligent",
  hybrid: "✍️ Hybride",
};

const PLAN_LABELS: Record<string, { label: string; color: string }> = {
  free: { label: "Gratuit", color: "#94a3b8" },
  metiers: { label: "Pack Métiers", color: "#f97316" },
  formations: { label: "Pack Formations", color: "#a855f7" },
  premium: { label: "Pack Premium", color: "#f59e0b" },
};

export default function DashboardPage() {
  const [, navigate] = useLocation();
  const { user, logout } = useAuth();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { navigate("/login"); return; }
    const load = async () => {
      try {
        const [hist, sub] = await Promise.all([
          api.get<HistoryItem[]>(`/results/history/${user.uid}`),
          api.get<Subscription>(`/payments/subscription/${user.uid}`),
        ]);
        setHistory(hist.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
        setSubscription(sub);
      } catch { }
      setLoading(false);
    };
    load();
  }, [user]);

  if (!user) return null;

  const planInfo = PLAN_LABELS[subscription?.planId ?? "free"];

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "2rem 1rem" }}>
      <div className="animate-slide-up" style={{ marginBottom: "2.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
            {user.photoURL ? (
              <img src={user.photoURL} alt="Avatar" style={{ width: 56, height: 56, borderRadius: "50%", objectFit: "cover" }} />
            ) : (
              <div style={{ width: 56, height: 56, borderRadius: "50%", background: "linear-gradient(135deg,#7c3aed,#a855f7)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 800, fontSize: "1.25rem" }}>
                {(user.displayName ?? user.email ?? "U")[0].toUpperCase()}
              </div>
            )}
            <div>
              <h1 style={{ margin: 0, fontSize: "1.5rem", fontWeight: 800 }}>
                Bonjour, {user.displayName?.split(" ")[0] ?? "Utilisateur"} 👋
              </h1>
              <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.875rem" }}>{user.email}</p>
            </div>
          </div>
          <button className="btn-primary" onClick={() => navigate("/quiz")}>
            ✨ Nouveau test
          </button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        <div className="card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--purple)" }}>{history.length}</div>
          <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>Tests effectués</div>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: "1.25rem", fontWeight: 800, color: planInfo.color }}>{planInfo.label}</div>
          <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>Plan actif</div>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "#22c55e" }}>
            {history.length > 0 ? Math.max(...history.map((h) => h.confidenceScore)) : 0}%
          </div>
          <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>Meilleur score</div>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: "1.125rem", fontWeight: 800, color: "var(--text-primary)" }}>
            {history[0]?.topCareers[0]?.metier?.split(" ").slice(0, 2).join(" ") ?? "—"}
          </div>
          <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>Dernier #1</div>
        </div>
      </div>

      {subscription?.planId === "free" && (
        <div style={{ background: "linear-gradient(135deg,rgba(124,58,237,0.1),rgba(168,85,247,0.05))", border: "1px solid rgba(168,85,247,0.3)", borderRadius: "1rem", padding: "1.5rem", marginBottom: "2rem", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <h3 style={{ margin: "0 0 0.25rem", fontWeight: 700 }}>🚀 Passez à Premium</h3>
            <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.875rem" }}>Débloquez tous vos métiers, formations et rapports PDF</p>
          </div>
          <button className="btn-primary" onClick={() => navigate("/pricing")}>Voir les offres</button>
        </div>
      )}

      <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "1rem" }}>📋 Historique de vos tests</h2>

      {loading ? (
        <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>
          <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>⏳</div>
          Chargement...
        </div>
      ) : history.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
          <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🎯</div>
          <h3 style={{ margin: "0 0 0.5rem" }}>Aucun test pour l'instant</h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: "1.25rem" }}>Faites votre premier test d'orientation pour voir vos résultats ici</p>
          <button className="btn-primary" onClick={() => navigate("/quiz")}>Commencer maintenant</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {history.map((item, i) => (
            <div key={item.sessionId} className="card" style={{ cursor: "pointer" }} onClick={() => navigate(`/results/${item.sessionId}`)}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
                    <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>Test #{history.length - i}</span>
                    <span className="badge badge-purple" style={{ fontSize: "0.7rem" }}>{MODE_LABELS[item.mode] ?? item.mode}</span>
                    {item.unlockedPlan && item.unlockedPlan !== "free" && (
                      <span className="badge badge-orange" style={{ fontSize: "0.7rem" }}>🔓 {PLAN_LABELS[item.unlockedPlan]?.label}</span>
                    )}
                  </div>
                  <p style={{ margin: "0 0 0.5rem", color: "var(--text-secondary)", fontSize: "0.8rem" }}>
                    {new Date(item.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                    {item.topCareers.slice(0, 3).map((c) => (
                      <span key={c.metier} style={{ fontSize: "0.8rem", padding: "0.2rem 0.6rem", background: "rgba(168,85,247,0.1)", borderRadius: "9999px", color: "var(--purple)" }}>
                        {c.metier} ({c.score}%)
                      </span>
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                  <ConfidenceScore score={item.confidenceScore} label="" size={70} />
                  <span style={{ color: "var(--purple)", fontSize: "1.25rem" }}>→</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
