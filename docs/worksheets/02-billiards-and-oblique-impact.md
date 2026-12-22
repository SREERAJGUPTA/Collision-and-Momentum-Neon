# Worksheet 02 — Billiards & Oblique 2D Impact

**Scene:** `public/sample-scenes/billiards-oblique.json`  
**Model:** `rigid-2d` (frictionless, non-rotating discs; zero modelled contact duration)  
**Coordinate convention:** Right-handed plane, **`+x` right, `+y` up** | SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`)

> **Contact-model reminder:** Pure rigid impact is instantaneous. Only the **impulse vector/area marker** along the line of centres $\hat{\mathbf{n}}$ is defined; no peak contact force is reported.

---

## Key Principle

At contact between two frictionless discs, let $\hat{\mathbf{n}}$ be the unit vector pointing from centre $A$ to centre $B$.
- **Normal direction ($\hat{\mathbf{n}}$):** Momentum exchanges via normal impulse $j$ governed by restitution $e$.
- **Tangential direction ($\hat{\mathbf{t}} \perp \hat{\mathbf{n}}$):** Zero tangential impulse; each disc retains its pre-impact tangential velocity component.

---

## Experiment 02A — Elastic Oblique Impact of Equal Masses

*Original practice problem (not an official past exam item).*

Two identical frictionless discs ($m_A = m_B = 1\,\text{kg}$) collide elastically ($e = 1$) along the unit contact normal $\hat{\mathbf{n}} = (0.6, 0.8)$:
- Initial velocity of disc A: $\mathbf{u}_A = (5, 0)\,\text{m/s}$
- Initial velocity of disc B: $\mathbf{u}_B = (0, 0)\,\text{m/s}$

1. **Decompose** $\mathbf{u}_A$ into normal component $u_{An} = \mathbf{u}_A \cdot \hat{\mathbf{n}}$ and tangential component $\mathbf{u}_{At} = \mathbf{u}_A - u_{An}\hat{\mathbf{n}}$.
2. **Predict** the outgoing velocities $\mathbf{v}_A$ and $\mathbf{v}_B$ in `m/s`.
3. **Orthogonality check:** Compute the dot product $\mathbf{v}_A \cdot \mathbf{v}_B$. What is the angle between the outgoing paths?
4. **Run** `billiards-oblique.json` and confirm both velocity vectors and total momentum $\mathbf{P}$.

| Quantity | Prediction | Studio Readout |
| --- | --- | --- |
| $\mathbf{v}_A$ (`m/s`) | | |
| $\mathbf{v}_B$ (`m/s`) | | |
| $\mathbf{v}_A \cdot \mathbf{v}_B$ (`m²/s²`) | | |
| Total momentum $\mathbf{P}$ (`kg·m/s`) | | |

---

## Experiment 02B — Inelastic Oblique Impact ($e = 0.5$)

*Original practice problem (not an official past exam item).*

Repeat Experiment 02A with the same masses, initial velocities, and normal $\hat{\mathbf{n}} = (0.6, 0.8)$, but change the restitution coefficient to **$e = 0.5$**.

1. **Predict** $\mathbf{v}_A$ and $\mathbf{v}_B$ (`m/s`). Which velocity component changes compared with Experiment 02A, and which stays identical?
2. **Predict** the kinetic energy converted to internal/thermal/deformation energy, $K_{\text{loss}}$ (`J`).
3. **Run and verify** $\mathbf{v}_A$, $\mathbf{v}_B$, $K_{\text{loss}}$, and total momentum $\mathbf{P}$ (`kg·m/s`).
4. **Angle check:** Compute $\mathbf{v}_A \cdot \mathbf{v}_B$ for $e = 0.5$. Is the angle between the outgoing paths acute, right, or obtuse?

---

## Reflection

- Explain why total momentum $\mathbf{P}$ is still $(5, 0)\,\text{kg}\cdot\text{m/s}$ in Experiment 02B even though $K_{\text{loss}} > 0$.
- Why must real billiard balls with spin and cloth friction deviate from the exact $90^\circ$ elastic rule?
