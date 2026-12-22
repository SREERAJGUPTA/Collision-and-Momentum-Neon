# Worksheet 09 — Centre of Mass & Inertial Reference Frames

**Scene:** `public/sample-scenes/com-reference-frame.json`  
**Model:** `rigid-1d` (zero modelled contact duration)  
**Coordinate convention:** Right-handed plane, **`+x` right, `+y` up** | SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`)

> **Key idea:** Switching to the **centre-of-mass (COM) frame** (moving at constant $\mathbf{V}_{\text{cm}}$) transforms every two-body collision into a symmetric head-on event where total momentum is **zero** and each body's speed simply reverses and scales by $e$.

---

## Experiment 09A — Locating the Centre of Mass & Its Velocity

*Original practice problem (not an official past exam item).*

Two particles lie on the $x$-axis at $t = 0$:
- Particle 1: $m_1 = 1\,\text{kg}$ at $x_1 = 0\,\text{m}$, velocity $u_1 = +4\,\text{m/s}$
- Particle 2: $m_2 = 3\,\text{kg}$ at $x_2 = 4\,\text{m}$, velocity $u_2 = 0\,\text{m/s}$

1. **Calculate** the initial centre-of-mass position $R_{\text{cm}}$ (`m`).
2. **Calculate** the centre-of-mass velocity $V_{\text{cm}}$ (`m/s`).
3. **Verify:** If no external forces act, where is the centre of mass at $t = 2\,\text{s}$? Check both directly via $R_{\text{cm}}(0) + V_{\text{cm}} t$ and by updating $x_1(2)$ and $x_2(2)$.

---

## Experiment 09B — Opening Trial Viewed From the COM Frame

*Original practice problem (not an official past exam item).*

Load `com-reference-frame.json` (same parameters as the Opening Trial: $m_A = 2\,\text{kg}$, $u_A = +3\,\text{m/s}$; $m_B = 1\,\text{kg}$, $u_B = 0\,\text{m/s}$; elastic $e = 1$).

1. **Calculate** the COM frame velocity $V_{\text{cm}}$ (`m/s`).
2. **Transform** incoming velocities to the COM frame ($u_i^* = u_i - V_{\text{cm}}$):
   - $u_A^* =$ _______________ `m/s`
   - $u_B^* =$ _______________ `m/s`
   - Total momentum in COM frame $P_{\text{com}} = m_A u_A^* + m_B u_B^* =$ _______________ `kg·m/s`
3. **Collide in the COM frame** (elastic reversal, $v_i^* = -u_i^*$):
   - $v_A^* =$ _______________ `m/s`
   - $v_B^* =$ _______________ `m/s`
4. **Transform back to the lab frame** ($v_i = v_i^* + V_{\text{cm}}$) and verify they match the Opening Trial ($v_A = +1\,\text{m/s}$, $v_B = +4\,\text{m/s}$).
5. **Energy decomposition (König's theorem):** Compute $K_{\text{lab}}$, $K_{\text{com}}$, and the bulk kinetic energy $\frac{1}{2}(m_A + m_B)V_{\text{cm}}^2$. Verify $K_{\text{lab}} = K_{\text{com}} + \frac{1}{2}M V_{\text{cm}}^2$.

| Quantity | Value (SI units) |
| --- | --- |
| $V_{\text{cm}}$ | |
| $u_A^*, u_B^*$ | |
| $v_A^*, v_B^*$ | |
| $P_{\text{com}}$ | |
| $K_{\text{lab}}$ | |
| $K_{\text{com}}$ | |
| $\frac{1}{2}(m_A + m_B) V_{\text{cm}}^2$ | |

---

## Reflection

- Why can only $K_{\text{com}}$—never $\frac{1}{2} M V_{\text{cm}}^2$—be converted to internal/thermal/deformation energy during an internal collision?
