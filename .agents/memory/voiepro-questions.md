---
name: VoiePro questions JSON schema
description: Quiz questions JSON uses modules array, not a flat questions array
---

The questions data file at `artifacts/api-server/data/questions.json` has structure:
```json
{ "metadata": {...}, "modules": [{ "id": "...", "nom": "...", "questions": [...] }] }
```

**Why:** This is how the source JSON is structured — each question belongs to a named module. quizEngine.ts must iterate `modules[].questions[]`, not access a top-level `questions[]` array.

**How to apply:** In `artifacts/api-server/src/lib/quizEngine.ts`, use `getAllQuestions()` from data.ts which flattens modules correctly. The `normalizeQuestion()` helper adds `module` (name), `questionNumber`, `totalQuestions`, and `progressPercent` fields for the frontend.
