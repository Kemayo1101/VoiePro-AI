import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { api } from "@/lib/api";

type Status = "checking" | "success" | "error" | "pending";

export default function PaymentReturnPage({ type }: { type: "success" | "error" }) {
  const [status, setStatus] = useState<Status>("checking");
  const [planId, setPlanId] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [, navigate] = useLocation();

  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    const stored = localStorage.getItem("mobilemoney_payment_context");

    if (!ref && !stored) {
      setStatus(type === "error" ? "error" : "pending");
      return;
    }

    let context: { uid: string; planId: string; sessionId?: string; reference: string } | null = null;
    if (stored) {
      try { context = JSON.parse(stored); } catch { /* empty */ }
    }

    if (type === "error") {
      localStorage.removeItem("mobilemoney_payment_context");
      setStatus("error");
      return;
    }

    // Check status from backend
    const reference = ref ?? context?.reference;
    if (!reference) { setStatus("pending"); return; }

    if (context?.planId) setPlanId(context.planId);
    if (context?.sessionId) setSessionId(context.sessionId ?? null);

    api.get<{ paid: boolean; planId: string }>(`/payments/geniuspay/status/${reference}`)
      .then((data) => {
        if (data.paid) {
          setPlanId(data.planId);
          localStorage.removeItem("mobilemoney_payment_context");
          setStatus("success");
        } else {
          setStatus("pending");
        }
      })
      .catch(() => setStatus("pending"));
  }, [type]);

  const handleContinue = () => {
    if (sessionId) {
      navigate(`/results/${sessionId}`);
    } else {
      navigate("/dashboard");
    }
  };

  if (status === "checking") {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div>
          <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>⏳</div>
          <h2 style={{ color: "var(--text-primary)" }}>Vérification du paiement...</h2>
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
          <p style={{ color: "var(--text-secondary)", marginBottom: "2rem", lineHeight: 1.6 }}>
            Votre {planId ? `Pack ${planId.charAt(0).toUpperCase() + planId.slice(1)}` : "abonnement"} est maintenant actif.
            Vos nouvelles fonctionnalités sont débloquées.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button className="btn-primary" onClick={handleContinue}>
              Voir mes résultats →
            </button>
            <button className="btn-secondary" onClick={() => navigate("/dashboard")}>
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
          <h1 style={{ color: "var(--text-primary)", marginBottom: "0.75rem" }}>Paiement en cours</h1>
          <p style={{ color: "var(--text-secondary)", marginBottom: "2rem", lineHeight: 1.6 }}>
            Votre paiement est en cours de traitement. Si vous avez déjà validé sur votre téléphone,
            vos accès seront activés sous quelques secondes.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button className="btn-primary" onClick={() => window.location.reload()}>
              🔄 Vérifier à nouveau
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
