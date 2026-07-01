interface Props {
  score: number;
  label: string;
  size?: number;
}

export function ConfidenceScore({ score, label, size = 140 }: Props) {
  const radius = (size - 24) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = circumference - (circumference * score) / 100;

  const color = score >= 80 ? "#22c55e" : score >= 60 ? "var(--blue)" : score >= 40 ? "#f97316" : "#ef4444";
  const emoji = score >= 80 ? "🎯" : score >= 60 ? "✅" : score >= 40 ? "⚡" : "📊";

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem" }}>
      <div style={{ position: "relative", width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--border)" strokeWidth={10} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={10}
            strokeDasharray={circumference}
            strokeDashoffset={filled}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 1.2s ease-in-out" }}
          />
        </svg>
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.125rem",
          }}
        >
          <span style={{ fontSize: "1.5rem" }}>{emoji}</span>
          <span style={{ fontWeight: 800, fontSize: "1.25rem", color }}>{score}%</span>
        </div>
      </div>
      <span style={{ fontSize: "0.875rem", color: "var(--text-secondary)", fontWeight: 600 }}>{label}</span>
      <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Score de fiabilité</span>
    </div>
  );
}
