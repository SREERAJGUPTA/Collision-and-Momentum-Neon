# Sakura Atelier — Collision & Momentum Studio

A standalone, offline-capable educational physics laboratory for Grades 9–12, Olympiad, and JEE Advanced learners. Built with pure TypeScript, React 18, Vite 6, and an orthographic HTML5 Canvas engine using the warm ivory, cream, Sakura pink, champagne gold, deep navy, and restrained teal **Sakura Atelier** aesthetic.

> **Disclaimer:** This is an independent educational build inspired by published mechanics learning objectives. It is **not** endorsed by PhET Interactive Simulations and makes **no** claim of classroom validation. All practice problems are **original practice problems**, not official past JEE exam questions.

## Runtime & Reproduction Commands

Verified runtime environment:
- **Node.js**: `v26.15.0`
- **npm**: `11.21.3` (on Windows PowerShell with script execution restricted, invoke `npm.cmd` and `npx.cmd`)

```bash
# Install exact locked dependencies
npm install

# Start local dev server
npm run dev

# Run independent physics, sample scene, replay & CSV verification tests (Vitest)
npm test

# Type-check and build static production bundle (base: './' for subpath hosting)
npm run build

# Preview production build locally
npm run preview

# Run multi-browser E2E, visual screenshot & performance verification (requires Playwright browsers)
npm run e2e
```

### Windows TLS Note
If your environment requires Windows system root certificates for `npm ci`, prefix the command with:
```powershell
$env:NODE_OPTIONS='--use-system-ca'; npm.cmd ci
```

## Subpath Deployment (GitHub Pages)

`vite.config.ts` sets `base: './'` and `public/sw.js` caches only relative paths (`./`, `./index.html`, `./assets/...`). Extract `Collision-Momentum-Studio-Pages.zip` directly to a GitHub Pages branch/directory (with `index.html` at the root) and it runs under any project subpath (e.g. `https://<user>.github.io/<repo>/`) with zero accounts, remote fonts, external APIs, or runtime image generation.

## Architecture Overview

- **`src/physics/`**: Pure double-precision SI physics engine (`m, s, kg, N, J`, right-handed `+x` right, `+y` up) with zero DOM/React dependencies:
  - `toi.ts` — Analytic continuous collision detection (Citardauq quadratic root for planar disks, 1D cart intervals, finite wall faces + endpoint caps).
  - `broadphase.ts` — Swept AABB sort-and-sweep broadphase for 30–60 body arenas.
  - `rigidSolver.ts` — Event-driven impulse solver with deterministic Projected Gauss-Seidel contact islands, explicit sticky-merge mode, and bounded floor friction.
  - `springSolver.ts` — Closed-form harmonic oscillator for isolated spring separation and converged Velocity-Verlet fallback with friction/walls.
  - `compliantSolver.ts` — Compression-only linear spring wall (Exp 07) and small-angle (`θ ≤ 10°`) Hertzian Newton's cradle (Exp 04).
  - `recoilSolver.ts` — Internal impulse launcher with energy-reservoir guardrails and externally held support toggle (Exp 05).
  - `metrics.ts` & `validation.ts` — Conserved quantities (`P, K, Rcm, Vcm`, `null` COM when empty), energy ledger (never "energy destroyed"), Galilean observer transforms, and strict JSON/range validation.
- **`src/store/`**: Deterministic command store (`studioStore.ts`) separating authoring Undo/Redo from timeline playback, preserving state across Explore/Measure/Explain switches, and multi-branch Replay Time Machine (`history.ts`) with exact `t−` / `t+` event sides and a 60 s bounded dense-sample budget.
- **`src/experiments/`**: All 9 editable investigations + Blank Bench + 30/60-body sandboxes (`investigations.ts`) and all 22 graded tasks (`challenges.ts`: 18 module + 4 connected JEE challenges).
- **`src/renderer/`**: High-DPI orthographic Canvas renderer (`canvasRenderer.ts`, `camera.ts`) compositing original local visual shells (`public/assets/shells/`) strictly within numerical collider bounds.
- **`src/components/`**: Modular React UI with `44 px` minimum touch targets, keyboard alternatives, `standard` / `high-contrast` / `greyscale` themes, reduced-motion mode, and on-demand `aria-live` announcements.

## Classroom Handover & Documentation

- `docs/MODEL_ASSUMPTIONS.md` — Equations, contact assumptions, solver modes, and explicit non-goals.
- `docs/TEACHER_QUICKSTART.md` — Explore/Measure/Explain workflow, Teacher Controls, and exports.
- `docs/worksheets/01-*.md` to `09-*.md` — Nine printable student worksheets.
- `docs/worksheets/ANSWER_KEY.md` — Separate complete worked answer key for all 22 graded tasks.
- `docs/REQUIREMENT_MATRIX.md` / `.json` — Page-by-page traceability matrix.
- `docs/VERIFICATION_REPORT.md` — Real test totals, host specs, performance timings, and known limitations.
- `docs/verification-results.json` — Machine-readable physics acceptance fixture results.
- `public/sample-scenes/*.json` — 9 valid sample scenes + 1 deliberately invalid QA scene.

## Model Boundaries (Explicit Non-Goals)

- Planar translational dynamics only — **no** 3D rigid-body dynamics, **no** spin/angular momentum for off-axis free merges, **no** arbitrary polygon meshes, and **no** fluid simulation.
- Newton's cradle uses a documented small-angle approximation (`θ ≤ 10°`) with Hertzian compression-only contacts.
- Pure rigid impacts record zero modelled duration and never invent a peak force; use the Force-Time Lab (Exp 07), Spring Separation (Exp 06), or Newton's Cradle (Exp 04) for finite-duration force curves.
- See `LICENSE` and `THIRD_PARTY_LICENSES.md` for licence notices.
