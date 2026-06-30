# VoiePro AI

Full-stack SaaS career orientation platform that uses adaptive questionnaires and algorithmic matching to recommend the best professional paths from 120 careers.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/voiepro run dev` — run the frontend (port 23354)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run typecheck:libs` — rebuild lib declarations (run before leaf typecheck if DB schema changed)
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `RESEND_API_KEY`, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS (artifacts/voiepro, port 23354)
- API: Express 5 (artifacts/api-server, port 8080, path /api)
- DB: PostgreSQL + Drizzle ORM (lib/db)
- Auth: Firebase (client-side only — no Firebase Admin)
- Email: Resend
- PDF: PDFKit (externalized in esbuild — cannot be bundled)
- Payment: Jeko simulated checkout (no real payment gateway)

## Where things live

- `lib/db/src/schema/` — DB schema (users, quiz_sessions, results, subscriptions, checkouts)
- `artifacts/api-server/src/routes/` — all API route files (auth, quiz, results, plans, payments, careers, pdf, email, currency)
- `artifacts/api-server/src/lib/` — quizEngine.ts, matchingEngine.ts, data.ts
- `artifacts/api-server/data/` — JSON data files (questions.json, careers.json, salaires.json, activites.json)
- `artifacts/api-server/pdfs/` — generated PDF reports (runtime)
- `artifacts/voiepro/src/pages/` — all frontend pages
- `artifacts/voiepro/src/components/` — Navbar, ConfidenceScore, QuestionRenderer, CareerCard, PaymentModal
- `artifacts/voiepro/src/contexts/` — AuthContext (Firebase), ThemeContext (dark/light)
- `artifacts/voiepro/src/lib/` — firebase.ts, api.ts

## Architecture decisions

- Firebase config is embedded with fallbacks in `firebase.ts` (public frontend keys, safe to hardcode)
- PDFKit must be in esbuild `external[]` — its fontkit/brotli/@swc chain cannot be bundled
- Quiz questions come from `data/questions.json` with structure `{ modules: [{id, nom, questions}] }`
- Career matching is purely algorithmic (sector keywords + soft skill dimension scores) — no AI calls
- Plans are one-time purchases via simulated Jeko checkout: free=€0, metiers=€1, formations=€3.99, premium=€7.99
- `@swc/*` is already external in build.mjs — pdfkit/fontkit/brotli must also be external

## Product

- **Adaptive questionnaire** — 30 max questions, 3 modes (standard/intelligent/hybrid)
- **Career matching** — algorithmic scoring across 120 professions, returns top 10 with compatibility %
- **Confidence score** — animated SVG ring showing analysis reliability (0–100%)
- **Freemium paywall** — free gets top 3, paid plans unlock careers/formations/PDF/email
- **PDF reports** — generated server-side with PDFKit, downloadable and emailable
- **Country-based pricing** — prices adapt to 18 countries/currencies
- **Dashboard** — test history, subscription status, quick stats
- **Dark/light mode** — persisted in localStorage

## Gotchas

- Run `pnpm run typecheck:libs` before `pnpm --filter @workspace/api-server run typecheck` if DB schema changed
- PDFKit MUST be in build.mjs externals, or the @swc/helpers bundling error crashes the server
- Firebase env vars (VITE_FIREBASE_*) fall back to hardcoded values if not set — Firebase frontend config is public
- Express 5 with `noImplicitReturns: true` requires explicit `return;` after all `res.json()` calls
- Navigate in wouter only accepts strings, not numbers — use `window.history.back()` for back navigation
- Quiz questions structure: `modules[].questions[]`, not a flat array

## User preferences

_Populate as the user provides explicit instructions._
