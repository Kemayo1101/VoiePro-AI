import { useState, useEffect } from "react";

interface Option { valeur: string; label: string; }

interface Question {
  id: string;
  texte: string;
  sous_texte?: string | null;
  type: string;
  options?: Option[] | null;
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

interface Props {
  question: Question;
  onAnswer: (answer: string) => void;
  initialValue?: string;
}

export function QuestionRenderer({ question, onAnswer, initialValue = "" }: Props) {
  const [selected, setSelected] = useState<string>(initialValue);
  const [multiSelected, setMultiSelected] = useState<string[]>(
    initialValue ? initialValue.split(",").filter(Boolean) : []
  );
  const [scaleValue, setScaleValue] = useState<number>(
    initialValue ? Number(initialValue) : Math.ceil(((question.scaleMin ?? 1) + (question.scaleMax ?? 5)) / 2)
  );
  const [textValue, setTextValue] = useState(initialValue);
  const [numberValue, setNumberValue] = useState(initialValue);

  useEffect(() => {
    setSelected(initialValue);
    setMultiSelected(initialValue ? initialValue.split(",").filter(Boolean) : []);
    setScaleValue(initialValue ? Number(initialValue) : Math.ceil(((question.scaleMin ?? 1) + (question.scaleMax ?? 5)) / 2));
    setTextValue(initialValue);
    setNumberValue(initialValue);
  }, [question.id]);

  const handleToggleSingle = (val: string) => {
    setSelected(val);
  };

  const handleToggleMulti = (val: string) => {
    const maxChoices = question.maxChoices ?? 99;
    if (multiSelected.includes(val)) {
      setMultiSelected(multiSelected.filter((v) => v !== val));
    } else if (multiSelected.length < maxChoices) {
      setMultiSelected([...multiSelected, val]);
    }
  };

  const opts = question.options ?? [];
  const min = question.scaleMin ?? 1;
  const max = question.scaleMax ?? 5;

  const isSingleType = question.type === "single_choice" || question.type === "dropdown" || question.type === "boolean" || question.type === "image_choice" || question.type === "scenario";
  const isMultiType = question.type === "multi_choice" || question.type === "rank_top3" || question.type === "rank_top5";
  const isScaleWithOptions = (question.type === "scale" || question.type === "scale_bipolar") && opts.length > 0;
  const isScaleSlider = (question.type === "scale" || question.type === "scale_bipolar") && opts.length === 0;

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {question.sous_texte && (
        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", fontStyle: "italic", margin: 0 }}>
          {question.sous_texte}
        </p>
      )}

      {/* ── SINGLE CHOICE (radio style) ── */}
      {isSingleType && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
          {opts.map((opt) => (
            <button
              key={opt.valeur}
              className={`option-btn${selected === opt.valeur ? " selected" : ""}`}
              onClick={() => handleToggleSingle(opt.valeur)}
            >
              <span style={{ marginRight: "0.5rem" }}>{selected === opt.valeur ? "●" : "○"}</span>
              {opt.label}
            </button>
          ))}
          {question.type === "boolean" && opts.length === 0 && (
            <>
              <button className={`option-btn${selected === "oui" ? " selected" : ""}`} onClick={() => handleToggleSingle("oui")}>
                <span style={{ marginRight: "0.5rem" }}>{selected === "oui" ? "●" : "○"}</span>Oui
              </button>
              <button className={`option-btn${selected === "non" ? " selected" : ""}`} onClick={() => handleToggleSingle("non")}>
                <span style={{ marginRight: "0.5rem" }}>{selected === "non" ? "●" : "○"}</span>Non
              </button>
            </>
          )}
          <button
            className="btn-primary"
            style={{ marginTop: "1rem" }}
            disabled={!selected}
            onClick={() => { if (selected) onAnswer(selected); }}
          >
            Valider →
          </button>
        </div>
      )}

      {/* ── MULTI CHOICE (checkbox style) ── */}
      {isMultiType && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: "0 0 0.75rem" }}>
            {question.maxChoices
              ? `Sélectionnez jusqu'à ${question.maxChoices} réponse(s) — ${multiSelected.length}/${question.maxChoices} sélectionnée(s)`
              : `${multiSelected.length} sélectionnée(s)`}
          </p>
          {opts.map((opt) => (
            <button
              key={opt.valeur}
              className={`option-btn${multiSelected.includes(opt.valeur) ? " selected" : ""}`}
              onClick={() => handleToggleMulti(opt.valeur)}
            >
              <span style={{ marginRight: "0.5rem" }}>{multiSelected.includes(opt.valeur) ? "☑" : "☐"}</span>
              {opt.label}
            </button>
          ))}
          <button
            className="btn-primary"
            style={{ marginTop: "1rem" }}
            disabled={multiSelected.length === 0}
            onClick={() => { if (multiSelected.length > 0) onAnswer(multiSelected.join(",")); }}
          >
            Valider ({multiSelected.length} {multiSelected.length <= 1 ? "réponse" : "réponses"}) →
          </button>
        </div>
      )}

      {/* ── SCALE WITH TEXT OPTIONS ── */}
      {isScaleWithOptions && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
          {opts.map((opt) => (
            <button
              key={opt.valeur}
              className={`option-btn${selected === opt.valeur ? " selected" : ""}`}
              onClick={() => handleToggleSingle(opt.valeur)}
            >
              <span style={{ marginRight: "0.5rem" }}>{selected === opt.valeur ? "●" : "○"}</span>
              {opt.label}
            </button>
          ))}
          <button
            className="btn-primary"
            style={{ marginTop: "1rem" }}
            disabled={!selected}
            onClick={() => { if (selected) onAnswer(selected); }}
          >
            Valider →
          </button>
        </div>
      )}

      {/* ── SCALE SLIDER (fallback, no options) ── */}
      {isScaleSlider && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            {question.scaleLabels?.[0] && <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>{question.scaleLabels[0]}</span>}
            <span style={{ fontWeight: 800, fontSize: "1.5rem", color: "var(--blue)" }}>{scaleValue}</span>
            {question.scaleLabels?.[1] && <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>{question.scaleLabels[1]}</span>}
          </div>
          <input
            type="range"
            min={min}
            max={max}
            value={scaleValue}
            onChange={(e) => setScaleValue(Number(e.target.value))}
            className="scale-input"
            style={{ width: "100%", cursor: "pointer" }}
          />
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            {Array.from({ length: max - min + 1 }).map((_, i) => (
              <span key={i} style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{min + i}</span>
            ))}
          </div>
          <button className="btn-primary" onClick={() => onAnswer(String(scaleValue))}>
            Valider → {scaleValue}/{max}
          </button>
        </div>
      )}

      {/* ── NUMBER ── */}
      {question.type === "number" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <input
            type="number"
            placeholder="Entrez un nombre"
            value={numberValue}
            onChange={(e) => setNumberValue(e.target.value)}
            style={{ fontSize: "1.25rem", textAlign: "center" }}
          />
          <button className="btn-primary" disabled={!numberValue} onClick={() => onAnswer(numberValue)}>
            Valider →
          </button>
        </div>
      )}

      {/* ── OPEN TEXT ── */}
      {question.type === "open_text" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <textarea
            placeholder="Écrivez votre réponse ici..."
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            rows={4}
            style={{ resize: "vertical" }}
          />
          <button className="btn-primary" disabled={!textValue.trim()} onClick={() => onAnswer(textValue.trim())}>
            Valider →
          </button>
        </div>
      )}
    </div>
  );
}
