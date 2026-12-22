# Teacher Quick-Start Guide

Sakura Atelier — Collision & Momentum Studio is a standalone, offline-capable interactive collision laboratory designed for **Grades 9–12, Physics Olympiad, and JEE Advanced** learners. It runs locally with no remote fonts, external CDNs, or network dependencies.

> **Disclosure:** This studio is an independent educational project. No PhET endorsement or formal classroom validation is claimed. All practice items in the worksheets and answer key are **original practice problems**, not official past examination questions.

---

## 1. Launching the Studio

1. Open a terminal in the project folder and start the local server (`npm run dev` for development or `npm run preview` after `npm run build`).
2. Load any bundled sample scene from `public/sample-scenes/*.json` using the scene picker or JSON import control.
3. Verify the right-handed coordinate convention with students before the first run: **`+x` right, `+y` up**, SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`).

---

## 2. Opening 5-Minute Hook (Opening Trial)

Load `opening-air-track.json`:
- Cart A: $m_A = 2\,\text{kg}$, $u_A = +3\,\text{m/s}$
- Cart B: $m_B = 1\,\text{kg}$, $u_B = 0\,\text{m/s}$
- Elastic rigid impact ($e = 1$)

Ask students to predict $v_A$ and $v_B$ before pressing **Play**. Expected results:
- $v_A = +1\,\text{m/s}$, $v_B = +4\,\text{m/s}$
- Total momentum $P = +6\,\text{kg}\cdot\text{m/s}$ (conserved)
- Total kinetic energy $K = 9\,\text{J}$ (conserved)
- Impulses: $J_A = -4\,\text{N}\cdot\text{s}$, $J_B = +4\,\text{N}\cdot\text{s}$

Point out that for pure rigid impact, the studio shows an **impulse area marker** only—**not** a peak force—because the modelled contact duration is zero.

---

## 3. Suggested 9-Lesson Sequence

| Lesson | Worksheet | Sample Scene | Core Concept |
| --- | --- | --- | --- |
| 1 | [`01-air-track-carts.md`](worksheets/01-air-track-carts.md) | `opening-air-track.json` | 1D momentum conservation, restitution $e$, both carts reversing |
| 2 | [`02-billiards-and-oblique-impact.md`](worksheets/02-billiards-and-oblique-impact.md) | `billiards-oblique.json` | Normal/tangential decomposition, $90^\circ$ elastic rule |
| 3 | [`03-sticky-clay.md`](worksheets/03-sticky-clay.md) | `sticky-clay.json` | Perfectly inelastic collisions ($e = 0$), dissipated energy |
| 4 | [`04-newtons-cradle.md`](worksheets/04-newtons-cradle.md) | `newtons-cradle.json` | Hertzian contact $F = k\delta^{3/2}$, sequential impulse |
| 5 | [`05-recoil-and-internal-impulse.md`](worksheets/05-recoil-and-internal-impulse.md) | `recoil-launcher.json` | Internal impulse, $P = \text{const}$ while $K$ increases |
| 6 | [`06-spring-separation.md`](worksheets/06-spring-separation.md) | `spring-separation.json` | Reduced mass $\mu$, release time $t_{\text{rel}}$, scaling laws |
| 7 | [`07-wall-bounce-and-impulse.md`](worksheets/07-wall-bounce-and-impulse.md) | `wall-force-time.json` | External wall impulse, rigid vs. compliant wall force curve |
| 8 | [`08-unequal-masses-and-sequences.md`](worksheets/08-unequal-masses-and-sequences.md) | `sandbox-30-bodies.json` | Multi-step chains, energy transfer fraction $4mM/(m+M)^2$ |
| 9 | [`09-centre-of-mass-and-frames.md`](worksheets/09-centre-of-mass-and-frames.md) | `com-reference-frame.json` | COM frame velocity reversal, König's theorem, frame-invariant $K_{\text{loss}}$ |

All numerical derivations and solutions—18 worksheet tasks plus 4 connected JEE-style challenge problems (**22 graded tasks** total)—live in [`docs/worksheets/ANSWER_KEY.md`](worksheets/ANSWER_KEY.md). Keep that file teacher-facing until after students submit predictions.

---

## 4. Bundled Sample Scenes (`public/sample-scenes/`)

| File | Model | Notes |
| --- | --- | --- |
| `opening-air-track.json` | `rigid-1d` | Opening trial ($2\,\text{kg}$ at $+3\,\text{m/s}$, $1\,\text{kg}$ at $0$, $e=1$) |
| `billiards-oblique.json` | `rigid-2d` | Oblique collision along $\hat{\mathbf{n}} = (0.6, 0.8)$ |
| `sticky-clay.json` | `sticky-1d` | Perfectly inelastic impact ($3\,\text{kg}$ at $+4$, $1\,\text{kg}$ at $-2$) |
| `newtons-cradle.json` | `cradle` | 5-ball Hertzian pendulum cradle ($0.10\,\text{kg}$ bobs) |
| `recoil-launcher.json` | `recoil` | $1\,\text{kg}$ and $3\,\text{kg}$ launcher with $J = 3\,\text{N}\cdot\text{s}$ |
| `spring-separation.json` | `spring` | $1\,\text{kg}$ and $3\,\text{kg}$, $k = 200\,\text{N/m}$, $x_0 = 0.10\,\text{m}$ |
| `wall-force-time.json` | `compliant-wall` | $1\,\text{kg}$ puck hitting undamped $k = 1000\,\text{N/m}$ wall at $2\,\text{m/s}$ |
| `sandbox-30-bodies.json` | `rigid-2d` | 30-body 2D collision sandbox inside a bounded arena |
| `com-reference-frame.json` | `rigid-1d` | Pair matching Exp 09B / opening trial for COM frame inspection |
| `invalid-negative-mass.json` | `rigid-1d` | **Deliberately invalid** (`mass: -2`, `restitution: 1.5`) for QA import-rejection testing |

---

## 5. Common Student Misconceptions to Surface

1. **"Energy vanishes in an inelastic collision."** Coach students to say *kinetic energy is converted to internal, thermal, sound, or deformation energy* (dissipated energy).
2. **"A rigid collision has a huge force I can read from the graph."** Reinforce that a zero-duration rigid impact only defines **impulse** $J = \Delta p$. To measure $F_{\text{peak}}$ and contact duration, switch to a compliant contact model (`cradle`, `spring`, or `compliant-wall`).
3. **"Momentum is always conserved even with walls."** Toggle `systemIncludesWalls` conceptually: when the system contains only the puck, the wall supplies an **external impulse** $J_x \ne 0$.
4. **"In a sticky collision, both objects lose all kinetic energy."** They only lose all kinetic energy if total momentum is zero ($V_{\text{cm}} = 0$). Otherwise, $K_{\text{final}} = \frac{1}{2}(m_A+m_B)V_{\text{cm}}^2$ remains.
5. **"Doubling spring compression doubles release time."** Release time depends only on $\sqrt{\mu/k}$, not on compression $x_0$ (Exp 06B).

---

## 6. Assessment & Classroom Pacing Tips

- Require students to fill in **Prediction** rows before pressing **Play** on every worksheet.
- For Grade 9–10 cohorts, assign Experiments A & B of Worksheets 01, 03, 05, 07 (rigid part), and 08A.
- For Grade 11–12, Olympiad, and JEE Advanced cohorts, include all 9 worksheets plus the 4 connected JEE-style challenge items at the end of `ANSWER_KEY.md`.
- See [`MODEL_ASSUMPTIONS.md`](MODEL_ASSUMPTIONS.md) for full formula derivations and solver boundaries.
