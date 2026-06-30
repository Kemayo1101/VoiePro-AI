import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";

export function Navbar() {
  const [, navigate] = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <nav
      style={{
        position: "sticky",
        top: 0,
        zIndex: 40,
        background: "var(--bg-secondary)",
        borderBottom: "1px solid var(--border)",
        padding: "0 1.5rem",
      }}
    >
      <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: 64 }}>
        <div
          style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}
          onClick={() => navigate("/")}
        >
          <img src="/logo.png" alt="VoiePro" style={{ height: 36, width: 36, objectFit: "contain" }} />
          <span style={{ fontWeight: 800, fontSize: "1.25rem", background: "linear-gradient(135deg,#7c3aed,#a855f7)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            VoiePro AI
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "1.5rem" }}>
          <span className="nav-link" onClick={() => navigate("/quiz")}>Test</span>
          <span className="nav-link" onClick={() => navigate("/pricing")}>Tarifs</span>
          {user && <span className="nav-link" onClick={() => navigate("/dashboard")}>Dashboard</span>}

          <button
            onClick={toggleTheme}
            style={{ background: "var(--border)", border: "none", borderRadius: "50%", width: 36, height: 36, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1rem" }}
            title={theme === "dark" ? "Mode clair" : "Mode sombre"}
          >
            {theme === "dark" ? "☀️" : "🌙"}
          </button>

          {user ? (
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover" }} />
                ) : (
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#7c3aed,#a855f7)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 700, fontSize: "0.875rem" }}>
                    {(user.displayName ?? user.email ?? "U")[0].toUpperCase()}
                  </div>
                )}
                <span style={{ fontSize: "0.875rem", color: "var(--text-secondary)", display: "none" }} className="md-show">
                  {user.displayName ?? user.email?.split("@")[0]}
                </span>
              </div>
              <button className="btn-secondary" style={{ padding: "0.375rem 0.875rem", fontSize: "0.875rem" }} onClick={logout}>
                Déconnexion
              </button>
            </div>
          ) : (
            <button className="btn-primary" style={{ padding: "0.5rem 1.25rem", fontSize: "0.875rem" }} onClick={() => navigate("/login")}>
              Se connecter
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
