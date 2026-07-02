import { useLocation } from "wouter";

export function Footer() {
  const [, navigate] = useLocation();
  const year = new Date().getFullYear();

  return (
    <footer style={{
      borderTop: "1px solid var(--border)",
      background: "var(--bg-secondary)",
      padding: "2rem 1.5rem",
      marginTop: "auto",
    }}>
      <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>VoiePro AI</span>
          <span style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}>— Orientation professionnelle algorithmique</span>
        </div>

        <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", justifyContent: "center" }}>
          <button
            onClick={() => navigate("/cgu")}
            style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: "0.8rem", padding: 0, textDecoration: "underline" }}
          >
            Conditions Générales d'Utilisation
          </button>
          <button
            onClick={() => navigate("/confidentialite")}
            style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: "0.8rem", padding: 0, textDecoration: "underline" }}
          >
            Politique de Confidentialité
          </button>
          <a
            href="mailto:genesissaas1@gmail.com"
            style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}
          >
            Contact
          </a>
        </div>

        <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.75rem" }}>
          © {year} VoiePro AI. Tous droits réservés.
        </p>
      </div>
    </footer>
  );
}
