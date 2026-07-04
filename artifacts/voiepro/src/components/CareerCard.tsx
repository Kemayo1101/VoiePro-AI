import { useLocation } from "wouter";

interface CareerMatch {
  id: string;
  metier: string;
  secteur: string;
  description?: string | null;
  score: number;
  compatibilite: string;
  tendance?: string | null;
  salaireMoyen?: string | null;
  tauxEmploi?: number | null;
}

interface Props {
  career: CareerMatch;
  rank: number;
  locked?: boolean;
  plan?: string;
  sessionId?: string;
}

export function CareerCard({ career, rank, locked = false, plan, sessionId }: Props) {
  const [, navigate] = useLocation();

  const scoreColor = career.score >= 80 ? "#22c55e" : career.score >= 60 ? "var(--blue)" : "#f97316";
  const tendanceBadge = career.tendance?.includes("forte") ? "badge-green" :
    career.tendance?.includes("stable") ? "badge-purple" : "badge-orange";

  const handleClick = () => {
    if (locked) return;
    const params = new URLSearchParams();
    if (plan) params.set("plan", plan);
    if (sessionId) params.set("session", sessionId);
    const qs = params.toString();
    navigate(`/careers/${career.id}${qs ? `?${qs}` : ""}`);
  };

  return (
    <div
      className="card"
      style={{
        position: "relative",
        overflow: "hidden",
        cursor: locked ? "default" : "pointer",
        filter: locked ? "blur(5px)" : "none",
        userSelect: locked ? "none" : "auto",
        transition: "transform 0.15s, box-shadow 0.15s",
      }}
      onClick={handleClick}
      onMouseEnter={(e) => { if (!locked) (e.currentTarget as HTMLDivElement).style.transform = "translateY(-2px)"; }}
      onMouseLeave={(e) => { if (!locked) (e.currentTarget as HTMLDivElement).style.transform = ""; }}
    >
      {rank <= 3 && (
        <div style={{
          position: "absolute", top: 0, right: 0,
          background: rank === 1 ? "#f59e0b" : rank === 2 ? "#94a3b8" : "#b45309",
          color: "white", fontSize: "0.7rem", fontWeight: 800,
          padding: "0.25rem 0.75rem", borderBottomLeftRadius: "0.5rem",
        }}>
          #{rank} {rank === 1 ? "🥇" : rank === 2 ? "🥈" : "🥉"}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", marginBottom: "0.75rem" }}>
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "var(--text-primary)" }}>
            {career.metier}
          </h3>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
            {career.secteur}
          </p>
        </div>
        <div style={{ textAlign: "center", flexShrink: 0 }}>
          <div style={{ fontSize: "1.5rem", fontWeight: 800, color: scoreColor }}>{career.score}%</div>
          <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>{career.compatibilite}</div>
        </div>
      </div>

      {career.description && (
        <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", margin: "0 0 0.75rem", lineHeight: 1.5 }}>
          {career.description.slice(0, 120)}...
        </p>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
        {career.tendance && (
          <span className={`badge ${tendanceBadge}`}>{career.tendance}</span>
        )}
        {career.tauxEmploi && (
          <span className="badge badge-green">🎯 {career.tauxEmploi}% emploi</span>
        )}
        {career.salaireMoyen && (
          <span className="badge badge-purple">💰 {(() => {
            const matches = career.salaireMoyen.match(/\d[\d\s]*/g);
            if (!matches) return career.salaireMoyen;
            const nums = matches.map((m: string) => parseInt(m.replace(/\s/g, ""), 10)).filter((n: number) => !isNaN(n) && n > 1000);
            if (nums.length === 0) return career.salaireMoyen;
            const eur = nums.map((n: number) => Math.round(n / 655.957).toLocaleString("fr-FR")).join(" – ") + " €";
            return eur;
          })()}</span>
        )}
        {!locked && (
          <span style={{ marginLeft: "auto", fontSize: "0.8rem", color: "var(--blue)", fontWeight: 600 }}>
            Voir détails →
          </span>
        )}
      </div>
    </div>
  );
}
