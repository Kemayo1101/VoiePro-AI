---
name: VoiePro Express returns
description: Express 5 + noImplicitReturns requires explicit return after res.json() calls
---

With `"noImplicitReturns": true` in tsconfig, TypeScript TS7030 errors when some code paths return a value (e.g. `return res.status(400).json(...)`) but others don't (the fall-through path just calls `res.json(result)` with no return).

**Why:** TypeScript treats `return res.json(...)` as returning something (the express Response), but implicit fall-through returns undefined — inconsistent return types trigger TS7030.

**How to apply:** Use the pattern: `res.status(400).json({ error: "..." }); return;` for early exits. Add `return;` after final `res.json()` calls too, or use `return void res.json(...)` for one-liner consistency.
