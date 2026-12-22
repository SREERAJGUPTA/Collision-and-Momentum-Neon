# Worksheet 03 — Sticky Clay (Perfectly Inelastic Collisions)

**Scene:** `public/sample-scenes/sticky-clay.json`  
**Model:** `sticky-1d` ($e = 0$, bodies coalesce; zero modelled contact duration)  
**Coordinate convention:** Right-handed plane, **`+x` right, `+y` up** | SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`)

> **Energy language reminder:** Total energy is conserved. When clay lumps stick together, kinetic energy associated with relative motion is **converted to internal, thermal, sound, and deformation energy** (dissipated energy $K_{\text{loss}}$).

---

## Experiment 03A — Opposite-Direction Clay Lumps

*Original practice problem (not an official past exam item).*

Load `sticky-clay.json`:
- Lump A: $m_A = 3\,\text{kg}$, $u_A = +4\,\text{m/s}$
- Lump B: $m_B = 1\,\text{kg}$, $u_B = -2\,\text{m/s}$
- Sticky mode: `on` ($e = 0$)

1. **Predict** before pressing **Play**:
   - Combined final velocity $v$ (`m/s`): _______________
   - Initial kinetic energy $K_{\text{init}}$ (`J`): _______________
   - Final kinetic energy $K_{\text{final}}$ (`J`): _______________
   - Dissipated energy $K_{\text{loss}} = K_{\text{init}} - K_{\text{final}}$ (`J`): _______________
2. **Run and verify** in the studio.
3. **Reduced-mass cross-check:** Compute $\frac{1}{2}\mu(u_A - u_B)^2$, where $\mu = \frac{m_A m_B}{m_A + m_B}$. Compare with $K_{\text{loss}}$.

---

## Experiment 03B — Clay Lump Strikes a Stationary Target

*Original practice problem (not an official past exam item).*

Modify the masses and initial velocities in `sticky-1d` mode:
- Lump A: $m_A = 2\,\text{kg}$, $u_A = +3\,\text{m/s}$
- Lump B: $m_B = 4\,\text{kg}$, $u_B = 0\,\text{m/s}$
- Sticky mode: `on` ($e = 0$)

1. **Predict:**
   - Combined final velocity $v$ (`m/s`): _______________
   - Fraction of initial kinetic energy remaining, $K_{\text{final}} / K_{\text{init}}$: _______________
   - Fraction of initial kinetic energy converted to internal/deformation energy, $K_{\text{loss}} / K_{\text{init}}$: _______________
2. **Algebraic check:** Show symbolically that when a moving mass $m_A$ sticks to a stationary mass $m_B$:
   $$\frac{K_{\text{final}}}{K_{\text{init}}} = \frac{m_A}{m_A + m_B}$$
3. **Run and verify** in the studio.

---

## Reflection

- Under what condition is $100\%$ of the initial kinetic energy converted to internal/thermal/deformation energy in a 1D sticky collision?
- Does a pure `sticky-1d` impact report a peak force $F_{\text{peak}}$? Explain briefly.
