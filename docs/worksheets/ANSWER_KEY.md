# Teacher Answer Key & Connected Challenge Set

This answer key provides exact analytical derivations and SI-unit answers for all **22 graded tasks**:
- **18 worksheet experiments** (`Exp 01A` through `Exp 09B`)
- **4 connected JEE-style challenge problems** (`JEE 01` through `JEE 04`)

A **Reference Warm-Up (Opening Trial)** is also included at the top for classroom launch.

> **Attribution & Disclosure:** All problems in this key and the accompanying worksheets are **original practice problems (not official past exam items)**, including the four JEE-style challenges. No PhET endorsement or classroom validation is claimed.
>
> **Conventions:** SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`, `kg·m/s`), right-handed plane (`+x` right, `+y` up). Decreases in kinetic energy during inelastic impacts are always described as **kinetic energy converted to internal/thermal/deformation energy** (dissipated energy $K_{\text{loss}}$). Pure rigid impacts define impulse area only (**no peak force**); compliant contact models define finite duration and a measured force curve.

---

## Reference Warm-Up — Opening Trial (Ungraded Baseline)

**Setup:** `opening-air-track.json` — $m_A = 2\,\text{kg}$, $u_A = +3\,\text{m/s}$; $m_B = 1\,\text{kg}$, $u_B = 0\,\text{m/s}$; pure rigid elastic impact ($e = 1$).

- Momentum: $P = m_A u_A + m_B u_B = 2(3) + 1(0) = +6\,\text{kg}\cdot\text{m/s}$.
- Kinetic energy: $K = \frac{1}{2}(2)(3)^2 + 0 = 9\,\text{J}$.
- Elastic velocities:
  $$v_A = \frac{(2)(3) + 0 - (1)(1)(3 - 0)}{2 + 1} = \frac{3}{3} = +1\,\text{m/s}$$
  $$v_B = \frac{(2)(3) + 0 + (2)(1)(3 - 0)}{2 + 1} = \frac{12}{3} = +4\,\text{m/s}$$
- Verification: $P_{\text{final}} = 2(1) + 1(4) = +6\,\text{kg}\cdot\text{m/s}$; $K_{\text{final}} = \frac{1}{2}(2)(1)^2 + \frac{1}{2}(1)(4)^2 = 1 + 8 = 9\,\text{J}$.
- Impulses: $J_A = m_A(v_A - u_A) = 2(1 - 3) = -4\,\text{N}\cdot\text{s}$; $J_B = m_B(v_B - u_B) = 1(4 - 0) = +4\,\text{N}\cdot\text{s}$.
- Contact model note: Zero modelled duration $\implies$ impulse area marker only; **no peak force** is defined.

---

## Graded Tasks 1–18 (Worksheets 01–09)

### Task 1 — Experiment 01A (Partially Inelastic 1D Impact)
*Original practice problem (not an official past exam item).*

**Given:** $m_A = 2\,\text{kg}$, $u_A = +3\,\text{m/s}$; $m_B = 1\,\text{kg}$, $u_B = 0\,\text{m/s}$; $e = 0.5$ (`rigid-1d`).

- Momentum conservation: $2 v_A + v_B = 2(3) + 0 = +6\,\text{kg}\cdot\text{m/s}$.
- Restitution: $v_B - v_A = e(u_A - u_B) = 0.5(3) = 1.5\,\text{m/s}$.
- Solving: $3 v_A = 6 - 1.5 = 4.5 \implies \mathbf{v_A = +1.5\,\text{m/s}}$, $\mathbf{v_B = +3\,\text{m/s}}$.
- Energies: $K_{\text{init}} = 9\,\text{J}$, $K_{\text{final}} = \frac{1}{2}(2)(1.5)^2 + \frac{1}{2}(1)(3)^2 = 2.25 + 4.5 = 6.75\,\text{J}$.
- Dissipated energy: $\mathbf{K_{\text{loss}} = 9 - 6.75 = 2.25\,\text{J}}$ (kinetic energy converted to internal/thermal/deformation energy).
- Check via reduced mass ($\mu = \frac{2\cdot 1}{3} = \frac{2}{3}\,\text{kg}$): $K_{\text{loss}} = \frac{1}{2}\mu(1 - e^2)(u_A - u_B)^2 = \frac{1}{2}\cdot\frac{2}{3}(0.75)(9) = 2.25\,\text{J}$.

---

### Task 2 — Experiment 01B (Elastic Collision Where Both Carts Reverse)
*Original practice problem (not an official past exam item).*

**Given:** $m_A = 1\,\text{kg}$, $u_A = +4\,\text{m/s}$; $m_B = 3\,\text{kg}$, $u_B = -2\,\text{m/s}$; $e = 1$ (`rigid-1d`).

- Momentum: $\mathbf{P = 1(4) + 3(-2) = 4 - 6 = -2\,\text{kg}\cdot\text{m/s}}$.
- Centre-of-mass velocity: $\mathbf{V_{\text{cm}} = \frac{P}{m_A + m_B} = \frac{-2}{4} = -0.5\,\text{m/s}}$.
- Restitution ($e = 1$): $v_B - v_A = u_A - u_B = 4 - (-2) = 6\,\text{m/s}$.
- Solving $v_A + 3 v_B = -2$ with $v_B = v_A + 6$:
  $4 v_A + 18 = -2 \implies 4 v_A = -20 \implies \mathbf{v_A = -5\,\text{m/s}}$, $\mathbf{v_B = +1\,\text{m/s}}$.
- **Both carts reverse** direction ($+4 \to -5\,\text{m/s}$, and $-2 \to +1\,\text{m/s}$) because both initial velocities straddle $V_{\text{cm}} = -0.5\,\text{m/s}$ at distances exceeding $|V_{\text{cm}}|$ ($u_A^* = +4.5$, $u_B^* = -1.5$; after reversal $v_A^* = -4.5$, $v_B^* = +1.5$; adding $-0.5$ flips the sign of both).
- Impulses: $J_A = 1(-5 - 4) = -9\,\text{N}\cdot\text{s}$, $J_B = 3(1 - (-2)) = +9\,\text{N}\cdot\text{s}$.

---

### Task 3 — Experiment 02A (Elastic Oblique Impact, Equal Masses)
*Original practice problem (not an official past exam item).*

**Given:** $\hat{\mathbf{n}} = (0.6, 0.8)$, $m_A = m_B = 1\,\text{kg}$, $\mathbf{u}_A = (5, 0)\,\text{m/s}$, $\mathbf{u}_B = (0, 0)\,\text{m/s}$, $e = 1$ (`rigid-2d`).

- Relative normal approach speed: $u_n = (\mathbf{u}_A - \mathbf{u}_B)\cdot\hat{\mathbf{n}} = 5(0.6) + 0(0.8) = 3\,\text{m/s}$.
- Normal impulse scalar on $A$:
  $$j = -\frac{(1 + e)u_n}{\frac{1}{m_A} + \frac{1}{m_B}} = -\frac{2(3)}{1 + 1} = -3\,\text{N}\cdot\text{s}$$
- Outgoing velocities:
  $$\mathbf{v}_A = (5, 0) + (-3)(0.6, 0.8) = (5 - 1.8, -2.4) = \mathbf{(3.2, -2.4)\,\text{m/s}}$$
  $$\mathbf{v}_B = (0, 0) - (-3)(0.6, 0.8) = \mathbf{(1.8, 2.4)\,\text{m/s}}$$
- Orthogonality check: $\mathbf{v}_A \cdot \mathbf{v}_B = (3.2)(1.8) + (-2.4)(2.4) = 5.76 - 5.76 = \mathbf{0\,\text{m}^2/\text{s}^2}$ ($\theta = 90^\circ$).
- Momentum check: $\mathbf{P} = \mathbf{v}_A + \mathbf{v}_B = (5, 0)\,\text{kg}\cdot\text{m/s}$.
- Kinetic energy check: $K_{\text{init}} = 12.5\,\text{J}$; $K_{\text{final}} = \frac{1}{2}(1)(16) + \frac{1}{2}(1)(9) = 8 + 4.5 = 12.5\,\text{J}$.

---

### Task 4 — Experiment 02B (Inelastic Oblique Impact, $e = 0.5$)
*Original practice problem (not an official past exam item).*

**Given:** Same as Task 3, except $e = 0.5$.

- $u_n = 3\,\text{m/s}$.
- Normal impulse scalar on $A$:
  $$j = -\frac{(1 + 0.5)(3)}{2} = -2.25\,\text{N}\cdot\text{s}$$
- Outgoing velocities:
  $$\mathbf{v}_A = (5, 0) + (-2.25)(0.6, 0.8) = (5 - 1.35, -1.8) = \mathbf{(3.65, -1.8)\,\text{m/s}}$$
  $$\mathbf{v}_B = (0, 0) + (2.25)(0.6, 0.8) = \mathbf{(1.35, 1.8)\,\text{m/s}}$$
- Only the **normal component** changes; the tangential component of $A$, $\mathbf{u}_{At} = (3.2, -2.4)\,\text{m/s}$, is unchanged (check: $(3.65, -1.8) - \mathbf{u}_{At} = (0.45, 0.60) = 0.75\hat{\mathbf{n}}$).
- Momentum: $\mathbf{P} = (3.65 + 1.35, -1.8 + 1.8) = \mathbf{(5, 0)\,\text{kg}\cdot\text{m/s}}$ (conserved).
- Dissipated energy:
  $$K_{\text{loss}} = \frac{1}{2}\mu(1 - e^2)u_n^2 = \frac{1}{2}(0.5)(1 - 0.25)(9) = \mathbf{1.6875\,\text{J}}$$
  (converted to internal/thermal/deformation energy).
- Angle check: $\mathbf{v}_A \cdot \mathbf{v}_B = (3.65)(1.35) + (-1.8)(1.8) = 4.9275 - 3.24 = +1.6875\,\text{m}^2/\text{s}^2 > 0$ (**acute** angle).

---

### Task 5 — Experiment 03A (Sticky Opposite-Direction Impact)
*Original practice problem (not an official past exam item).*

**Given:** $m_A = 3\,\text{kg}$, $u_A = +4\,\text{m/s}$; $m_B = 1\,\text{kg}$, $u_B = -2\,\text{m/s}$; $e = 0$ (`sticky-1d`).

- Momentum conservation: $(3 + 1)v = 3(4) + 1(-2) = 10\,\text{kg}\cdot\text{m/s} \implies \mathbf{v = +2.5\,\text{m/s}}$.
- Initial kinetic energy: $\mathbf{K_{\text{init}} = \frac{1}{2}(3)(4)^2 + \frac{1}{2}(1)(-2)^2 = 24 + 2 = 26\,\text{J}}$.
- Final kinetic energy: $\mathbf{K_{\text{final}} = \frac{1}{2}(4)(2.5)^2 = 2(6.25) = 12.5\,\text{J}}$.
- Dissipated energy: $\mathbf{K_{\text{loss}} = 26 - 12.5 = 13.5\,\text{J}}$ (kinetic energy converted to internal/thermal/deformation energy).
- Reduced-mass check: $\mu = \frac{3\cdot 1}{4} = 0.75\,\text{kg}$, $\frac{1}{2}\mu(u_A - u_B)^2 = \frac{1}{2}(0.75)(6)^2 = 13.5\,\text{J}$.

---

### Task 6 — Experiment 03B (Sticky Impact With Stationary Target)
*Original practice problem (not an official past exam item).*

**Given:** $m_A = 2\,\text{kg}$, $u_A = +3\,\text{m/s}$; $m_B = 4\,\text{kg}$, $u_B = 0\,\text{m/s}$; $e = 0$ (`sticky-1d`).

- Final velocity: $v = \frac{2(3) + 0}{2 + 4} = \frac{6}{6} = \mathbf{+1\,\text{m/s}}$.
- Energies: $K_{\text{init}} = \frac{1}{2}(2)(3)^2 = 9\,\text{J}$; $K_{\text{final}} = \frac{1}{2}(6)(1)^2 = 3\,\text{J}$.
- Remaining fraction: $\mathbf{\frac{K_{\text{final}}}{K_{\text{init}}} = \frac{3}{9} = \frac{1}{3}}$ (algebraically $\frac{m_A}{m_A + m_B} = \frac{2}{6} = \frac{1}{3}$).
- Dissipated fraction: $\frac{K_{\text{loss}}}{K_{\text{init}}} = \frac{2}{3}$ ($K_{\text{loss}} = 6\,\text{J}$ converted to internal/deformation energy).

---

### Task 7 — Experiment 04A (Hertzian Contact Law Evaluation)
*Original practice problem (not an official past exam item).*

**Given:** $k = 100\,000\,\text{N/m}^{3/2} = 10^5\,\text{N/m}^{3/2}$, $\delta = 0.001\,\text{m} = 10^{-3}\,\text{m}$ (`cradle`, compliant contact).

- Force:
  $$F(\delta) = k\,\delta^{3/2} = 10^5 \cdot (10^{-3})^{3/2} = 10^5 \cdot 10^{-4.5} = 10^{0.5} = \sqrt{10}\,\text{N} \approx \mathbf{3.1623\,\text{N}}$$
- Stored elastic contact energy:
  $$U_c(\delta) = 0.4\,k\,\delta^{5/2} = 0.4 \cdot 100\,000 \cdot (10^{-3})^{5/2} = 0.4 \cdot 100\,000 \cdot 10^{-7.5} = 0.4 \cdot 10^{-2.5}\,\text{J} \approx \mathbf{0.0012649\,\text{J}}$$
- Scaling if $\delta \to 2\delta$:
  - $F(2\delta)/F(\delta) = 2^{3/2} = 2\sqrt{2} \approx 2.8284$.
  - $U_c(2\delta)/U_c(\delta) = 2^{5/2} = 4\sqrt{2} \approx 5.6569$.

---

### Task 8 — Experiment 04B (Newton's Cradle Impulse Transfer)
*Original practice problem (not an official past exam item).*

**Given:** Identical bobs $m = 0.10\,\text{kg}$, $u_1 = 0.20\,\text{m/s}$, $u_2 = 0\,\text{m/s}$, elastic head-on ($e = 1$).

- Velocity swap for equal masses: $v_1 = 0\,\text{m/s}$, $v_2 = +0.20\,\text{m/s}$.
- Impulse magnitude:
  $$\mathbf{|J| = m|v_1 - u_1| = 0.10 \times 0.20 = 0.020\,\text{N}\cdot\text{s}}$$
- Real cradles lose crisp single-bob transfer because small amounts of kinetic energy are converted to internal/thermal/sound energy (imperfect restitution, air drag) and slight finite-duration Hertzian dispersion spreads momentum into the middle bobs.

---

### Task 9 — Experiment 05A (Recoil From Rest)
*Original practice problem (not an official past exam item).*

**Given:** $m_L = 1\,\text{kg}$, $m_R = 3\,\text{kg}$, $u_L = u_R = 0\,\text{m/s}$, opposite internal impulse $J = 3\,\text{N}\cdot\text{s}$.

- Final velocities:
  $$\mathbf{v_L = -\frac{J}{m_L} = -\frac{3}{1} = -3\,\text{m/s}}, \qquad \mathbf{v_R = +\frac{J}{m_R} = +\frac{3}{3} = +1\,\text{m/s}}$$
- Momentum check: $P = 1(-3) + 3(1) = 0\,\text{kg}\cdot\text{m/s} \implies \mathbf{V_{\text{cm}} = 0\,\text{m/s}}$.
- Total kinetic energy:
  $$\mathbf{K = \frac{1}{2}(1)(-3)^2 + \frac{1}{2}(3)(1)^2 = 4.5 + 1.5 = 6\,\text{J}}$$
- Energy ratio: $K_L / K_R = 4.5 / 1.5 = 3 = m_R / m_L$ (since $K_i = J^2 / (2m_i)$, the lighter mass receives inversely proportional energy).

---

### Task 10 — Experiment 05B (Recoil While Moving Together)
*Original practice problem (not an official past exam item).*

**Given:** $m_L = 1\,\text{kg}$, $m_R = 3\,\text{kg}$, $u_L = u_R = +2\,\text{m/s}$, opposite internal impulse $J = 3\,\text{N}\cdot\text{s}$.

- Total momentum (conserved): $\mathbf{P = (1 + 3)(2) = +8\,\text{kg}\cdot\text{m/s}}$.
- Final velocities:
  $$\mathbf{v_L = 2 - \frac{3}{1} = -1\,\text{m/s}}, \qquad \mathbf{v_R = 2 + \frac{3}{3} = +3\,\text{m/s}}$$
- Check momentum: $1(-1) + 3(3) = -1 + 9 = +8\,\text{kg}\cdot\text{m/s}$.
- Kinetic energies:
  - $\mathbf{K_{\text{init}} = \frac{1}{2}(1 + 3)(2)^2 = 8\,\text{J}}$
  - $\mathbf{K_{\text{final}} = \frac{1}{2}(1)(-1)^2 + \frac{1}{2}(3)(3)^2 = 0.5 + 13.5 = 14\,\text{J}}$
  - **Supplied internal energy:** $\mathbf{\Delta K = 14 - 8 = 6\,\text{J}}$
- Identical to Task 9 because work done by internal forces is frame-invariant (Galilean invariance).

---

### Task 11 — Experiment 06A (Baseline Spring Separation)
*Original practice problem (not an official past exam item).*

**Given:** $m_L = 1\,\text{kg}$, $m_R = 3\,\text{kg}$ at rest; $k = 200\,\text{N/m}$, $x_0 = 0.10\,\text{m}$ (`spring`, finite-duration compliant launch).

- Stored elastic energy:
  $$\mathbf{U = \frac{1}{2}k x_0^2 = \frac{1}{2}(200)(0.10)^2 = 1\,\text{J}}$$
- Peak force (at $t = 0$): $F_{\text{peak}} = k x_0 = 200(0.10) = 20\,\text{N}$.
- Momentum conservation: $v_R = -\frac{m_L}{m_R} v_L = -\frac{1}{3} v_L$.
- Energy conservation: $\frac{1}{2}(1)v_L^2 + \frac{1}{2}(3)\left(\frac{v_L}{3}\right)^2 = 1 \implies \frac{2}{3}v_L^2 = 1 \implies v_L^2 = 1.5$.
  $$\mathbf{v_L = -\sqrt{1.5}\,\text{m/s} \approx -1.224745\,\text{m/s}}, \qquad \mathbf{v_R = +\sqrt{\frac{1}{6}}\,\text{m/s} \approx +0.408248\,\text{m/s}}$$
- Reduced mass: $\mu = \frac{1 \times 3}{1 + 3} = 0.75\,\text{kg}$.
- Release time (quarter period of relative SHM):
  $$\mathbf{t_{\text{rel}} = \frac{\pi}{2\sqrt{k/\mu}} = \frac{\pi}{2\sqrt{200/0.75}} \approx 0.09619\,\text{s}}$$

---

### Task 12 — Experiment 06B (Double Spring Compression)
*Original practice problem (not an official past exam item).*

**Given:** Same as Task 11, except $x_0 = 0.20\,\text{m}$ ($2\times$ compression).

- Energy ($U \propto x_0^2$): **4× energy** $\implies \mathbf{U = 4\,\text{J}}$.
- Speeds ($|v| \propto x_0$): **2× speeds** $\implies v_L = -2\sqrt{1.5} \approx -2.449490\,\text{m/s}$, $v_R = +2\sqrt{1/6} \approx +0.816497\,\text{m/s}$.
- Peak force ($F_{\text{peak}} = k x_0 \propto x_0$): **2× peak force** $\implies \mathbf{F_{\text{peak}} = 40\,\text{N}}$.
- Release time ($t_{\text{rel}} = \frac{\pi}{2}\sqrt{\mu/k}$, independent of $x_0$): **same rest/release time** $\implies \mathbf{t_{\text{rel}} \approx 0.09619\,\text{s}}$.

---

### Task 13 — Experiment 07A (Oblique Bounce off Vertical Rigid Wall)
*Original practice problem (not an official past exam item).*

**Given:** $m = 0.20\,\text{kg}$, $\mathbf{u} = (4, 3)\,\text{m/s}$ approaching a vertical wall from the left, frictionless, $e = 0.5$ (pure rigid wall impact).

- Outgoing velocity: $v_x = -e u_x = -0.5(4) = -2\,\text{m/s}$; $v_y = u_y = +3\,\text{m/s} \implies \mathbf{v = (-2, 3)\,\text{m/s}}$.
- Wall impulse (external if `systemIncludesWalls: false`):
  $$\mathbf{J_x = m(v_x - u_x) = 0.20(-2 - 4) = -1.2\,\text{N}\cdot\text{s}}, \qquad J_y = 0\,\text{N}\cdot\text{s}$$
- Dissipated energy:
  $$K_{\text{init}} = \frac{1}{2}(0.20)(4^2 + 3^2) = 2.5\,\text{J}, \qquad K_{\text{final}} = \frac{1}{2}(0.20)((-2)^2 + 3^2) = 1.3\,\text{J}$$
  $$\mathbf{K_{\text{loss}} = 2.5 - 1.3 = 1.2\,\text{J}}$$
  (kinetic energy converted to internal/thermal/deformation energy).
- Pure rigid wall $\implies$ zero modelled duration, **impulse area marker only, no peak force**.

---

### Task 14 — Experiment 07B (Head-On Undamped Compliant Wall)
*Original practice problem (not an official past exam item).*

**Given:** $m = 1\,\text{kg}$, $k = 1000\,\text{N/m}$, normal speed $u_n = 2\,\text{m/s}$, undamped (`compliant-wall`, finite duration).

- Angular frequency during contact: $\omega = \sqrt{k/m} = \sqrt{1000}\,\text{rad/s} \approx 31.6228\,\text{rad/s}$.
- Maximum compression (from $\frac{1}{2}k\delta_{\max}^2 = \frac{1}{2}m u_n^2$):
  $$\mathbf{\delta_{\max} = \frac{u_n}{\sqrt{k/m}} = \frac{2}{\sqrt{1000}} \approx 0.06325\,\text{m}}$$
- Contact duration (half-period of SHM):
  $$\mathbf{t_{\text{contact}} = \frac{\pi}{\omega} = \frac{\pi}{\sqrt{1000}} \approx 0.09935\,\text{s}}$$
- Peak force (measured on force-time curve):
  $$\mathbf{F_{\text{peak}} = k\,\delta_{\max} = 2\sqrt{1000} \approx 63.25\,\text{N}}$$
- Impulse magnitude (elastic rebound from $+2$ to $-2\,\text{m/s}$):
  $$\mathbf{|J| = m|(-2) - 2| = 4\,\text{N}\cdot\text{s}}$$
  Check via area under half-sine pulse: $\int_0^{\pi/\omega} F_{\text{peak}}\sin(\omega t)\,dt = \frac{2 F_{\text{peak}}}{\omega} = \frac{2(2\sqrt{1000})}{\sqrt{1000}} = 4\,\text{N}\cdot\text{s}$.

---

### Task 15 — Experiment 08A (Three Spaced Equal-Mass Carts)
*Original practice problem (not an official past exam item).*

**Given:** Three equal carts ($m_1 = m_2 = m_3 = m$) separated by gaps; $u_1 = +3\,\text{m/s}$, $u_2 = u_3 = 0\,\text{m/s}$; elastic ($e = 1$).

- **Event 1** (Cart 1 hits Cart 2): equal masses exchange velocities $\implies (0, +3, 0)\,\text{m/s}$.
- **Event 2** (Cart 2 hits Cart 3): equal masses exchange velocities $\implies \mathbf{(0, 0, +3)\,\text{m/s}}$ across **2 separated events**.

---

### Task 16 — Experiment 08B (Light Cart Strikes Heavy Stationary Cart)
*Original practice problem (not an official past exam item).*

**Given:** $m_A = 1\,\text{kg}$, $u_A = +6\,\text{m/s}$; $m_B = 5\,\text{kg}$, $u_B = 0\,\text{m/s}$; elastic ($e = 1$).

- Final velocities:
  $$\mathbf{v_A = \frac{m_A - m_B}{m_A + m_B}u_A = \frac{1 - 5}{6}(6) = -4\,\text{m/s}}, \qquad \mathbf{v_B = \frac{2 m_A}{m_A + m_B}u_A = \frac{2(1)}{6}(6) = +2\,\text{m/s}}$$
- Kinetic energies: $K_{\text{init}} = \frac{1}{2}(1)(6)^2 = 18\,\text{J}$; $K_{A,\text{final}} = \frac{1}{2}(1)(-4)^2 = 8\,\text{J}$; $K_{B,\text{final}} = \frac{1}{2}(5)(2)^2 = 10\,\text{J}$.
- **Transfer fraction:**
  $$\mathbf{\frac{K_{B,\text{final}}}{K_{\text{init}}} = \frac{10}{18} = \frac{5}{9} = \frac{4 m_A m_B}{(m_A + m_B)^2}}$$
- Symmetry: Because $\frac{4m_A m_B}{(m_A + m_B)^2}$ is symmetric in $m_A$ and $m_B$, striking the stationary $1\,\text{kg}$ cart with the moving $5\,\text{kg}$ cart transfers the exact same fraction $\frac{5}{9}$.

---

### Task 17 — Experiment 09A (Centre-of-Mass Position & Velocity)
*Original practice problem (not an official past exam item).*

**Given:** $m_1 = 1\,\text{kg}$ at $x_1 = 0\,\text{m}$ with $u_1 = +4\,\text{m/s}$; $m_2 = 3\,\text{kg}$ at $x_2 = 4\,\text{m}$ with $u_2 = 0\,\text{m/s}$.

- Initial position:
  $$\mathbf{R_{\text{cm}} = \frac{1(0) + 3(4)}{1 + 3} = \frac{12}{4} = 3\,\text{m}}$$
- Velocity:
  $$\mathbf{V_{\text{cm}} = \frac{1(4) + 3(0)}{1 + 3} = \frac{4}{4} = +1\,\text{m/s}}$$
- Check at $t = 2\,\text{s}$: $x_1(2) = 8\,\text{m}$, $x_2(2) = 4\,\text{m} \implies R_{\text{cm}}(2) = \frac{1(8) + 3(4)}{4} = 5\,\text{m} = 3 + (1)(2)$.

---

### Task 18 — Experiment 09B (Opening Trial in COM Frame)
*Original practice problem (not an official past exam item).*

**Given:** $m_A = 2\,\text{kg}$, $u_A = +3\,\text{m/s}$; $m_B = 1\,\text{kg}$, $u_B = 0\,\text{m/s}$; elastic ($e = 1$).

- COM frame velocity: $\mathbf{V_{\text{cm}} = \frac{2(3) + 1(0)}{2 + 1} = +2\,\text{m/s}}$.
- Incoming COM velocities: $\mathbf{u_A^* = 3 - 2 = +1\,\text{m/s}}$, $\mathbf{u_B^* = 0 - 2 = -2\,\text{m/s}}$.
- Total momentum in COM frame: $\mathbf{P_{\text{com}} = 2(1) + 1(-2) = 0\,\text{kg}\cdot\text{m/s}}$.
- Outgoing COM velocities ($e = 1$ reversal): $\mathbf{v_A^* = -1\,\text{m/s}}$, $\mathbf{v_B^* = +2\,\text{m/s}}$.
- Back to lab frame: $v_A = -1 + 2 = +1\,\text{m/s}$, $v_B = 2 + 2 = +4\,\text{m/s}$ (matches Opening Trial).
- Energies (König's theorem):
  - $\mathbf{K_{\text{lab}} = \frac{1}{2}(2)(3)^2 = 9\,\text{J}}$
  - $\mathbf{K_{\text{com}} = \frac{1}{2}(2)(1)^2 + \frac{1}{2}(1)(-2)^2 = 1 + 2 = 3\,\text{J}}$
  - Bulk kinetic energy: $\frac{1}{2}(3)(2)^2 = 6\,\text{J}$. Check: $3 + 6 = 9\,\text{J}$.

---

## Graded Tasks 19–22 (Connected JEE-Style Challenge Problems)

### Task 19 — Challenge JEE 01 (Inferring $e$ and Dissipated Energy)
*Original practice problem (not an official past exam item).*

**Problem:** A $2\,\text{kg}$ cart moving at $+5\,\text{m/s}$ collides head-on with a stationary $3\,\text{kg}$ cart on a frictionless air track. After impact, the $2\,\text{kg}$ cart moves at $+0.5\,\text{m/s}$. Find the velocity $v_B$ of the $3\,\text{kg}$ cart, the coefficient of restitution $e$, and the kinetic energy converted to internal/thermal/deformation energy $K_{\text{loss}}$.

**Solution:**
- Momentum conservation: $2(5) + 3(0) = 2(0.5) + 3 v_B \implies 10 = 1 + 3 v_B \implies \mathbf{v_B = +3\,\text{m/s}}$.
- Coefficient of restitution:
  $$\mathbf{e = \frac{v_B - v_A}{u_A - u_B} = \frac{3 - 0.5}{5 - 0} = \frac{2.5}{5} = 0.5}$$
- Kinetic energies:
  - $K_{\text{init}} = \frac{1}{2}(2)(5)^2 = 25\,\text{J}$
  - $K_{\text{final}} = \frac{1}{2}(2)(0.5)^2 + \frac{1}{2}(3)(3)^2 = 0.25 + 13.5 = 13.75\,\text{J}$
  - $\mathbf{K_{\text{loss}} = 25 - 13.75 = 11.25\,\text{J}}$

---

### Task 20 — Challenge JEE 02 (Finite-Length Carts & Wall Timing Sequence)
*Original practice problem (not an official past exam item).*

**Problem:** Two identical carts A and B, each of half-length $L/2 = 0.1\,\text{m}$ (total length $0.2\,\text{m}$), lie on a frictionless track with a fixed vertical elastic wall at $x = 5\,\text{m}$. At $t = 0$, cart A's centre is at $x_A = 0\,\text{m}$ with velocity $u_A = +4\,\text{m/s}$, and cart B's centre is at $x_B = 2\,\text{m}$ with $u_B = 0\,\text{m/s}$. All collisions are purely rigid and elastic ($e = 1$). Find the times of (a) the first A–B collision $t_1$, (b) B's wall bounce $t_{\text{wall}}$, and (c) the second A–B collision $t_2$.

**Solution:**
- **(a) First A–B collision ($t_1$):** Front face of A touches back face of B when $x_B - x_A = 0.1 + 0.1 = 0.2\,\text{m}$. Since $x_B = 2\,\text{m}$, $x_A = 1.8\,\text{m}$:
  $$\mathbf{t_1 = \frac{1.8\,\text{m}}{4\,\text{m/s}} = 0.45\,\text{s}}$$
  After elastic equal-mass collision: $v_A = 0\,\text{m/s}$ (at $x_A = 1.8\,\text{m}$), $v_B = +4\,\text{m/s}$ (at $x_B = 2.0\,\text{m}$).
- **(b) B hits wall ($t_{\text{wall}}$):** Front face of B reaches $x = 5\,\text{m}$ when $x_B = 5 - 0.1 = 4.9\,\text{m}$ (distance $4.9 - 2.0 = 2.9\,\text{m}$):
  $$\Delta t = \frac{2.9\,\text{m}}{4\,\text{m/s}} = 0.725\,\text{s} \implies \mathbf{t_{\text{wall}} = 0.45 + 0.725 = 1.175\,\text{s}}$$
  Wall reverses B elastically: $v_B = -4\,\text{m/s}$.
- **(c) Second A–B collision ($t_2$):** B travels left toward stationary A at $x_A = 1.8\,\text{m}$. Contact occurs when $x_B = 1.8 + 0.2 = 2.0\,\text{m}$ (distance $4.9 - 2.0 = 2.9\,\text{m}$):
  $$\Delta t = \frac{2.9\,\text{m}}{4\,\text{m/s}} = 0.725\,\text{s} \implies \mathbf{t_2 = 1.175 + 0.725 = 1.900\,\text{s}}$$

---

### Task 21 — Challenge JEE 03 (Target Energy Transfer Mass Ratio)
*Original practice problem (not an official past exam item).*

**Problem:** A moving mass $m$ collides head-on and elastically ($e = 1$) with a stationary target mass $M$. Find all possible mass ratios $M/m$ such that $64\%$ ($0.64$) of the initial kinetic energy is transferred to the target mass.

**Solution:**
Let $r = M/m > 0$. The elastic energy transfer fraction is:
$$\frac{4mM}{(m + M)^2} = \frac{4r}{(1 + r)^2} = 0.64 = \frac{16}{25}$$
Taking the positive square root of both sides:
$$\frac{2\sqrt{r}}{1 + r} = \frac{4}{5} \implies 10\sqrt{r} = 4 + 4r \implies 2r - 5\sqrt{r} + 2 = 0$$
Factoring in $\sqrt{r}$:
$$(2\sqrt{r} - 1)(\sqrt{r} - 2) = 0 \implies \sqrt{r} = \frac{1}{2} \text{ or } 2$$
Squaring gives:
$$\mathbf{\frac{M}{m} = \frac{1}{4} \quad \text{or} \quad \frac{M}{m} = 4}$$
(Verification: $4(4)/(1+4)^2 = 16/25 = 0.64$; $4(0.25)/(1.25)^2 = 1/1.5625 = 0.64$.)

---

### Task 22 — Challenge JEE 04 (Lab vs. COM Frame Inelastic Verification)
*Original practice problem (not an official past exam item).*

**Problem:** Two equal discs ($m_A = m_B = 1\,\text{kg}$) move along the $x$-axis with $u_A = +3\,\text{m/s}$ and $u_B = -1\,\text{m/s}$, colliding head-on with restitution $e = 0.5$. Compute the final lab velocities, the incoming and outgoing COM-frame velocities, and verify that the kinetic energy converted to internal/thermal/deformation energy $K_{\text{loss}}$ is identical in both frames.

**Solution:**
- Centre-of-mass velocity: $V_{\text{cm}} = \frac{1(3) + 1(-1)}{1 + 1} = +1\,\text{m/s}$.
- Incoming COM velocities: $\mathbf{u_A^* = 3 - 1 = +2\,\text{m/s}}$, $\mathbf{u_B^* = -1 - 1 = -2\,\text{m/s}}$.
- Outgoing COM velocities (reverse and scale by $e = 0.5$): $\mathbf{v_A^* = -0.5(2) = -1\,\text{m/s}}$, $\mathbf{v_B^* = -0.5(-2) = +1\,\text{m/s}}$.
- Outgoing lab velocities ($v_i = v_i^* + V_{\text{cm}}$): $\mathbf{v_A = -1 + 1 = 0\,\text{m/s}}$, $\mathbf{v_B = +1 + 1 = +2\,\text{m/s}}$.
- **Dissipated energy in lab frame:**
  $$K_{\text{init, lab}} = \frac{1}{2}(1)(9 + 1) = 5\,\text{J}, \qquad K_{\text{final, lab}} = \frac{1}{2}(1)(0 + 4) = 2\,\text{J} \implies \mathbf{K_{\text{loss, lab}} = 3\,\text{J}}$$
- **Dissipated energy in COM frame:**
  $$K_{\text{init, com}} = \frac{1}{2}(1)(4 + 4) = 4\,\text{J}, \qquad K_{\text{final, com}} = \frac{1}{2}(1)(1 + 1) = 1\,\text{J} \implies \mathbf{K_{\text{loss, com}} = 3\,\text{J}}$$
- Bulk kinetic energy $\frac{1}{2}(2)(1)^2 = 1\,\text{J}$ is unchanged; $K_{\text{loss}} = 3\,\text{J}$ in both frames.

---

## Quick Verification Summary (All 22 Graded Tasks)

| # | ID | Key Acceptance Values (SI units) |
| --- | --- | --- |
| 1 | Exp 01A | $v_A = +1.5\,\text{m/s}$, $v_B = +3\,\text{m/s}$, $K_{\text{loss}} = 2.25\,\text{J}$ |
| 2 | Exp 01B | $v_A = -5\,\text{m/s}$, $v_B = +1\,\text{m/s}$, $P = -2\,\text{kg}\cdot\text{m/s}$, $V_{\text{cm}} = -0.5\,\text{m/s}$ |
| 3 | Exp 02A | $\mathbf{v}_A = (3.2, -2.4)$, $\mathbf{v}_B = (1.8, 2.4)\,\text{m/s}$, $\mathbf{v}_A\cdot\mathbf{v}_B = 0$ |
| 4 | Exp 02B | $\mathbf{v}_A = (3.65, -1.8)$, $\mathbf{v}_B = (1.35, 1.8)\,\text{m/s}$, $K_{\text{loss}} = 1.6875\,\text{J}$, $\mathbf{P} = (5, 0)\,\text{kg}\cdot\text{m/s}$ |
| 5 | Exp 03A | $v = +2.5\,\text{m/s}$, $K_{\text{init}} = 26\,\text{J}$, $K_{\text{final}} = 12.5\,\text{J}$, $K_{\text{loss}} = 13.5\,\text{J}$ |
| 6 | Exp 03B | $v = +1\,\text{m/s}$, $K_{\text{final}}/K_{\text{init}} = 1/3$ |
| 7 | Exp 04A | $F = 3.1623\,\text{N}$ ($\sqrt{10}$), $U_c = 0.0012649\,\text{J}$ ($0.4\times 10^5\times 10^{-7.5}$) |
| 8 | Exp 04B | $|J| = 0.020\,\text{N}\cdot\text{s}$ |
| 9 | Exp 05A | $v_L = -3\,\text{m/s}$, $v_R = +1\,\text{m/s}$, $K = 6\,\text{J}$, $V_{\text{cm}} = 0$ |
| 10 | Exp 05B | $v_L = -1\,\text{m/s}$, $v_R = +3\,\text{m/s}$, $K_{\text{init}} = 8\,\text{J}$, $K_{\text{final}} = 14\,\text{J}$, $\Delta K = 6\,\text{J}$, $P = +8\,\text{kg}\cdot\text{m/s}$ |
| 11 | Exp 06A | $U = 1\,\text{J}$, $v_L \approx -1.224745\,\text{m/s}$, $v_R \approx +0.408248\,\text{m/s}$, $t_{\text{rel}} \approx 0.09619\,\text{s}$ |
| 12 | Exp 06B | $4\times$ energy ($4\,\text{J}$), $2\times$ speeds, $2\times$ peak force ($40\,\text{N}$), same $t_{\text{rel}} \approx 0.09619\,\text{s}$ |
| 13 | Exp 07A | $\mathbf{v} = (-2, 3)\,\text{m/s}$, $J_x = -1.2\,\text{N}\cdot\text{s}$, $K_{\text{loss}} = 1.2\,\text{J}$ |
| 14 | Exp 07B | $\delta_{\max} \approx 0.06325\,\text{m}$, $t_{\text{contact}} \approx 0.09935\,\text{s}$, $F_{\text{peak}} \approx 63.25\,\text{N}$, $|J| = 4\,\text{N}\cdot\text{s}$ |
| 15 | Exp 08A | Final velocities $0, 0, +3\,\text{m/s}$ across $2$ separated events |
| 16 | Exp 08B | $v_A = -4\,\text{m/s}$, $v_B = +2\,\text{m/s}$, transfer fraction $5/9$ |
| 17 | Exp 09A | $R_{\text{cm}} = 3\,\text{m}$, $V_{\text{cm}} = +1\,\text{m/s}$ |
| 18 | Exp 09B | $V_{\text{cm}} = +2\,\text{m/s}$, COM in $+1, -2\,\text{m/s}$, out $-1, +2\,\text{m/s}$, $K_{\text{lab}} = 9\,\text{J}$, $K_{\text{com}} = 3\,\text{J}$, $P_{\text{com}} = 0$ |
| 19 | JEE 01 | $v_B = +3\,\text{m/s}$, $e = 0.5$, $K_{\text{loss}} = 11.25\,\text{J}$ |
| 20 | JEE 02 | $t_1 = 0.45\,\text{s}$, $t_{\text{wall}} = 1.175\,\text{s}$, $t_2 = 1.900\,\text{s}$ |
| 21 | JEE 03 | $M/m = 1/4$ or $4$ |
| 22 | JEE 04 | Lab $v_A = 0, v_B = +2\,\text{m/s}$; COM in $+2, -2$, out $-1, +1\,\text{m/s}$; $K_{\text{loss}} = 3\,\text{J}$ in both frames |
