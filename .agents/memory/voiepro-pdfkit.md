---
name: VoiePro PDFKit bundling
description: PDFKit and its dependency chain cannot be bundled by esbuild — must be externalized
---

PDFKit pulls in fontkit → brotli → @swc/helpers. Even though @swc/* is already in the esbuild externals list, fontkit and brotli must also be explicitly added or the runtime crashes with `Cannot find module '@swc/helpers/cjs/_define_property.cjs'`.

**Why:** esbuild bundles fontkit inline but fontkit's dependency brotli uses CJS require() chains that reference @swc/helpers which is external — the bundle has a dangling reference at runtime.

**How to apply:** In `artifacts/api-server/build.mjs`, ensure `external` includes: `"pdfkit"`, `"fontkit"`, `"brotli"` in addition to the existing `"@swc/*"` entry.
