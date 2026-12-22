# Worksheet 06 — Spring Separation (Finite-Duration Compliant Launch)

**Scene:** `public/sample-scenes/spring-separation.json`  
**Model:** `spring` (**finite-duration ideal Hookean spring**, $F = k x$)  
**Coordinate convention:** Right-handed plane, **`+x` right, `+y` up** | SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`)

> **Contact-model reminder:** Because the spring pushes the carts apart over a **finite duration**, the studio reports a **measured force curve** $F(t)$, peak force $F_{\text{peak}} = k x_0$, and exact release time $t_{\text{rel}}$ when the spring reaches its natural length.

---

## Key Formulas

For two blocks of masses $m_L$ and $m_R$ connected by a massless spring of stiffness $k$ (`N/m`), initially compressed by $x_0$ (`m`) and released from rest:

- Stored elastic potential energy: $U_0 = \frac{1}{2}k x_0^2$
- Peak force (at release $t = 0$): $F_{\text{peak}} = k x_0$
- Reduced mass: $\mu = \frac{m_L m_R}{m_L + m_R}$
- Quarter-period release time: $t_{\text{rel}} = \frac{\pi}{2\sqrt{k/\mu}}$

---

## Experiment 06A — Baseline Spring Separation

*Original practice problem (not an official past exam item).*

Load `spring-separation.json`:
- Left cart: $m_L = 1\,\text{kg}$, initial velocity $0\,\text{m/s}$
- Right cart: $m_R = 3\,\text{kg}$, initial velocity $0\,\text{m/s}$
- Spring stiffness: $k = 200\,\text{N/m}$, initial compression: $x_0 = 0.10\,\text{m}$

1. **Calculate** before pressing **Play**:
   - Stored elastic energy $U_0$ (`J`): _______________
   - Peak restoring force $F_{\text{peak}}$ (`N`): _______________
   - Reduced mass $\mu$ (`kg`): _______________
   - Final velocities $v_L$ (`m/s`, exact radical & decimal): _______________
   - Final velocities $v_R$ (`m/s`, exact radical & decimal): _______________
   - Release time $t_{\text{rel}}$ (`s`): _______________
2. **Run and verify** the velocity readouts and the measured $F(t)$ curve.
3. **Momentum check:** Verify $m_L v_L + m_R v_R = 0$ after separation.

---

## Experiment 06B — Doubling the Compression

*Original practice problem (not an official past exam item).*

Keep $m_L = 1\,\text{kg}$, $m_R = 3\,\text{kg}$, and $k = 200\,\text{N/m}$, but double the initial compression to **$x_0 = 0.20\,\text{m}$**.

1. **Predict the scaling ratios** relative to Experiment 06A:
   - Stored elastic energy $U$ (`J`) and ratio $U_B / U_A$: _______________
   - Final speeds $|v_L|, |v_R|$ and ratio $v_B / v_A$: _______________
   - Peak force $F_{\text{peak}}$ (`N`) and ratio $F_B / F_A$: _______________
   - Release time $t_{\text{rel}}$ (`s`) and ratio $t_B / t_A$: _______________
2. **Run and verify.** Explain physically why doubling the compression produces **twice** the restoring force and **twice** the speed, yet takes the **exact same** time to reach natural length.
