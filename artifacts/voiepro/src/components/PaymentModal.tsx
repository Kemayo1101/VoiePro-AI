import { useState } from "react";
import { api } from "@/lib/api";

interface Plan {
  id: string;
  name: string;
  description: string;
  priceUsd: number;
  priceDisplay: string;
  features: string[];
}

interface Props {
  plan: Plan;
  uid: string;
  sessionId?: string;
  onClose: () => void;
  onSuccess: (planId: string) => void;
}

type Step = "confirm" | "jeko" | "processing" | "success";

export function PaymentModal({ plan, uid, sessionId, onClose, onSuccess }: Props) {
  const [step, setStep] = useState<Step>("confirm");
  const [checkoutId, setCheckoutId] = useState("");
  const [error, setError] = useState("");

  const startCheckout = async () => {
    try {
      setStep("processing");
      const { checkoutId: cid } = await api.post<{ checkoutId: string }>("/payments/checkout", {
        uid,
        planId: plan.id,
        sessionId: sessionId ?? null,
      });
      setCheckoutId(cid);
      setStep("jeko");
    } catch (e) {
      setError("Erreur lors de l'initialisation du paiement");
      setStep("confirm");
    }
  };

  const confirmPayment = async () => {
    try {
      setStep("processing");
      await api.post("/payments/confirm", {
        checkoutId,
        uid,
        sessionId: sessionId ?? null,
      });
      setStep("success");
      setTimeout(() => onSuccess(plan.id), 1500);
    } catch (e) {
      setError("Erreur lors de la confirmation");
      setStep("jeko");
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box animate-slide-up">
        {step === "confirm" && (
          <>
            <div style={{ textAlign: "center", marginBottom: "1.5rem" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>🛒</div>
              <h2 style={{ margin: 0, color: "var(--text-primary)" }}>{plan.name}</h2>
              <p style={{ color: "var(--text-secondary)", marginTop: "0.5rem" }}>{plan.description}</p>
            </div>

            <div style={{ background: "rgba(168,85,247,0.08)", borderRadius: "0.75rem", padding: "1rem", marginBottom: "1.5rem" }}>
              <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--purple)", textAlign: "center" }}>
                {plan.priceDisplay}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", marginTop: "1rem" }}>
                {plan.features.map((f) => (
                  <div key={f} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                    <span style={{ color: "#22c55e" }}>✓</span> {f}
                  </div>
                ))}
              </div>
            </div>

            {error && <p style={{ color: "#ef4444", fontSize: "0.875rem", marginBottom: "1rem" }}>{error}</p>}

            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button className="btn-secondary" style={{ flex: 1 }} onClick={onClose}>Annuler</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={startCheckout}>
                Payer {plan.priceDisplay}
              </button>
            </div>
          </>
        )}

        {step === "jeko" && (
          <>
            <div style={{ textAlign: "center", marginBottom: "1.5rem" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>💳</div>
              <h2 style={{ margin: 0, color: "var(--text-primary)" }}>Paiement Jeko</h2>
              <p style={{ color: "var(--text-secondary)", marginTop: "0.5rem" }}>
                Simulation de paiement sécurisé
              </p>
            </div>

            <div style={{ background: "var(--bg-primary)", borderRadius: "0.75rem", padding: "1.5rem", marginBottom: "1.5rem", border: "1px solid var(--border)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
                <span style={{ color: "var(--text-secondary)" }}>Pack sélectionné</span>
                <strong>{plan.name}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.5rem" }}>
                <span style={{ color: "var(--text-secondary)" }}>Total</span>
                <strong style={{ color: "var(--purple)", fontSize: "1.25rem" }}>{plan.priceDisplay}</strong>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                <input placeholder="Numéro de téléphone ou carte" readOnly defaultValue="07 07 07 07 07 (simulé)" />
                <input placeholder="Code de confirmation" readOnly defaultValue="••••••" />
              </div>

              <div style={{ background: "rgba(34,197,94,0.1)", border: "1px solid #22c55e", borderRadius: "0.5rem", padding: "0.75rem", marginTop: "1rem", fontSize: "0.85rem", color: "#22c55e" }}>
                🔒 Paiement simulé — Aucune transaction réelle
              </div>
            </div>

            {error && <p style={{ color: "#ef4444", fontSize: "0.875rem", marginBottom: "1rem" }}>{error}</p>}

            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button className="btn-secondary" style={{ flex: 1 }} onClick={() => setStep("confirm")}>Retour</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={confirmPayment}>
                Confirmer le paiement
              </button>
            </div>
          </>
        )}

        {step === "processing" && (
          <div style={{ textAlign: "center", padding: "2rem" }}>
            <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>⏳</div>
            <h3 style={{ color: "var(--text-primary)" }}>Traitement en cours...</h3>
            <p style={{ color: "var(--text-secondary)" }}>Veuillez patienter</p>
          </div>
        )}

        {step === "success" && (
          <div style={{ textAlign: "center", padding: "2rem" }}>
            <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🎉</div>
            <h3 style={{ color: "#22c55e" }}>Paiement confirmé !</h3>
            <p style={{ color: "var(--text-secondary)" }}>Votre {plan.name} est maintenant actif.</p>
          </div>
        )}
      </div>
    </div>
  );
}
