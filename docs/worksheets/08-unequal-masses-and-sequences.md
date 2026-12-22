# Worksheet 08 — Unequal Masses & Collision Sequences

**Scene:** `public/sample-scenes/sandbox-30-bodies.json` (plus custom 3-cart / 2-cart `rigid-1d` setup)  
**Model:** `rigid-1d` / `rigid-2d` (elastic, zero modelled contact duration)  
**Coordinate convention:** Right-handed plane, **`+x` right, `+y` up** | SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`)

> **Contact-model reminder:** Each pure rigid collision is a separate instantaneous event carrying an impulse area marker ($J = \Delta p$), with no peak force reported.

---

## Experiment 08A — Three Spaced Equal-Mass Carts

*Original practice problem (not an official past exam item).*

Set up three identical carts ($m_1 = m_2 = m_3 = m$) along a frictionless horizontal line with visible gaps between them:
- Cart 1: $u_1 = +3\,\text{m/s}$
- Cart 2: $u_2 = 0\,\text{m/s}$
- Cart 3: $u_3 = 0\,\text{m/s}$
- All collisions elastic ($e = 1$)

1. **Predict** the velocities after **Event 1** (Cart 1 hits Cart 2):
   - $v_1^{(1)} =$ _______________, $v_2^{(1)} =$ _______________, $v_3^{(1)} =$ _______________
2. **Predict** the velocities after **Event 2** (Cart 2 hits Cart 3):
   - $v_1^{(2)} =$ _______________, $v_2^{(2)} =$ _______________, $v_3^{(2)} =$ _______________
3. **Compare with Newton's Cradle (Worksheet 04):** How does having clear gaps between carts make the two sequential events distinct from simultaneous Hertzian contact in a tightly packed cradle?

---

## Experiment 08B — Light Cart Strikes a Heavy Stationary Cart

*Original practice problem (not an official past exam item).*

Configure an elastic head-on collision ($e = 1$):
- Cart A: $m_A = 1\,\text{kg}$, $u_A = +6\,\text{m/s}$
- Cart B: $m_B = 5\,\text{kg}$, $u_B = 0\,\text{m/s}$

1. **Predict:**
   - Post-impact velocity $v_A$ (`m/s`): _______________
   - Post-impact velocity $v_B$ (`m/s`): _______________
   - Initial kinetic energy $K_{\text{init}}$ (`J`): _______________
   - Kinetic energy transferred to Cart B, $K_{B,\text{final}}$ (`J`): _______________
   - Fraction of kinetic energy transferred, $K_{B,\text{final}} / K_{\text{init}}$: _______________
2. **Formula check:** Verify that the transfer fraction matches $\frac{4 m_A m_B}{(m_A + m_B)^2}$.
3. **Symmetry insight:** Without re-solving, predict the transfer fraction if the **heavy** cart ($5\,\text{kg}$) strikes the stationary **light** cart ($1\,\text{kg}$) elastically.

---

## Optional Sandbox Exploration

Open `sandbox-30-bodies.json` and observe how total momentum and total kinetic energy evolve across repeated elastic collisions inside a bounded arena. Check whether momentum stays constant during **wall** hits when `systemIncludesWalls` is `false`.
