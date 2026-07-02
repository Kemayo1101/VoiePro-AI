import { useState, useEffect, useRef } from "react";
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
  country?: string;
  onClose: () => void;
  onSuccess: (planId: string) => void;
}

type Step = "confirm" | "paypal" | "processing" | "success";

const PAYPAL_CLIENT_ID = (import.meta.env.VITE_PAYPAL_CLIENT_ID as string) || "ARiroUT4U1T8WPL4mr__LGLbWLmhlyxcTrPN7lEaATDXY446GOEnHUdPDlJDn1GPyxk6HRdV2LgwLN5c";

export function PaymentModal({ plan, uid, sessionId, country, onClose, onSuccess }: Props) {
  const [step, setStep] = useState<Step>("confirm");
  const [error, setError] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonsRendered = useRef(false);

  useEffect(() => {
    if (step !== "paypal") return;
    if (buttonsRendered.current) return;

    const existingScript = document.getElementById("paypal-sdk-script");
    if (existingScript) {
      renderButtons();
      return;
    }

    const script = document.createElement("script");
    script.id = "paypal-sdk-script";
    script.src = `https://www.paypal.com/sdk/js?client-id=${PAYPAL_CLIENT_ID}&currency=EUR&components=buttons&enable-funding=card`;
    script.async = true;
    script.onload = renderButtons;
    script.onerror = () => setError("Impossible de charger PayPal. Vérifiez votre connexion.");
    document.head.appendChild(script);
  }, [step]);

  function renderButtons() {
    const paypal = (window as { paypal?: { Buttons: (opts: unknown) => { render: (sel: string) => void } } }).paypal;
    if (!paypal || !containerRef.current || buttonsRendered.current) return;
    buttonsRendered.current = true;

    paypal.Buttons({
      style: { layout: "vertical", color: "blue", shape: "rect", label: "pay" },

      createOrder: async () => {
        try {
          const { orderId } = await api.post<{ orderId: string }>("/payments/paypal/create-order", {
            uid,
            planId: plan.id,
            sessionId: sessionId ?? null,
            country: country ?? null,
          });
          return orderId;
        } catch {
          setError("Erreur lors de la création de la commande PayPal.");
          throw new Error("create-order failed");
        }
      },

      onApprove: async (data: { orderID: string }) => {
        try {
          buttonsRendered.current = false;
          setStep("processing");
          await api.post("/payments/paypal/capture-order", {
            orderId: data.orderID,
            uid,
            planId: plan.id,
            sessionId: sessionId ?? null,
          });
          setStep("success");
          setTimeout(() => onSuccess(plan.id), 1800);
        } catch {
          setError("Erreur lors de la confirmation. Contactez le support.");
          setStep("paypal");
        }
      },

      onError: () => {
        setError("Une erreur est survenue avec PayPal. Réessayez.");
      },

      onCancel: () => {
        buttonsRendered.current = false;
        setStep("confirm");
      },
    }).render("#paypal-button-container");
  }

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

            <div style={{ background: "rgba(29,78,216,0.06)", borderRadius: "0.75rem", padding: "1rem", marginBottom: "1.5rem" }}>
              <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--blue)", textAlign: "center" }}>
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

            <div style={{ background: "var(--bg-primary)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "0.75rem", marginBottom: "1.25rem", fontSize: "0.8rem", color: "var(--text-secondary)", textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.4rem" }}>
              <span>🔒</span> Paiement 100 % sécurisé via PayPal — carte bancaire acceptée
            </div>

            {error && <p style={{ color: "#ef4444", fontSize: "0.875rem", marginBottom: "1rem" }}>{error}</p>}

            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button className="btn-secondary" style={{ flex: 1 }} onClick={onClose}>Annuler</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={() => { setError(""); setStep("paypal"); }}>
                Payer {plan.priceDisplay}
              </button>
            </div>
          </>
        )}

        {step === "paypal" && (
          <>
            <div style={{ textAlign: "center", marginBottom: "1.25rem" }}>
              <h2 style={{ margin: 0, color: "var(--text-primary)", fontSize: "1.25rem" }}>Paiement sécurisé</h2>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.75rem", background: "var(--bg-primary)", borderRadius: "0.5rem", padding: "0.75rem 1rem", border: "1px solid var(--border)" }}>
                <span style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>{plan.name}</span>
                <strong style={{ color: "var(--blue)" }}>{plan.priceDisplay}</strong>
              </div>
            </div>

            {error && <p style={{ color: "#ef4444", fontSize: "0.875rem", marginBottom: "1rem", textAlign: "center" }}>{error}</p>}

            <div id="paypal-button-container" ref={containerRef} style={{ minHeight: 80 }} />

            <p style={{ textAlign: "center", color: "var(--text-secondary)", fontSize: "0.75rem", marginTop: "1rem" }}>
              Carte bancaire, PayPal, ou autres méthodes selon votre pays
            </p>

            <button
              className="btn-secondary"
              style={{ width: "100%", marginTop: "0.5rem", fontSize: "0.875rem" }}
              onClick={() => { buttonsRendered.current = false; setStep("confirm"); }}
            >
              ← Retour
            </button>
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
