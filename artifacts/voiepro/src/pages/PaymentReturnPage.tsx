import { useEffect, useState, useCallback } from "react";
import { useLocation } from "wouter";
import { api } from "@/lib/api";

type Status = "checking" | "success" | "error" | "pending";

export default function PaymentReturnPage({ type }: { type: "success" | "error" }) {
  const [status, setStatus] = useState<Status>("checking");
  const [planId, setPlanId] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(4);
  const [, navigate] = useLocation();

  const goToContent = useCallback((sid: string | null, pid: string) => {
    localStorage.removeItem("mobilemoney_payment_context");
    if (sid) {
      navigate(`/results/${sid}`);
    } else {
      navigate("/dashboard");
    }
  }, [navigate]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    const stored = localStorage.getItem("mobilemoney_payment_context");

    let context: { uid: string; planId: string; sessionId?: string; reference: string } | null = null;
    if (stored) {
      try { context = JSON.parse(stored); } catch { /* empty */ }
    }

    if (type === "error") {
      localStorage.removeItem("mobilemoney_payment_context");
      setStatus("error");
      return;
    }

    const reference = ref ?? context?.reference;
    if (!reference) { setStatus("pending"); return; }

    if (context?.planId) setPlanId(context.planId);
    if (context?.sessionId) setSessionId(context.sessionId ?? null);

    api.get<{ paid: boolean; planId: string; sessionId?: string | null }>(`/payments/geniuspay/status/${reference}`)
      .then((data) => {
        if (data.paid) {
          const sid = data.sessionId ?? context?.sessionId ?? null;
          const pid = data.planId ?? context?.planId ?? "";
          setPlanId(pid);
          setSessionId(sid);
          setStatus("success");
        } else {
          setStatus("pending");
        }
      })
      .catch(() => setStatus("pending"));
  }, [type]);

  // Auto-redirect countdown after success
  useEffect(() => {
    if (status !== "success") return;
    if (countdown <= 0) {
      goToContent(sessionId, planId);
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [status, countdown, sessionId, planId, goToContent]);

  if (status === "checking") {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div>
          <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>⏳</div>
          <h2 style={{ color: "var(--text-primary)" }}>Vérification du paiement…</h2>
          <p style={{ color: "var(--text-secondary)" }}>Merci de patienter</p>
        </div>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div style={{ maxWidth: 480, padding: "2rem" }}>
          <div style={{ fontSize: "4rem", marginBottom: "1rem" }}>🎉</div>
          <h1 style={{ color: "#22c55e", marginBottom: "0.75rem" }}>Paiement confirmé !</h1>
          <p style={{ color: "var(--text-secondary)", marginBottom: "0.5rem", lineHeight: 1.6 }}>
            Votre {planId ? `Pack ${planId.charAt(0).toUpperCase() + planId.slice(1)}` : "abonnement"} est maintenant actif.
            Vos nouvelles fonctionnalités sont débloquées.
          </p>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginBottom: "1.75rem" }}>
            Redirection automatique dans <strong style={{ color: "var(--blue)" }}>{countdown}s</strong>…
          </p>
          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button className="btn-primary" onClick={() => goToContent(sessionId, planId)}>
              Accéder maintenant →
            </button>
            <button className="btn-secondary" onClick={() => { localStorage.removeItem("mobilemoney_payment_context"); navigate("/dashboard"); }}>
              Mon Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div style={{ maxWidth: 480, padding: "2rem" }}>
          <div style={{ fontSize: "3.5rem", marginBottom: "1rem" }}>📱</div>
          <h1 style={{ color: "var(--text-primary)", marginBottom: "0.75rem" }}>Paiement en attente</h1>
          <p style={{ color: "var(--text-secondary)", marginBottom: "2rem", lineHeight: 1.6 }}>
            Si vous avez validé le paiement sur votre téléphone, cliquez sur "Vérifier" pour activer vos accès.
            Cela peut prendre quelques instants.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button className="btn-primary" onClick={() => { setStatus("checking"); window.location.reload(); }}>
              🔄 Vérifier le paiement
            </button>
            <button className="btn-secondary" onClick={() => navigate("/dashboard")}>
              Aller au Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
      <div style={{ maxWidth: 480, padding: "2rem" }}>
        <div style={{ fontSize: "3.5rem", marginBottom: "1rem" }}>❌</div>
        <h1 style={{ color: "#ef4444", marginBottom: "0.75rem" }}>Paiement annulé</h1>
        <p style={{ color: "var(--text-secondary)", marginBottom: "2rem", lineHeight: 1.6 }}>
          Le paiement n'a pas abouti. Vous pouvez réessayer en sélectionnant un pack.
        </p>
        <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
          <button className="btn-primary" onClick={() => navigate("/pricing")}>
            Voir les packs
          </button>
          <button className="btn-secondary" onClick={() => navigate("/")}>
            Accueil
          </button>
        </div>
      </div>
    </div>
  );
}
