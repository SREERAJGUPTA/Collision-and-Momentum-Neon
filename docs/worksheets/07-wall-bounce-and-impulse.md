# Worksheet 07 — Wall Bounce & Impulse (Rigid vs. Compliant Wall)

**Scene:** `public/sample-scenes/wall-force-time.json`  
**Model:** Rigid wall impulse (`rigid-2d`) contrasted with **finite-duration undamped compliant wall** (`compliant-wall`)  
**Coordinate convention:** Right-handed plane, **`+x` right, `+y` up** | SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`)

> **Contact-model contrast:**
> - **Rigid wall (Exp 07A):** zero modelled duration $\implies$ reports **impulse area marker** $J_x$ only, **NO peak force**.
> - **Compliant wall (Exp 07B):** finite duration with linear stiffness $F = k\delta$ $\implies$ reports **measured force curve** $F(t)$, peak force $F_{\text{peak}}$, maximum compression $\delta_{\max}$, duration $t_{\text{contact}}$, and impulse $\int F\,dt$.

---

## System Boundary Note

When `systemIncludesWalls` is **`false`**, the wall lies *outside* the puck system, so the puck's momentum is **not** conserved: $\Delta p_x = J_x$ is an **external impulse** supplied by the wall. When `systemIncludesWalls` is **`true`**, the Earth-attached wall absorbs $-J_x$, closing the momentum ledger.

---

## Experiment 07A — Oblique Inelastic Bounce off a Vertical Rigid Wall

*Original practice problem (not an official past exam item).*

A puck of mass $m = 0.20\,\text{kg}$ approaches a fixed vertical rigid wall from the left with velocity $\mathbf{u} = (4, 3)\,\text{m/s}$. The wall is frictionless and has normal restitution **$e = 0.5$**.

1. **Predict:**
   - Outgoing velocity $\mathbf{v} = (v_x, v_y)$ (`m/s`): _______________
   - Normal impulse delivered by the wall, $J_x$ (`N·s`): _______________
   - Tangential impulse $J_y$ (`N·s`): _______________
   - Kinetic energy converted to internal/thermal/deformation energy, $K_{\text{loss}}$ (`J`): _______________
2. **Conceptual check:** Does this rigid wall model define a peak force $F_{\text{peak}}$? Explain why only $J_x$ is meaningful here.

---

## Experiment 07B — Head-On Bounce off an Undamped Compliant Wall

*Original practice problem (not an official past exam item).*

Load `wall-force-time.json`:
- Puck mass: $m = 1\,\text{kg}$
- Incoming normal speed: $u_n = 2\,\text{m/s}$ (perpendicular to the wall)
- Wall stiffness: $k = 1000\,\text{N/m}$ (undamped linear Hookean contact, $F = k\delta$, so elastic rebound)

1. **Predict** from simple harmonic motion during contact ($\omega = \sqrt{k/m}$):
   - Maximum compression $\delta_{\max} = u_n / \omega$ (`m`): _______________
   - Contact duration $t_{\text{contact}} = \pi / \omega$ (`s`): _______________
   - Peak contact force $F_{\text{peak}} = k\,\delta_{\max} = m u_n \omega$ (`N`): _______________
   - Magnitude of total impulse $|J| = \int_0^{t_{\text{contact}}} F(t)\,dt$ (`N·s`): _______________
2. **Run and verify** the measured $F(t)$ curve. Compare the shape of $F(t)$ (a half-sine pulse) with a rigid impulse marker.
3. **Energy check:** Because the wall is undamped, how does the final kinetic energy compare to the initial kinetic energy?
