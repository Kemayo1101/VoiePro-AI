---
name: VoiePro Firebase config
description: Firebase frontend config is public — embed with fallbacks, no env vars needed
---

Firebase client-side config (apiKey, authDomain, projectId, etc.) is intentionally public — it's used to identify the Firebase project, not to authenticate. It's safe to embed in source.

**Why:** VITE_FIREBASE_* env vars are not guaranteed to be set in all environments (dev, preview, prod). Embedding the values as `?? "fallback"` in firebase.ts ensures the app always works.

**How to apply:** In `artifacts/voiepro/src/lib/firebase.ts`, use `import.meta.env.VITE_FIREBASE_API_KEY ?? "AIzaSyDKuviqcx2_8rnG7nLym53m-t08szp-4NQ"` pattern for all 6 Firebase config fields.
