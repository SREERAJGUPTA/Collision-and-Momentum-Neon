# Verification & QA Report — Sakura Atelier Collision & Momentum Studio

**Date:** 2026-12-20  
**Build Tooling:** Node.js `v26.15.0` · npm `11.21.3` · Vite `6.4.6` · TypeScript `5.7.2` · Vitest `2.1.9` · Playwright-core `1.58.2`

## 1. Test Totals Summary

| Suite | Passed | Failed | Untested / Unavailable |
|---|---:|---:|---|
| Vitest physics, sample scene, replay & CSV (`3` files) | **27** | 0 | 0 |
| Independent analytic fixture records (`docs/verification-results.json`) | **25** | 0 | 0 |
| Playwright E2E — Chromium `159.0.8154.108` | **25** | 0 | 0 |
| Playwright E2E — WebKit `27.2` | **5** | 0 | 0 |
| Playwright E2E — Firefox | 0 | 0 | **Unavailable** (`firefox.exe` absent in local `ms-playwright/firefox-1589`) |
| **Total Executed Automated Tests** | **57** | **0** | **Firefox binary unavailable** |

> Note: The Playwright `chrome-win64` bundled binary returned `spawn UNKNOWN` in this Windows environment; Chromium verification ran on the installed system Google Chrome `159.0.8154.108`.

## 2. Host Hardware & Environment

- **OS / Arch:** Windows (`win32`, `x64`)
- **CPU:** Intel(R) Core(TM) i5-8300H CPU @ 2.30GHz (8 logical processors)
- **RAM:** 15.8 GB
- **Viewports Tested:** `1366×768` (desktop), `1024×768` (tablet), `683×384` (200% zoom equivalent), `390×844` (mobile)
- **Nested Subpath Served:** `/collision-momentum-studio/` (local HTTP server)

## 3. Physics Accuracy Highlights

- **Isolated hard-contact & closed-form spring fixtures (21 records):** relative error `0` to `1.78 × 10⁻¹⁵` (well under the `1 × 10⁻⁸` requirement).
- **Newton's Cradle 5-ball Hertzian chain (`k = 5 × 10⁶ N/m^(3/2)`, `6°`, `dt = 10⁻⁵ s` vs `5 × 10⁻⁶ s`):** energy drift `0.00015%` (target `< 0.1%`), peak-force timestep-halving convergence `0.00056%` (target `< 0.5%`).
- **Compliant linear spring wall (`m = 1 kg`, `k = 1000 N/m`, `v = 2 m/s`, `c = 0`):** `δ_max = 0.06325 m`, `Δt = 0.09938 s`, `F_peak = 63.25 N`, `|J| = 4.000 N·s` (`maxRelError = 0.034%`, target `< 0.5%`).
- **Adversarial & invariant tests:** `±100 m/s` `0.1 m` anti-tunnelling inside `1/30 s` frame, exact tangency/grazing zero false impulse, separating pair zero extra impulse, finite wall endpoint cap collision, simultaneous corner contact island solver, `30/60/120 Hz` equivalence, Galilean boost invariance, uniform mass scaling, invalid JSON rejection, and sample-scene schema checks (`9` valid pass, `1` invalid rejected).

## 4. Performance Benchmarks (Chromium `159`, `1366×768`)

| Scenario | FPS | Frame Render Time | Events | Peak Cols/Step | Energy Drift | JS Heap |
|---|---:|---:|---:|---:|---:|---:|
| 10-body active bench | **59.7 fps** | 1.8 ms | 0 | 0 | `0` | 10.9 MB |
| 30-body active sandbox | **60.1 fps** | 2.4 ms | 78 | 6 | `4.26 × 10⁻¹⁴ J` | 13.6 MB |
| 60-body stress scene | **60.1 fps** | 2.8 ms | 113 | 5 | `2.84 × 10⁻¹⁴ J` | 16.2 MB |

- **p95 input-to-paint latency:** **`24.4 ms`** (target `< 50 ms` on desktop).

## 5. Visual Inspection Findings & Fixes Applied

1. **Sample scene schema mismatch caught by `sample-scenes.test.ts`:** Normalized `newtons-cradle.json`, `spring-separation.json`, `recoil-launcher.json`, `wall-force-time.json`, `sandbox-30-bodies.json`, and updated `ballRadius` in `buildNewtonsCradle` from `0.045 m` to `0.05 m` so all valid scenes sit inside classroom limits (`[0.05, 0.5] m`).
2. **Spring initial peak force sampling (`src/physics/springSolver.ts`):** Seeded `peakForce` at `tStart` so closed-form peak force matches `k · x₀` to machine precision.
3. **Mobile `390×844` drawer overlap (`src/styles/app.css`):** Changed `.measurement-dock` on screens `≤ 640 px` to a clean bottom sheet (`height: 54vh; bottom: 0`) so it no longer overlaps the wrapped header bar.
4. **Newton's cradle framing & Magnified Hertz Overlap inset (`src/experiments/investigations.ts`, `src/renderer/canvasRenderer.ts`):** Adjusted default camera to `{ centerX: 0, centerY: 0.25, scalePxPerM: 520 }` so the full cradle frame fits, and increased inset box height to `92 px` so `δ_max` text never touches the circles.
5. **Scale legend box width & vector label staggering (`src/renderer/canvasRenderer.ts`):** Measured exact chip widths so `→ v`, `→ p`, and `→ J` never clip; staggered `J`, `p`, `COM`, and `Mean` labels; suppressed dense per-event `J=` text labels when `bodies.length > 10`; placed cream pill backing on the 2D ghost contact normal label.

Rebuilt and re-verified `30/30` E2E tests plus visual re-inspection of the updated screenshots (`04`, `05`, `06`, `14`, `16`).

## 6. Model Boundaries & Honest Limitations

- **Untested contexts:** Firefox (`firefox.exe` absent in local Playwright cache), physical touch tablet/iOS Safari hardware, screen-reader voice output (NVDA/VoiceOver), and real classroom field trials.
- **Physics scope:** Planar translational dynamics only — no 3D rigid bodies, no spin/angular momentum for off-axis free merges, no polygon mesh collisions, and no fluids.
- **Newton's cradle:** Small-angle approximation (`θ ≤ 10°`) with Hertzian compression-only contacts; larger release angles are rejected by validation.
- **Offline cache:** Service Worker registered cleanly under `/collision-momentum-studio/`; offline reload after network disconnect was not simulated separately in headless WebKit.
- **No endorsement claimed:** Original educational project; not endorsed by PhET and not validated in a classroom study.
