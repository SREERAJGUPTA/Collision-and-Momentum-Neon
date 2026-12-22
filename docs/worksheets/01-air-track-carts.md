# Worksheet 01 — Air-Track Carts (1D Rigid Impact)

**Scene:** `public/sample-scenes/opening-air-track.json`  
**Model:** `rigid-1d` (frictionless horizontal track, zero modelled contact duration)  
**Coordinate convention:** Right-handed plane, **`+x` right, `+y` up** | SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`)

> **Contact-model reminder:** Pure rigid impact has **zero modelled duration**. Read the **impulse area marker** ($J = \Delta p$), **not** a peak force.

---

## Warm-Up Observation — Opening Trial

Before changing any parameter, run `opening-air-track.json` as loaded:
- Cart A: $m_A = 2\,\text{kg}$, $u_A = +3\,\text{m/s}$
- Cart B: $m_B = 1\,\text{kg}$, $u_B = 0\,\text{m/s}$
- Restitution: $e = 1$ (perfectly elastic)

Record your observed values after the collision:

| Quantity | Measured Value (with SI units) |
| --- | --- |
| Post-impact velocity $v_A$ | |
| Post-impact velocity $v_B$ | |
| Total linear momentum $P$ | |
| Total kinetic energy $K$ | |
| Impulse on Cart A, $J_A$ | |
| Impulse on Cart B, $J_B$ | |

Check: Why is $J_A + J_B = 0$? Does the simulation report a peak force $F_{\text{peak}}$ for this rigid collision? Explain why or why not.

---

## Experiment 01A — Partially Inelastic Head-On Collision

*Original practice problem (not an official past exam item).*

Keep the opening masses and initial velocities, but set the coefficient of restitution to **$e = 0.5$**:
- Cart A: $m_A = 2\,\text{kg}$, $u_A = +3\,\text{m/s}$
- Cart B: $m_B = 1\,\text{kg}$, $u_B = 0\,\text{m/s}$
- Restitution: $e = 0.5$

1. **Predict** (before running the studio):
   - Total momentum $P$ (`kg·m/s`): _______________
   - Relative speed of separation $v_B - v_A$ (`m/s`): _______________
   - Final velocities $v_A$ (`m/s`): _______________, $v_B$ (`m/s`): _______________
   - Dissipated energy (kinetic energy converted to internal/thermal/deformation energy) $K_{\text{loss}}$ (`J`): _______________
2. **Run and verify** in the studio. Record any discrepancy between your prediction and the readout.
3. **Explain:** Compare $v_B - v_A$ for $e = 0.5$ with the Opening Trial ($e = 1$). Why is total momentum unchanged while kinetic energy decreases?

---

## Experiment 01B — Opposite Velocities Where Both Carts Reverse

*Original practice problem (not an official past exam item).*

Configure an elastic collision ($e = 1$) between two carts moving toward each other:
- Cart A: $m_A = 1\,\text{kg}$, $u_A = +4\,\text{m/s}$
- Cart B: $m_B = 3\,\text{kg}$, $u_B = -2\,\text{m/s}$
- Restitution: $e = 1$

1. **Predict** (before running the studio):
   - Total momentum $P$ (`kg·m/s`): _______________
   - Centre-of-mass velocity $V_{\text{cm}}$ (`m/s`): _______________
   - Post-impact velocities $v_A$ (`m/s`): _______________, $v_B$ (`m/s`): _______________
2. **Run and verify.** Do **both** carts reverse direction? How can both reverse direction when the net momentum is negative ($P < 0$)?
3. **Impulse check:** Compute $J_A = m_A(v_A - u_A)$ and $J_B = m_B(v_B - u_B)$. Verify that they match the impulse area markers and sum to zero.

---

## Reflection

- State the condition on restitution $e$ for kinetic energy to be conserved in a 1D rigid collision.
- For **Experiment 01A**, account for where $K_{\text{loss}}$ goes in terms of energy transformation and total energy conservation.
