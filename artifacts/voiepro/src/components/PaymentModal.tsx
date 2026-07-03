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

type Step = "choose" | "paypal" | "geniuspay" | "geniuspay-redirect" | "processing" | "success";

const PAYPAL_CLIENT_ID =
  (import.meta.env.VITE_PAYPAL_CLIENT_ID as string) ||
  "ARiroUT4U1T8WPL4mr__LGLbWLmhlyxcTrPN7lEaATDXY446GOEnHUdPDlJDn1GPyxk6HRdV2LgwLN5c";

const MOBILE_PROVIDERS = [
  { name: "Wave", icon: "🌊" },
  { name: "Orange Money", icon: "🟠" },
  { name: "MTN Mobile Money", icon: "🟡" },
  { name: "Moov Money", icon: "🔵" },
  { name: "Carte bancaire", icon: "💳" },
];

export function PaymentModal({ plan, uid, sessionId, country, onClose, onSuccess }: Props) {
  const [step, setStep] = useState<Step>("choose");
  const [error, setError] = useState("");
  const [gpLoading, setGpLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonsRendered = useRef(false);

  /* ── PayPal SDK ── */
  useEffect(() => {
    if (step !== "paypal") return;
    if (buttonsRendered.current) return;

    const existingScript = document.getElementById("paypal-sdk-script");
    if (existingScript) { renderPayPalButtons(); return; }

    const script = document.createElement("script");
    script.id = "paypal-sdk-script";
    script.src = `https://www.paypal.com/sdk/js?client-id=${PAYPAL_CLIENT_ID}&currency=EUR&components=buttons&enable-funding=card`;
    script.async = true;
    script.onload = renderPayPalButtons;
    script.onerror = () => setError("Impossible de charger PayPal. Vérifiez votre connexion.");
    document.head.appendChild(script);
  }, [step]);

  function renderPayPalButtons() {
    const paypal = (window as { paypal?: { Buttons: (opts: unknown) => { render: (sel: string) => void } } }).paypal;
    if (!paypal || !containerRef.current || buttonsRendered.current) return;
    buttonsRendered.current = true;

    paypal.Buttons({
      style: { layout: "vertical", color: "blue", shape: "rect", label: "pay" },

      createOrder: async () => {
        try {
          const { orderId } = await api.post<{ orderId: string }>("/payments/paypal/create-order", {
            uid, planId: plan.id, sessionId: sessionId ?? null, country: country ?? null,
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
            orderId: data.orderID, uid, planId: plan.id, sessionId: sessionId ?? null,
          });
          setStep("success");
          setTimeout(() => onSuccess(plan.id), 1800);
        } catch {
          setError("Erreur lors de la confirmation. Contactez le support.");
          setStep("paypal");
        }
      },

      onError: () => setError("Une erreur est survenue avec PayPal. Réessayez."),
      onCancel: () => { buttonsRendered.current = false; setStep("choose"); },
    }).render("#paypal-button-container");
  }

  /* ── GeniusPay Mobile Money ── */
  async function startGeniusPayPayment() {
    setGpLoading(true);
    setError("");
    try {
      const { paymentUrl, reference } = await api.post<{ paymentUrl: string; reference: string }>(
        "/payments/geniuspay/create",
        { uid, planId: plan.id, sessionId: sessionId ?? null, country: country ?? null },
      );

      localStorage.setItem("mobilemoney_payment_context", JSON.stringify({
        uid, planId: plan.id, sessionId: sessionId ?? null, reference,
      }));

      setStep("geniuspay-redirect");
      setTimeout(() => { window.location.href = paymentUrl; }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erreur Mobile Money";
      setError(msg);
      setGpLoading(false);
    }
  }

  /* ── Plan summary box ── */
  const PlanSummary = () => (
    <div style={{ background: "rgba(29,78,216,0.06)", borderRadius: "0.75rem", padding: "1rem", marginBottom: "1.25rem" }}>
      <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--blue)", textAlign: "center" }}>
        {plan.priceDisplay}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", marginTop: "0.75rem" }}>
        {plan.features.map((f) => (
          <div key={f} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
            <span style={{ color: "#22c55e" }}>✓</span> {f}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box animate-slide-up">

        {/* ── STEP: CHOOSE ── */}
        {step === "choose" && (
          <>
            <div style={{ textAlign: "center", marginBottom: "1.25rem" }}>
              <div style={{ fontSize: "2rem", marginBottom: "0.25rem" }}>🛒</div>
              <h2 style={{ margin: 0, color: "var(--text-primary)", fontSize: "1.2rem" }}>{plan.name}</h2>
              <p style={{ color: "var(--text-secondary)", marginTop: "0.25rem", fontSize: "0.875rem" }}>{plan.description}</p>
            </div>

            <PlanSummary />

            <p style={{ textAlign: "center", fontWeight: 600, fontSize: "0.875rem", color: "var(--text-secondary)", marginBottom: "0.75rem" }}>
              Choisissez votre méthode de paiement
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <button
                className="btn-primary"
                style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", padding: "0.875rem" }}
                onClick={() => { setError(""); setStep("paypal"); }}
              >
                <img src="https://www.paypalobjects.com/webstatic/en_US/i/buttons/pp-acceptance-small.png" alt="PayPal" style={{ height: 20 }} />
                Payer avec PayPal / Carte bancaire
              </button>

              <button
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem",
                  padding: "0.875rem", borderRadius: "0.5rem", border: "2px solid var(--border)",
                  background: "var(--bg-primary)", color: "var(--text-primary)", fontWeight: 600,
                  cursor: "pointer", fontSize: "0.95rem",
                }}
                onClick={() => { setError(""); setStep("geniuspay"); }}
              >
                📱 Mobile Money (Wave, Orange, MTN…)
              </button>
            </div>

            {error && <p style={{ color: "#ef4444", fontSize: "0.875rem", marginTop: "0.75rem", textAlign: "center" }}>{error}</p>}

            <button className="btn-secondary" style={{ width: "100%", marginTop: "0.75rem", fontSize: "0.875rem" }} onClick={onClose}>
              Annuler
            </button>
          </>
        )}

        {/* ── STEP: PAYPAL ── */}
        {step === "paypal" && (
          <>
            <div style={{ textAlign: "center", marginBottom: "1rem" }}>
              <h2 style={{ margin: 0, color: "var(--text-primary)", fontSize: "1.15rem" }}>Paiement PayPal / Carte</h2>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.75rem", background: "var(--bg-primary)", borderRadius: "0.5rem", padding: "0.6rem 0.875rem", border: "1px solid var(--border)" }}>
                <span style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>{plan.name}</span>
                <strong style={{ color: "var(--blue)" }}>{plan.priceDisplay}</strong>
              </div>
            </div>

            {error && <p style={{ color: "#ef4444", fontSize: "0.875rem", marginBottom: "0.75rem", textAlign: "center" }}>{error}</p>}

            <div id="paypal-button-container" ref={containerRef} style={{ minHeight: 80 }} />

            <p style={{ textAlign: "center", color: "var(--text-secondary)", fontSize: "0.75rem", marginTop: "0.75rem" }}>
              Carte bancaire, PayPal, ou autres méthodes selon votre pays
            </p>

            <button
              className="btn-secondary"
              style={{ width: "100%", marginTop: "0.5rem", fontSize: "0.875rem" }}
              onClick={() => { buttonsRendered.current = false; setStep("choose"); }}
            >
              ← Retour
            </button>
          </>
        )}

        {/* ── STEP: GENIUSPAY ── */}
        {step === "geniuspay" && (
          <>
            <div style={{ textAlign: "center", marginBottom: "1rem" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: "0.25rem" }}>📱</div>
              <h2 style={{ margin: 0, color: "var(--text-primary)", fontSize: "1.15rem" }}>Mobile Money</h2>
              <p style={{ color: "var(--text-secondary)", marginTop: "0.25rem", fontSize: "0.875rem" }}>
                Payez via votre compte mobile money
              </p>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg-primary)", borderRadius: "0.5rem", padding: "0.6rem 0.875rem", border: "1px solid var(--border)", marginBottom: "1.25rem" }}>
              <span style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>{plan.name}</span>
              <strong style={{ color: "var(--blue)" }}>{plan.priceDisplay}</strong>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1.25rem", justifyContent: "center" }}>
              {MOBILE_PROVIDERS.map((p) => (
                <div key={p.name} style={{ display: "flex", alignItems: "center", gap: "0.35rem", background: "var(--bg-secondary)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "0.35rem 0.6rem", fontSize: "0.78rem" }}>
                  <span>{p.icon}</span>
                  <span style={{ color: "var(--text-secondary)" }}>{p.name}</span>
                </div>
              ))}
            </div>

            <div style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.3)", borderRadius: "0.5rem", padding: "0.75rem", marginBottom: "1.25rem", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
              🔒 Vous serez redirigé vers la page de paiement sécurisée GeniusPay. Choisissez votre opérateur (Wave, Orange, MTN, Moov…) et finalisez depuis votre téléphone.
            </div>

            {error && <p style={{ color: "#ef4444", fontSize: "0.875rem", marginBottom: "0.75rem", textAlign: "center" }}>{error}</p>}

            <button
              className="btn-primary"
              style={{ width: "100%", padding: "0.875rem" }}
              onClick={startGeniusPayPayment}
              disabled={gpLoading}
            >
              {gpLoading ? "Création du paiement…" : "Continuer vers le paiement →"}
            </button>

            <button
              className="btn-secondary"
              style={{ width: "100%", marginTop: "0.625rem", fontSize: "0.875rem" }}
              onClick={() => { setError(""); setStep("choose"); }}
            >
              ← Retour
            </button>
          </>
        )}

        {/* ── STEP: GENIUSPAY REDIRECT ── */}
        {step === "geniuspay-redirect" && (
          <div style={{ textAlign: "center", padding: "2rem 1rem" }}>
            <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>📲</div>
            <h3 style={{ color: "var(--text-primary)", marginBottom: "0.5rem" }}>Redirection en cours…</h3>
            <p style={{ color: "var(--text-secondary)", lineHeight: 1.6 }}>
              Vous allez être redirigé vers la page GeniusPay. Choisissez votre opérateur et complétez le paiement.
            </p>
          </div>
        )}

        {/* ── STEP: PROCESSING ── */}
        {step === "processing" && (
          <div style={{ textAlign: "center", padding: "2rem" }}>
            <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>⏳</div>
            <h3 style={{ color: "var(--text-primary)" }}>Traitement en cours...</h3>
            <p style={{ color: "var(--text-secondary)" }}>Veuillez patienter</p>
          </div>
        )}

        {/* ── STEP: SUCCESS ── */}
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
