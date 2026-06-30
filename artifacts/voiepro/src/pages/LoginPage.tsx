import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";

type Mode = "login" | "signup";

export default function LoginPage() {
  const [, navigate] = useLocation();
  const { signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGoogle = async () => {
    setLoading(true);
    setError("");
    try {
      await signInWithGoogle();
      navigate("/dashboard");
    } catch (e: unknown) {
      setError((e as Error).message ?? "Erreur Google");
    } finally {
      setLoading(false);
    }
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (mode === "login") {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password, name);
      }
      navigate("/dashboard");
    } catch (e: unknown) {
      const msg = (e as { code?: string; message?: string }).code ?? (e as Error).message ?? "Erreur";
      if (msg.includes("user-not-found") || msg.includes("wrong-password")) {
        setError("Email ou mot de passe incorrect");
      } else if (msg.includes("email-already-in-use")) {
        setError("Cet email est déjà utilisé");
      } else if (msg.includes("weak-password")) {
        setError("Mot de passe trop faible (min. 6 caractères)");
      } else {
        setError("Erreur de connexion. Vérifiez vos identifiants.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "90vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem 1rem" }}>
      <div style={{ width: "100%", maxWidth: 440 }}>
        <div style={{ textAlign: "center", marginBottom: "2.5rem" }}>
          <img src="/logo.png" alt="VoiePro" style={{ height: 60, marginBottom: "1rem" }} />
          <h1 style={{ margin: 0, fontSize: "1.75rem", fontWeight: 800 }}>
            {mode === "login" ? "Bon retour !" : "Créer un compte"}
          </h1>
          <p style={{ color: "var(--text-secondary)", marginTop: "0.5rem" }}>
            {mode === "login" ? "Connectez-vous pour accéder à votre tableau de bord" : "Rejoignez VoiePro AI aujourd'hui"}
          </p>
        </div>

        <div className="card">
          <button
            onClick={handleGoogle}
            disabled={loading}
            style={{ width: "100%", padding: "0.875rem", border: "1px solid var(--border)", borderRadius: "0.75rem", background: "var(--card-bg)", color: "var(--text-primary)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.75rem", fontWeight: 600, fontSize: "1rem", marginBottom: "1.5rem", transition: "all 0.2s" }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continuer avec Google
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.5rem" }}>
            <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
            <span style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>ou</span>
            <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
          </div>

          <form onSubmit={handleEmail} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {mode === "signup" && (
              <div>
                <label style={{ display: "block", marginBottom: "0.4rem", fontSize: "0.875rem", fontWeight: 600 }}>Nom complet</label>
                <input type="text" placeholder="Prénom Nom" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
            )}
            <div>
              <label style={{ display: "block", marginBottom: "0.4rem", fontSize: "0.875rem", fontWeight: 600 }}>Email</label>
              <input type="email" placeholder="vous@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label style={{ display: "block", marginBottom: "0.4rem", fontSize: "0.875rem", fontWeight: 600 }}>Mot de passe</label>
              <input type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
            </div>

            {error && (
              <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "0.5rem", padding: "0.75rem", color: "#ef4444", fontSize: "0.875rem" }}>
                {error}
              </div>
            )}

            <button type="submit" className="btn-primary" disabled={loading} style={{ justifyContent: "center" }}>
              {loading ? "Chargement..." : mode === "login" ? "Se connecter" : "Créer mon compte"}
            </button>
          </form>

          <div style={{ textAlign: "center", marginTop: "1.25rem" }}>
            <span style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              {mode === "login" ? "Pas encore de compte ? " : "Déjà un compte ? "}
              <button
                onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}
                style={{ background: "none", border: "none", color: "var(--purple)", fontWeight: 600, cursor: "pointer", fontSize: "0.875rem" }}
              >
                {mode === "login" ? "S'inscrire" : "Se connecter"}
              </button>
            </span>
          </div>
        </div>

        <p style={{ textAlign: "center", color: "var(--text-secondary)", fontSize: "0.8rem", marginTop: "1.5rem" }}>
          Vous pouvez aussi passer le test{" "}
          <span style={{ color: "var(--purple)", cursor: "pointer", fontWeight: 600 }} onClick={() => navigate("/quiz")}>
            sans compte
          </span>
        </p>
      </div>
    </div>
  );
}
