import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { QuestionRenderer } from "@/components/QuestionRenderer";
import { api } from "@/lib/api";

type Mode = "standard" | "intelligent" | "description_libre" | "hybrid";
type Phase =
  | "mode-select"
  | "free-text"         // description_libre: only textarea
  | "hybrid-text"       // hybrid step 1: free text
  | "hybrid-questions"  // hybrid step 2: targeted questions
  | "quiz"              // standard / intelligent questions
  | "analyzing"         // spinner while backend processes
  | "complete";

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

  // Standard / Intelligent quiz state
  const [question, setQuestion] = useState<Question | null>(null);
  const [progress, setProgress] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);

  // Free text state (used for description_libre AND hybrid step 1)
  const [freeText, setFreeText] = useState("");
  const [freeTextError, setFreeTextError] = useState("");

  // Hybrid step 2 state
  const [targetedQuestions, setTargetedQuestions] = useState<Question[]>([]);
  const [targetedIndex, setTargetedIndex] = useState(0);
  const [targetedAnswers, setTargetedAnswers] = useState<Record<string, string>>({});
  const [detectedTraits, setDetectedTraits] = useState<string[]>([]);
  const [textConfidence, setTextConfidence] = useState(0);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  /* ─── Create session ─── */
  const createSession = async (selectedMode: Mode): Promise<string> => {
    const session = await api.post<{ id: string }>("/quiz/session", {
      uid: user?.uid ?? null,
      mode: selectedMode,
      country: null,
    });
    return session.id;
  };

  /* ─── Mode selection → start ─── */
  const handleStart = async () => {
    setLoading(true);
    setError("");
    try {
      const sid = await createSession(mode);
      setSessionId(sid);
      setMode(mode);

      if (mode === "description_libre") {
        setPhase("free-text");
      } else if (mode === "hybrid") {
        setPhase("hybrid-text");
      } else {
        // standard / intelligent: fetch first question
        const qRes = await api.get<{ question: Question; isComplete: boolean; progress: number }>(
          `/quiz/questions?sessionId=${sid}&mode=${mode}&answeredIds=&scores={}`
        );
        setQuestion(qRes.question);
        setProgress(qRes.progress);
        setPhase("quiz");
      }
    } catch (e: unknown) {
      setError((e as Error).message ?? "Erreur");
    } finally {
      setLoading(false);
    }
  };

  /* ─── Description Libre: submit free text → results ─── */
  const handleFreeTextSubmit = async () => {
    if (!freeText.trim() || freeText.trim().split(/\s+/).length < 10) {
      setFreeTextError("Merci d'écrire au moins quelques phrases pour que le moteur puisse analyser votre profil.");
      return;
    }
    setFreeTextError("");
    setSubmitting(true);
    try {
      await api.post("/quiz/submit-description", { sessionId, text: freeText.trim(), uid: user?.uid ?? null });
      setAnsweredCount(freeText.trim().split(/\s+/).length);
      setPhase("complete");
    } catch (e: unknown) {
      setFreeTextError((e as Error).message ?? "Erreur lors de l'analyse");
    } finally {
      setSubmitting(false);
    }
  };

  /* ─── Hybrid step 1: analyze free text → get targeted questions ─── */
  const handleHybridTextSubmit = async () => {
    if (!freeText.trim() || freeText.trim().split(/\s+/).length < 5) {
      setFreeTextError("Merci d'écrire quelques phrases pour que le moteur détecte vos lacunes.");
      return;
    }
    setFreeTextError("");
    setSubmitting(true);
    try {
      const res = await api.post<{
        targetedQuestions: Question[];
        detectedTraits: string[];
        confidence: number;
        wordCount: number;
      }>("/quiz/analyze-hybrid", { sessionId, text: freeText.trim(), uid: user?.uid ?? null });

      setTargetedQuestions(res.targetedQuestions);
      setDetectedTraits(res.detectedTraits);
      setTextConfidence(res.confidence);
      setTargetedIndex(0);
      setPhase("hybrid-questions");
    } catch (e: unknown) {
      setFreeTextError((e as Error).message ?? "Erreur lors de l'analyse");
    } finally {
      setSubmitting(false);
    }
  };

  /* ─── Hybrid step 2: answer targeted question ─── */
  const handleTargetedAnswer = async (answer: string) => {
    const currentQ = targetedQuestions[targetedIndex];
    if (!currentQ) return;

    const newAnswers = { ...targetedAnswers, [currentQ.id]: answer };
    setTargetedAnswers(newAnswers);

    const next = targetedIndex + 1;
    if (next >= targetedQuestions.length) {
      // All targeted questions answered → submit
      setSubmitting(true);
      try {
        await api.post("/quiz/submit-hybrid", { sessionId, answers: newAnswers, uid: user?.uid ?? null });
        setAnsweredCount(Object.keys(newAnswers).length);
        setPhase("complete");
      } catch (e: unknown) {
        setError((e as Error).message ?? "Erreur");
      } finally {
        setSubmitting(false);
      }
    } else {
      setTargetedIndex(next);
    }
  };

  const handleTargetedSkip = () => {
    const next = targetedIndex + 1;
    if (next >= targetedQuestions.length) {
      api.post("/quiz/submit-hybrid", { sessionId, answers: targetedAnswers, uid: user?.uid ?? null })
        .then(() => { setPhase("complete"); })
        .catch(() => { setPhase("complete"); });
    } else {
      setTargetedIndex(next);
    }
  };

  /* ─── Standard / Intelligent: answer question ─── */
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
      }>("/quiz/answer", { sessionId, questionId: question.id, answer, uid: user?.uid ?? null });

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

  const handleSkip = () => handleAnswer("skipped");
  const goToResults = () => navigate(`/results/${sessionId}`);

  /* ──────────────────────────────────────────────
     RENDER: Mode Selection
  ────────────────────────────────────────────── */
  if (phase === "mode-select") {
    const modes: { id: Mode; icon: string; title: string; stars: string; badge?: string; desc: string; details: string[] }[] = [
      {
        id: "standard",
        icon: "📋",
        title: "Mode Standard",
        stars: "⭐⭐⭐",
        badge: "Complet",
        desc: "30 questions couvrant tous les aspects de votre profil.",
        details: ["Analyse complète en 30 questions", "Couvre personnalité, compétences, objectifs", "Score de fiabilité élevé"],
      },
      {
        id: "description_libre",
        icon: "✍️",
        title: "Mode Description Libre",
        stars: "⭐⭐⭐⭐⭐",
        badge: "Le plus rapide",
        desc: "Décrivez simplement votre profil en quelques phrases. Le moteur fait le reste.",
        details: ["Ultra rapide — moins de 2 minutes", "Aucune question à répondre", "Le moteur analyse votre texte automatiquement"],
      },
      {
        id: "hybrid",
        icon: "🧠",
        title: "Mode Hybride",
        stars: "⭐⭐⭐⭐⭐",
        badge: "Le plus intelligent",
        desc: "Décrivez votre profil, puis répondez à 5–10 questions ciblées sur vos lacunes.",
        details: ["Analyse votre texte d'abord", "Détecte les informations manquantes", "Pose uniquement les questions utiles (5–10 max)"],
      },
      {
        id: "intelligent",
        icon: "⚡",
        title: "Mode Intelligent",
        stars: "⭐⭐⭐⭐",
        badge: "Adaptatif",
        desc: "25 questions adaptatives selon vos réponses. L'algorithme se concentre sur vos points forts.",
        details: ["25 questions adaptatives", "S'ajuste à vos réponses en temps réel", "Bon équilibre rapidité / précision"],
      },
    ];

    return (
      <div style={{ minHeight: "90vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem 1rem" }}>
        <div style={{ maxWidth: 720, width: "100%" }}>
          <div style={{ textAlign: "center", marginBottom: "2.5rem" }}>
            <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.5rem" }}>Choisissez votre mode d'analyse</h1>
            <p style={{ color: "var(--text-secondary)" }}>Sélectionnez le mode qui correspond le mieux à votre situation</p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "1rem", marginBottom: "2rem" }}>
            {modes.map((m) => {
              const selected = mode === m.id;
              return (
                <div
                  key={m.id}
                  className="card"
                  style={{ cursor: "pointer", position: "relative", border: selected ? "2px solid var(--purple)" : "1px solid var(--border)", background: selected ? "rgba(168,85,247,0.06)" : undefined, transition: "all 0.2s" }}
                  onClick={() => setMode(m.id)}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem" }}>
                    <span style={{ fontSize: "2rem", flexShrink: 0, lineHeight: 1 }}>{m.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem", flexWrap: "wrap" }}>
                        <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700 }}>{m.title}</h3>
                        <span style={{ fontSize: "0.75rem", color: "#f59e0b" }}>{m.stars}</span>
                        {m.badge && (
                          <span style={{ background: m.badge === "Le plus rapide" || m.badge === "Le plus intelligent" ? "rgba(34,197,94,0.15)" : "rgba(168,85,247,0.15)", color: m.badge === "Le plus rapide" || m.badge === "Le plus intelligent" ? "#22c55e" : "var(--purple)", borderRadius: "0.375rem", padding: "0.1rem 0.5rem", fontSize: "0.7rem", fontWeight: 700 }}>
                            {m.badge}
                          </span>
                        )}
                      </div>
                      <p style={{ margin: "0 0 0.5rem", color: "var(--text-secondary)", fontSize: "0.875rem" }}>{m.desc}</p>
                      <ul style={{ margin: 0, padding: "0 0 0 1rem", listStyle: "none", display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                        {m.details.map((d) => (
                          <li key={d} style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                            <span style={{ color: "#22c55e", fontSize: "0.7rem" }}>✓</span> {d}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div style={{ width: 22, height: 22, borderRadius: "50%", border: `2px solid ${selected ? "var(--purple)" : "var(--border)"}`, background: selected ? "var(--purple)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "0.15rem" }}>
                      {selected && <span style={{ color: "white", fontSize: "0.65rem", fontWeight: 700 }}>✓</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {error && <p style={{ color: "#ef4444", marginBottom: "1rem", textAlign: "center" }}>{error}</p>}

          <div style={{ textAlign: "center" }}>
            <button className="btn-primary pulse-glow" style={{ fontSize: "1.1rem", padding: "1rem 2.5rem" }} onClick={handleStart} disabled={loading}>
              {loading ? "Démarrage..." : "🚀 Démarrer l'analyse"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────
     RENDER: Description Libre — free text form
  ────────────────────────────────────────────── */
  if (phase === "free-text") {
    return (
      <div style={{ minHeight: "90vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem 1rem" }}>
        <div style={{ maxWidth: 680, width: "100%" }}>
          <div style={{ textAlign: "center", marginBottom: "2rem" }}>
            <span style={{ fontSize: "3rem" }}>✍️</span>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 800, marginBottom: "0.5rem" }}>Mode Description Libre</h1>
            <p style={{ color: "var(--text-secondary)", lineHeight: 1.6 }}>
              Décrivez simplement qui vous êtes, vos passions, vos compétences et vos objectifs.
              Le moteur analyse automatiquement votre texte pour calculer votre profil.
            </p>
          </div>

          <div className="card" style={{ marginBottom: "1.5rem", background: "rgba(168,85,247,0.06)", border: "1px solid rgba(168,85,247,0.2)" }}>
            <p style={{ margin: "0 0 0.5rem", fontSize: "0.85rem", fontWeight: 600, color: "var(--purple)" }}>💡 Exemple de description :</p>
            <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.85rem", lineHeight: 1.7, fontStyle: "italic" }}>
              "Je m'appelle Sarah, j'ai 21 ans. Je suis en licence de gestion. Depuis petite j'aime organiser des événements. Je suis très sociable, j'adore convaincre les gens et parler en public. Je rêve de créer mon entreprise. Je suis très créative et je parle français et anglais. Je déteste rester toute la journée derrière un ordinateur."
            </p>
          </div>

          <div style={{ marginBottom: "1.5rem" }}>
            <textarea
              placeholder="Parlez de vous : votre parcours, vos passions, vos points forts, ce que vous aimez ou n'aimez pas, vos rêves professionnels, vos contraintes..."
              rows={10}
              value={freeText}
              onChange={(e) => { setFreeText(e.target.value); setFreeTextError(""); }}
              style={{ width: "100%", resize: "vertical", minHeight: 200, fontSize: "0.95rem", lineHeight: 1.6 }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.4rem" }}>
              <span style={{ fontSize: "0.75rem", color: freeTextError ? "#ef4444" : "var(--text-secondary)" }}>
                {freeTextError || `${freeText.trim().split(/\s+/).filter(Boolean).length} mots — minimum recommandé : 30 mots`}
              </span>
              <span style={{ fontSize: "0.75rem", color: freeText.trim().split(/\s+/).filter(Boolean).length >= 30 ? "#22c55e" : "var(--text-secondary)" }}>
                {freeText.trim().split(/\s+/).filter(Boolean).length >= 30 ? "✓ Bon" : `encore ${30 - freeText.trim().split(/\s+/).filter(Boolean).length} mots`}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: "1rem" }}>
            <button className="btn-secondary" style={{ flex: "0 0 auto" }} onClick={() => setPhase("mode-select")}>
              ← Retour
            </button>
            <button
              className="btn-primary"
              style={{ flex: 1, fontSize: "1rem" }}
              onClick={handleFreeTextSubmit}
              disabled={submitting || freeText.trim().split(/\s+/).filter(Boolean).length < 10}
            >
              {submitting ? "⏳ Analyse en cours..." : "🔍 Analyser mon profil →"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────
     RENDER: Hybrid step 1 — free text
  ────────────────────────────────────────────── */
  if (phase === "hybrid-text") {
    return (
      <div style={{ minHeight: "90vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem 1rem" }}>
        <div style={{ maxWidth: 680, width: "100%" }}>
          <div style={{ textAlign: "center", marginBottom: "2rem" }}>
            <span style={{ fontSize: "3rem" }}>🧠</span>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 800, marginBottom: "0.5rem" }}>Mode Hybride — Étape 1 / 2</h1>
            <p style={{ color: "var(--text-secondary)", lineHeight: 1.6 }}>
              Décrivez librement votre profil. Le moteur va ensuite détecter ce qui manque
              et vous poser <strong>uniquement 5 à 10 questions ciblées</strong>.
            </p>
          </div>

          <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem" }}>
            <div className="card" style={{ flex: 1, textAlign: "center", padding: "1rem", background: "rgba(168,85,247,0.06)", border: "1px solid rgba(168,85,247,0.2)" }}>
              <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--purple)" }}>1</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Vous décrivez</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", color: "var(--text-secondary)" }}>→</div>
            <div className="card" style={{ flex: 1, textAlign: "center", padding: "1rem" }}>
              <div style={{ fontSize: "1.5rem", fontWeight: 800 }}>2</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>5–10 questions ciblées</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", color: "var(--text-secondary)" }}>→</div>
            <div className="card" style={{ flex: 1, textAlign: "center", padding: "1rem" }}>
              <div style={{ fontSize: "1.5rem", fontWeight: 800 }}>🎯</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Vos résultats</div>
            </div>
          </div>

          <div style={{ marginBottom: "1.5rem" }}>
            <textarea
              placeholder="Ex : Je suis étudiant en informatique, j'aime les ordinateurs et je suis créatif. Je veux travailler dans le numérique..."
              rows={8}
              value={freeText}
              onChange={(e) => { setFreeText(e.target.value); setFreeTextError(""); }}
              style={{ width: "100%", resize: "vertical", minHeight: 160, fontSize: "0.95rem", lineHeight: 1.6 }}
            />
            {freeTextError && <p style={{ color: "#ef4444", margin: "0.4rem 0 0", fontSize: "0.8rem" }}>{freeTextError}</p>}
          </div>

          <div style={{ display: "flex", gap: "1rem" }}>
            <button className="btn-secondary" style={{ flex: "0 0 auto" }} onClick={() => setPhase("mode-select")}>
              ← Retour
            </button>
            <button
              className="btn-primary"
              style={{ flex: 1 }}
              onClick={handleHybridTextSubmit}
              disabled={submitting || freeText.trim().split(/\s+/).filter(Boolean).length < 5}
            >
              {submitting ? "⏳ Analyse du texte..." : "🔍 Analyser et voir mes questions →"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────
     RENDER: Hybrid step 2 — targeted questions
  ────────────────────────────────────────────── */
  if (phase === "hybrid-questions") {
    const currentQ = targetedQuestions[targetedIndex];
    const hybridProgress = Math.round(((targetedIndex) / targetedQuestions.length) * 100);

    return (
      <div style={{ minHeight: "90vh", display: "flex", flexDirection: "column" }}>
        {/* Progress bar */}
        <div style={{ position: "sticky", top: 64, zIndex: 30, background: "var(--bg-secondary)", borderBottom: "1px solid var(--border)", padding: "0.875rem 1.5rem" }}>
          <div style={{ maxWidth: 700, margin: "0 auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
              <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                🧠 Mode Hybride — Question ciblée {targetedIndex + 1} / {targetedQuestions.length}
              </span>
              <span style={{ fontSize: "0.8rem", color: "var(--purple)", fontWeight: 700 }}>{hybridProgress}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${hybridProgress}%` }} />
            </div>
            {detectedTraits.length > 0 && (
              <div style={{ marginTop: "0.4rem", fontSize: "0.72rem", color: "var(--text-secondary)" }}>
                ✅ Détecté : {detectedTraits.slice(0, 3).join(" · ")}
              </div>
            )}
          </div>
        </div>

        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem 1rem" }}>
          <div style={{ maxWidth: 700, width: "100%" }}>
            {currentQ ? (
              <div className="animate-slide-up">
                <div style={{ marginBottom: "1rem" }}>
                  <span style={{ fontSize: "0.75rem", background: "rgba(168,85,247,0.15)", color: "var(--purple)", padding: "0.25rem 0.75rem", borderRadius: "1rem", fontWeight: 600 }}>
                    Question ciblée
                  </span>
                </div>
                <h2 style={{ fontSize: "1.35rem", fontWeight: 700, marginBottom: "1.5rem", lineHeight: 1.4 }}>
                  {currentQ.texte}
                </h2>
                <QuestionRenderer key={currentQ.id} question={currentQ} onAnswer={handleTargetedAnswer} />
                {error && <p style={{ color: "#ef4444", marginTop: "1rem", fontSize: "0.875rem" }}>{error}</p>}
                <div style={{ marginTop: "1.5rem" }}>
                  <button className="btn-secondary" style={{ fontSize: "0.875rem", padding: "0.5rem 1rem" }} onClick={handleTargetedSkip} disabled={submitting}>
                    Passer cette question →
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────
     RENDER: Standard / Intelligent — question loop
  ────────────────────────────────────────────── */
  if (phase === "quiz") {
    return (
      <div style={{ minHeight: "90vh", display: "flex", flexDirection: "column" }}>
        <div style={{ position: "sticky", top: 64, zIndex: 30, background: "var(--bg-secondary)", borderBottom: "1px solid var(--border)", padding: "0.875rem 1.5rem" }}>
          <div style={{ maxWidth: 700, margin: "0 auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
              <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                Question {question?.questionNumber ?? answeredCount + 1} / {question?.totalQuestions ?? 30}
              </span>
              <span style={{ fontSize: "0.8rem", color: "var(--purple)", fontWeight: 700 }}>{progress}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
            {question?.module && (
              <div style={{ marginTop: "0.4rem", fontSize: "0.75rem", color: "var(--text-secondary)" }}>📚 {question.module}</div>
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
                {!question.obligatoire && (
                  <div style={{ marginTop: "1.5rem" }}>
                    <button className="btn-secondary" style={{ fontSize: "0.875rem", padding: "0.5rem 1rem" }} onClick={handleSkip} disabled={submitting}>
                      Passer cette question →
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

  /* ──────────────────────────────────────────────
     RENDER: Complete
  ────────────────────────────────────────────── */
  const modeLabels: Record<Mode, string> = {
    standard: "questionnaire standard",
    intelligent: "questionnaire adaptatif",
    description_libre: "description libre",
    hybrid: "mode hybride",
  };

  return (
    <div style={{ minHeight: "90vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem 1rem", textAlign: "center" }}>
      <div style={{ maxWidth: 480, width: "100%" }}>
        <div style={{ fontSize: "4rem", marginBottom: "1rem" }}>🎉</div>
        <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.75rem" }}>Analyse terminée !</h1>
        <p style={{ color: "var(--text-secondary)", marginBottom: "2rem", lineHeight: 1.6 }}>
          {mode === "description_libre"
            ? "Votre texte a été analysé avec succès. Notre algorithme a calculé votre profil et identifié vos métiers compatibles."
            : `Vous avez répondu au ${modeLabels[mode]}. Notre algorithme analyse maintenant votre profil.`}
        </p>

        <div style={{ background: "rgba(168,85,247,0.1)", borderRadius: "1rem", padding: "1.5rem", marginBottom: "2rem", border: "1px solid rgba(168,85,247,0.3)" }}>
          {mode === "description_libre" ? (
            <>
              <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--purple)" }}>✍️ Analyse textuelle</div>
              <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginTop: "0.25rem" }}>Profil calculé à partir de votre description</div>
            </>
          ) : mode === "hybrid" ? (
            <>
              <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--purple)" }}>{answeredCount} questions ciblées</div>
              <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginTop: "0.25rem" }}>combinées avec votre description libre</div>
            </>
          ) : (
            <>
              <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--purple)" }}>{answeredCount} réponses</div>
              <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>collectées et analysées</div>
            </>
          )}
        </div>

        <button className="btn-primary pulse-glow" style={{ fontSize: "1.1rem", padding: "1rem 2.5rem", width: "100%" }} onClick={goToResults}>
          📊 Voir mes résultats
        </button>
      </div>
    </div>
  );
}
