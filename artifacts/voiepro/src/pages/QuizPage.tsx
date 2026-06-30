import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { QuestionRenderer } from "@/components/QuestionRenderer";
import { api } from "@/lib/api";

type Mode = "standard" | "intelligent" | "hybrid";
type Phase = "mode-select" | "quiz" | "complete";

interface Question {
  id: string;
  texte: string;
  sous_texte?: string | null;
  type: string;
  options?: Array<{ valeur: string; label: string }> | null;
  scaleMin?: number | null;
  scaleMax?: number | null;
  scaleLabels?: string[] | null;
  maxChoices?: number | null;
  obligatoire: boolean;
  questionNumber: number;
  totalQuestions: number;
  progressPercent: number;
  module: string;
}

export default function QuizPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [phase, setPhase] = useState<Phase>("mode-select");
  const [mode, setMode] = useState<Mode>("standard");
  const [sessionId, setSessionId] = useState("");
  const [question, setQuestion] = useState<Question | null>(null);
  const [progress, setProgress] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [textBuffer, setTextBuffer] = useState("");
  const [showTextAnalyze, setShowTextAnalyze] = useState(false);

  const startQuiz = async (selectedMode: Mode) => {
    setLoading(true);
    setError("");
    try {
      const session = await api.post<{ id: string }>("/quiz/session", {
        uid: user?.uid ?? null,
        mode: selectedMode,
        country: null,
      });
      setSessionId(session.id);
      setMode(selectedMode);

      const qRes = await api.get<{ question: Question; isComplete: boolean; progress: number }>(
        `/quiz/questions?sessionId=${session.id}&mode=${selectedMode}&answeredIds=&scores={}`
      );
      setQuestion(qRes.question);
      setProgress(qRes.progress);
      setPhase("quiz");
    } catch (e: unknown) {
      setError((e as Error).message ?? "Erreur");
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = async (answer: string) => {
    if (!question || !sessionId || submitting) return;
    setSubmitting(true);
    setError("");

    try {
      const res = await api.post<{
        isComplete: boolean;
        progress: number;
        nextQuestion?: Question | null;
        sessionId: string;
      }>("/quiz/answer", {
        sessionId,
        questionId: question.id,
        answer,
        uid: user?.uid ?? null,
      });

      setProgress(res.progress);
      setAnsweredCount((prev) => prev + 1);

      if (res.isComplete || !res.nextQuestion) {
        setPhase("complete");
      } else {
        setQuestion(res.nextQuestion);
      }
    } catch (e: unknown) {
      setError((e as Error).message ?? "Erreur lors de l'envoi");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = async () => {
    if (!question || !sessionId || submitting) return;
    await handleAnswer("skipped");
  };

  const goToResults = () => navigate(`/results/${sessionId}`);

  if (phase === "mode-select") {
    const modes: { id: Mode; icon: string; title: string; desc: string; badge?: string }[] = [
      { id: "standard", icon: "📋", title: "Mode Standard", desc: "30 questions couvrant tous les aspects de votre profil. Recommandé pour une première analyse complète.", badge: "Recommandé" },
      { id: "intelligent", icon: "🧠", title: "Mode Intelligent", desc: "25 questions adaptatives selon vos réponses. L'algorithme se concentre sur vos points forts.", badge: "Rapide" },
      { id: "hybrid", icon: "✍️", title: "Mode Hybride", desc: "30 questions avec la possibilité d'ajouter vos propres réflexions libres pour une analyse enrichie." },
    ];

    return (
      <div style={{ minHeight: "90vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem 1rem" }}>
        <div style={{ maxWidth: 700, width: "100%", textAlign: "center" }}>
          <img src="/logo.png" alt="VoiePro" style={{ height: 56, marginBottom: "1rem" }} />
          <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.5rem" }}>Choisissez votre mode d'analyse</h1>
          <p style={{ color: "var(--text-secondary)", marginBottom: "2.5rem" }}>Sélectionnez le mode qui correspond le mieux à votre situation</p>

          <div style={{ display: "flex", flexDirection: "column", gap: "1rem", marginBottom: "2rem" }}>
            {modes.map((m) => (
              <div
                key={m.id}
                className="card"
                style={{ cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: "1rem", position: "relative", border: mode === m.id ? "2px solid var(--purple)" : "1px solid var(--border)" }}
                onClick={() => setMode(m.id)}
              >
                <span style={{ fontSize: "2rem", flexShrink: 0 }}>{m.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                    <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700 }}>{m.title}</h3>
                    {m.badge && <span className="badge badge-purple">{m.badge}</span>}
                  </div>
                  <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.875rem" }}>{m.desc}</p>
                </div>
                <div style={{ width: 24, height: 24, borderRadius: "50%", border: "2px solid var(--border)", background: mode === m.id ? "var(--purple)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {mode === m.id && <span style={{ color: "white", fontSize: "0.75rem" }}>✓</span>}
                </div>
              </div>
            ))}
          </div>

          {error && <p style={{ color: "#ef4444", marginBottom: "1rem" }}>{error}</p>}

          <button className="btn-primary pulse-glow" style={{ fontSize: "1.1rem", padding: "1rem 2.5rem" }} onClick={() => startQuiz(mode)} disabled={loading}>
            {loading ? "Démarrage..." : "🚀 Démarrer l'analyse"}
          </button>
        </div>
      </div>
    );
  }

  if (phase === "complete") {
    return (
      <div style={{ minHeight: "90vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem 1rem", textAlign: "center" }}>
        <div style={{ maxWidth: 480, width: "100%" }}>
          <div style={{ fontSize: "4rem", marginBottom: "1rem" }}>🎉</div>
          <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.75rem" }}>Analyse terminée !</h1>
          <p style={{ color: "var(--text-secondary)", marginBottom: "2rem", lineHeight: 1.6 }}>
            Vous avez répondu à {answeredCount} questions. Notre algorithme analyse maintenant votre profil pour vous recommander les métiers les plus compatibles.
          </p>
          <div style={{ background: "rgba(168,85,247,0.1)", borderRadius: "1rem", padding: "1.5rem", marginBottom: "2rem", border: "1px solid rgba(168,85,247,0.3)" }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--purple)" }}>{answeredCount} réponses</div>
            <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>collectées et analysées</div>
          </div>
          <button className="btn-primary pulse-glow" style={{ fontSize: "1.1rem", padding: "1rem 2.5rem", width: "100%" }} onClick={goToResults}>
            📊 Voir mes résultats
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "90vh", display: "flex", flexDirection: "column" }}>
      <div style={{ position: "sticky", top: 64, zIndex: 30, background: "var(--bg-secondary)", borderBottom: "1px solid var(--border)", padding: "0.875rem 1.5rem" }}>
        <div style={{ maxWidth: 700, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
            <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)", fontWeight: 600 }}>
              Question {question?.questionNumber ?? answeredCount + 1} / {question?.totalQuestions ?? 30}
            </span>
            <span style={{ fontSize: "0.8rem", color: "var(--purple)", fontWeight: 700 }}>
              {progress}% complété
            </span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          {question?.module && (
            <div style={{ marginTop: "0.4rem", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
              📚 {question.module}
            </div>
          )}
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem 1rem" }}>
        <div style={{ maxWidth: 700, width: "100%" }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "3rem" }}>
              <div style={{ fontSize: "2rem", marginBottom: "1rem" }}>⏳</div>
              <p style={{ color: "var(--text-secondary)" }}>Chargement...</p>
            </div>
          ) : question ? (
            <div className="animate-slide-up">
              <h2 style={{ fontSize: "1.35rem", fontWeight: 700, marginBottom: "1.5rem", lineHeight: 1.4 }}>
                {question.texte}
              </h2>

              <QuestionRenderer key={question.id} question={question} onAnswer={handleAnswer} />

              {error && <p style={{ color: "#ef4444", marginTop: "1rem", fontSize: "0.875rem" }}>{error}</p>}

              <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
                {!question.obligatoire && (
                  <button className="btn-secondary" style={{ fontSize: "0.875rem", padding: "0.5rem 1rem" }} onClick={handleSkip} disabled={submitting}>
                    Passer cette question →
                  </button>
                )}
                {mode === "hybrid" && (
                  <button
                    style={{ background: "none", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "0.5rem 1rem", cursor: "pointer", color: "var(--text-secondary)", fontSize: "0.875rem" }}
                    onClick={() => setShowTextAnalyze(!showTextAnalyze)}
                  >
                    ✍️ Ajouter une réflexion
                  </button>
                )}
              </div>

              {showTextAnalyze && mode === "hybrid" && (
                <div style={{ marginTop: "1rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  <textarea
                    placeholder="Décrivez librement vos aspirations, passions ou contraintes..."
                    rows={3}
                    value={textBuffer}
                    onChange={(e) => setTextBuffer(e.target.value)}
                  />
                  <button
                    className="btn-secondary"
                    disabled={!textBuffer.trim()}
                    onClick={async () => {
                      if (!textBuffer.trim()) return;
                      await api.post("/quiz/analyze-text", { text: textBuffer, sessionId, uid: user?.uid ?? null });
                      setTextBuffer("");
                      setShowTextAnalyze(false);
                    }}
                  >
                    Analyser
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
