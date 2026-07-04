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

  const handleSingleChoice = (val: string) => {
    setSelected(val);
    onAnswer(val);
  };

  const handleMultiChoice = (val: string) => {
    const max = question.maxChoices ?? 99;
    let next: string[];
    if (multiSelected.includes(val)) {
      next = multiSelected.filter((v) => v !== val);
    } else if (multiSelected.length < max) {
      next = [...multiSelected, val];
    } else {
      next = multiSelected;
    }
    setMultiSelected(next);
    if (next.length > 0) onAnswer(next.join(","));
  };

  const handleScale = (val: number) => {
    setScaleValue(val);
    onAnswer(String(val));
  };

  const opts = question.options ?? [];
  const min = question.scaleMin ?? 1;
  const max = question.scaleMax ?? 5;

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {question.sous_texte && (
        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", fontStyle: "italic", margin: 0 }}>
          {question.sous_texte}
        </p>
      )}

      {(question.type === "single_choice" || question.type === "dropdown" || question.type === "boolean" || question.type === "image_choice" || question.type === "scenario") && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
          {opts.map((opt) => (
            <button
              key={opt.valeur}
              className={`option-btn${selected === opt.valeur ? " selected" : ""}`}
              onClick={() => handleSingleChoice(opt.valeur)}
            >
              <span style={{ marginRight: "0.5rem" }}>{selected === opt.valeur ? "●" : "○"}</span>
              {opt.label}
            </button>
          ))}
          {question.type === "boolean" && opts.length === 0 && (
            <>
              <button className={`option-btn${selected === "oui" ? " selected" : ""}`} onClick={() => handleSingleChoice("oui")}>
                <span style={{ marginRight: "0.5rem" }}>{selected === "oui" ? "●" : "○"}</span>Oui
              </button>
              <button className={`option-btn${selected === "non" ? " selected" : ""}`} onClick={() => handleSingleChoice("non")}>
                <span style={{ marginRight: "0.5rem" }}>{selected === "non" ? "●" : "○"}</span>Non
              </button>
            </>
          )}
        </div>
      )}

      {(question.type === "multi_choice" || question.type === "rank_top3" || question.type === "rank_top5") && (
        <div>
          {question.maxChoices && (
            <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "0.75rem" }}>
              Sélectionnez jusqu'à {question.maxChoices} réponse(s) — {multiSelected.length}/{question.maxChoices}
            </p>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
            {opts.map((opt) => (
              <button
                key={opt.valeur}
                className={`option-btn${multiSelected.includes(opt.valeur) ? " selected" : ""}`}
                onClick={() => handleMultiChoice(opt.valeur)}
              >
                <span style={{ marginRight: "0.5rem" }}>{multiSelected.includes(opt.valeur) ? "☑" : "☐"}</span>
                {opt.label}
              </button>
            ))}
          </div>
          {multiSelected.length > 0 && (
            <button className="btn-primary" style={{ marginTop: "1rem" }} onClick={() => onAnswer(multiSelected.join(","))}>
              Valider
            </button>
          )}
        </div>
      )}

      {(question.type === "scale" || question.type === "scale_bipolar") && opts.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
          {opts.map((opt) => (
            <button
              key={opt.valeur}
              className={`option-btn${selected === opt.valeur ? " selected" : ""}`}
              onClick={() => handleSingleChoice(opt.valeur)}
            >
              <span style={{ marginRight: "0.5rem" }}>{selected === opt.valeur ? "●" : "○"}</span>
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {(question.type === "scale" || question.type === "scale_bipolar") && opts.length === 0 && (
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
          <button className="btn-primary" onClick={() => handleScale(scaleValue)}>Valider → {scaleValue}/{max}</button>
        </div>
      )}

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
            Valider
          </button>
        </div>
      )}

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
            Valider
          </button>
        </div>
      )}
    </div>
  );
}
