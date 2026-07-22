import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";

export function Navbar() {
  const [, navigate] = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  function go(path: string) {
    navigate(path);
    setMenuOpen(false);
  }

  return (
    <>
      <style>{`
        .navbar-desktop-links { display: flex; align-items: center; gap: 1.5rem; }
        .navbar-mobile-controls { display: none; align-items: center; gap: 0.25rem; }
        .navbar-hamburger { background: none; border: none; cursor: pointer; padding: 6px; border-radius: 8px; color: var(--text-primary); width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; }
        .navbar-mobile-menu {
          display: none;
          position: fixed; inset: 0; z-index: 39;
          background: rgba(0,0,0,0.5);
          backdrop-filter: blur(2px);
        }
        .navbar-mobile-menu.open { display: block; }
        .navbar-mobile-panel {
          position: absolute; top: 64px; left: 0; right: 0;
          background: var(--bg-secondary);
          border-bottom: 1px solid var(--border);
          padding: 1rem 1.5rem 1.5rem;
          display: flex; flex-direction: column; gap: 0.25rem;
        }
        .navbar-mobile-item {
          display: flex; align-items: center; gap: 0.75rem;
          padding: 0.875rem 1rem;
          border-radius: 0.75rem;
          font-weight: 500; font-size: 1rem;
          color: var(--text-primary);
          cursor: pointer;
          border: none; background: none; width: 100%; text-align: left;
          transition: background 0.15s;
        }
        .navbar-mobile-item:hover, .navbar-mobile-item:active { background: var(--bg-primary); }
        .navbar-mobile-divider { height: 1px; background: var(--border); margin: 0.5rem 0; }
        .navbar-logo-text { font-weight: 800; font-size: 1.2rem; color: var(--text-primary); white-space: nowrap; }

        @media (max-width: 640px) {
          .navbar-desktop-links { display: none; }
          .navbar-mobile-controls { display: flex; }
          .navbar-logo-text { font-size: 1.1rem; }
        }
      `}</style>

      <nav
        style={{
          position: "sticky",
          top: 0,
          zIndex: 40,
          background: "var(--bg-secondary)",
          borderBottom: "1px solid var(--border)",
          padding: "0 1rem",
        }}
      >
        <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: 64, gap: "0.5rem" }}>

          {/* Logo */}
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", flexShrink: 0 }}
            onClick={() => go("/")}
          >
            <img src="/logo.png" alt="VoiePro" style={{ height: 32, width: 32, objectFit: "contain", flexShrink: 0 }} />
            <span className="navbar-logo-text">VoiePro AI</span>
          </div>

          {/* Desktop nav */}
          <div className="navbar-desktop-links">
            <span className="nav-link" onClick={() => go("/quiz")}>Test</span>
            <span className="nav-link" onClick={() => go("/pricing")}>Tarifs</span>
            {user && <span className="nav-link" onClick={() => go("/dashboard")}>Dashboard</span>}

            <button
              onClick={toggleTheme}
              style={{ background: "var(--border)", border: "none", borderRadius: "50%", width: 36, height: 36, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1rem", flexShrink: 0 }}
              title={theme === "dark" ? "Mode clair" : "Mode sombre"}
            >
              {theme === "dark" ? "☀️" : "🌙"}
            </button>

            {user ? (
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover" }} />
                ) : (
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--blue)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 700, fontSize: "0.875rem", flexShrink: 0 }}>
                    {(user.displayName ?? user.email ?? "U")[0].toUpperCase()}
                  </div>
                )}
                <button className="btn-secondary" style={{ padding: "0.375rem 0.875rem", fontSize: "0.875rem" }} onClick={logout}>
                  Déconnexion
                </button>
              </div>
            ) : (
              <button className="btn-primary" style={{ padding: "0.5rem 1.25rem", fontSize: "0.875rem" }} onClick={() => go("/login")}>
                Se connecter
              </button>
            )}
          </div>

          {/* Mobile: theme toggle + hamburger */}
          <div className="navbar-mobile-controls">
            <button
              onClick={toggleTheme}
              style={{ background: "var(--border)", border: "none", borderRadius: "50%", width: 34, height: 34, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.95rem" }}
              title={theme === "dark" ? "Mode clair" : "Mode sombre"}
            >
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
            <button
              className="navbar-hamburger"
              style={{ borderRadius: 8, background: menuOpen ? "var(--bg-primary)" : "transparent" }}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Menu"
            >
              {menuOpen ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile dropdown overlay */}
      <div ref={menuRef} className={`navbar-mobile-menu${menuOpen ? " open" : ""}`} onClick={(e) => { if (e.target === e.currentTarget) setMenuOpen(false); }}>
        <div className="navbar-mobile-panel">

          <button className="navbar-mobile-item" onClick={() => go("/quiz")}>
            <span style={{ fontSize: "1.2rem" }}>🎯</span> Faire le test
          </button>
          <button className="navbar-mobile-item" onClick={() => go("/pricing")}>
            <span style={{ fontSize: "1.2rem" }}>💎</span> Tarifs
          </button>
          {user && (
            <button className="navbar-mobile-item" onClick={() => go("/dashboard")}>
              <span style={{ fontSize: "1.2rem" }}>📊</span> Dashboard
            </button>
          )}

          <div className="navbar-mobile-divider" />

          {user ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.75rem 1rem" }}>
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" style={{ width: 38, height: 38, borderRadius: "50%", objectFit: "cover" }} />
                ) : (
                  <div style={{ width: 38, height: 38, borderRadius: "50%", background: "var(--blue)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 700 }}>
                    {(user.displayName ?? user.email ?? "U")[0].toUpperCase()}
                  </div>
                )}
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>{user.displayName ?? user.email?.split("@")[0]}</div>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{user.email}</div>
                </div>
              </div>
              <button
                className="navbar-mobile-item"
                style={{ color: "#ef4444" }}
                onClick={() => { logout(); setMenuOpen(false); }}
              >
                <span style={{ fontSize: "1.2rem" }}>🚪</span> Se déconnecter
              </button>
            </>
          ) : (
            <button
              className="btn-primary"
              style={{ width: "100%", justifyContent: "center", marginTop: "0.25rem" }}
              onClick={() => go("/login")}
            >
              Se connecter
            </button>
          )}
        </div>
      </div>
    </>
  );
}
