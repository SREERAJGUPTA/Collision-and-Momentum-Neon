# Worksheet 05 — Recoil & Internal Impulse

**Scene:** `public/sample-scenes/recoil-launcher.json`  
**Model:** `recoil` (internal equal-and-opposite impulse $J$, zero external force)  
**Coordinate convention:** Right-handed plane, **`+x` right, `+y` up** | SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`)

> **Contact-model reminder:** The recoil actuator models an **instantaneous internal impulse** of magnitude $J$ applied symmetrically ($-J$ to the left body, $+J$ to the right body). It does **not** report a peak force because duration is unmodelled.

---

## Key Principle

Because the impulse is **internal** to the two-body system:
- Total linear momentum is conserved: $P_{\text{final}} = P_{\text{init}}$.
- The centre-of-mass velocity $V_{\text{cm}}$ does not change.
- Total kinetic energy **increases** as stored internal (chemical, elastic, or mechanical) energy is converted into kinetic energy.

---

## Experiment 05A — Recoil From Rest

*Original practice problem (not an official past exam item).*

Load `recoil-launcher.json`:
- Left cart: $m_L = 1\,\text{kg}$, initial velocity $u_L = 0\,\text{m/s}$
- Right cart: $m_R = 3\,\text{kg}$, initial velocity $u_R = 0\,\text{m/s}$
- Internal impulse magnitude: $J = 3\,\text{N}\cdot\text{s}$ ($-3\,\text{N}\cdot\text{s}$ on left cart, $+3\,\text{N}\cdot\text{s}$ on right cart)

1. **Predict** before triggering the launcher:
   - Final velocities $v_L$ (`m/s`): _______________, $v_R$ (`m/s`): _______________
   - Total kinetic energy after separation $K$ (`J`): _______________
   - Centre-of-mass velocity $V_{\text{cm}}$ (`m/s`): _______________
2. **Run and verify** in the studio.
3. **Energy share check:** Compute the ratio $K_L / K_R$ and compare it to $m_R / m_L$. Explain why the lighter cart receives more kinetic energy even though both receive impulses of equal magnitude.

---

## Experiment 05B — Separation While Moving Together

*Original practice problem (not an official past exam item).*

Keep $m_L = 1\,\text{kg}$, $m_R = 3\,\text{kg}$, and $J = 3\,\text{N}\cdot\text{s}$, but give **both** carts an initial velocity of **$+2\,\text{m/s}$** (moving right together).

1. **Predict:**
   - Total momentum $P$ (`kg·m/s`): _______________
   - Final velocities $v_L$ (`m/s`): _______________, $v_R$ (`m/s`): _______________
   - Initial kinetic energy $K_{\text{init}}$ (`J`): _______________
   - Final kinetic energy $K_{\text{final}}$ (`J`): _______________
   - Energy supplied by the internal launcher $\Delta K = K_{\text{final}} - K_{\text{init}}$ (`J`): _______________
2. **Frame invariance check:** Compare the supplied energy $\Delta K$ in Experiment 05B with the final kinetic energy $K$ in Experiment 05A. Why are they identical?
3. **Run and verify** in the studio.
