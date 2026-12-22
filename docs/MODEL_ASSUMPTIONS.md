# Model Assumptions & Physics Reference

Sakura Atelier — Collision & Momentum Studio simulates classical planar collisions and momentum transfer in **SI units** (`m`, `s`, `kg`, `N`, `J`, `N·s`, `kg·m/s`) on a right-handed Cartesian plane: **`+x` right, `+y` up**.

This document defines the exact physical models, approximations, and boundaries used in the studio and accompanying worksheets.

---

## 1. Fundamental Distinction: Rigid Impact vs. Compliant Contact

A central design principle of this studio is **never conflating zero-duration algebraic impact with finite-duration contact mechanics**.

| Aspect | Pure Rigid Impact (`rigid-1d`, `rigid-2d`, `sticky-1d`, `wall` impulse) | Compliant Contact (`cradle`, `compliant-wall`, `spring`) |
| --- | --- | --- |
| Contact duration $\Delta t$ | Zero modelled duration (instantaneous velocity jump) | Finite, resolved numerically across small time steps |
| Force-time readout | **Impulse area marker only** ($J = \int F\,dt = \Delta p$); **no peak force** is invented or reported | **Measured force curve** $F(t)$, peak force $F_{\text{peak}}$, maximum compression $\delta_{\max}$, and impulse $\int F\,dt$ |
| Primary solver | Exact event/algebraic impulse equations | Numerical integration of explicit force laws |
| Physical idealization | Very stiff bodies observed over times much longer than contact time | Elastic deformation governed by linear or Hertzian contact stiffness |

---

## 2. Energy Terminology

In an isolated system with no external work, total energy is conserved. When kinetic energy decreases during an inelastic collision or wall bounce, we describe it strictly as **kinetic energy converted to internal, thermal, sound, or deformation energy** (equivalently, **dissipated energy** $K_{\text{loss}} = K_{\text{init}} - K_{\text{final}} \ge 0$), rather than claiming it vanishes from the universe.

When an internal launcher or compressed spring acts (`recoil`, `spring`), **stored internal/elastic potential energy is converted into kinetic energy**; total linear momentum of the isolated system remains constant.

---

## 3. Coordinate System & Units

- Length: metres ($\text{m}$)
- Time: seconds ($\text{s}$)
- Mass: kilograms ($\text{kg}$)
- Velocity: $\text{m/s}$
- Linear momentum: $\text{kg}\cdot\text{m/s}$ (dimensionally identical to $\text{N}\cdot\text{s}$)
- Force: newtons ($\text{N}$)
- Impulse: $\text{N}\cdot\text{s}$
- Energy / Work: joules ($\text{J}$)
- Default gravitational acceleration: $g = 9.81\,\text{m/s}^2$ (directed along $-y$ where gravity acts, such as in pendulum arcs; ignored on horizontal frictionless air tracks and billiard planes)
- Right-handed plane: $\hat{\mathbf{x}} = (1, 0)$ right, $\hat{\mathbf{y}} = (0, 1)$ up.

---

## 4. Pairwise Restitution & Rigid-Body Models

### 4.1 One-Dimensional Rigid Impact (`rigid-1d`)
For two bodies $A$ and $B$ with masses $m_A, m_B$, pre-impact velocities $u_A, u_B$, and effective coefficient of restitution $e \in [0, 1]$:

$$p_{\text{init}} = m_A u_A + m_B u_B = m_A v_A + m_B v_B$$

$$e = \frac{v_B - v_A}{u_A - u_B}$$

Solving simultaneously yields:

$$v_A = \frac{m_A u_A + m_B u_B - m_B e (u_A - u_B)}{m_A + m_B}, \qquad v_B = \frac{m_A u_A + m_B u_B + m_A e (u_A - u_B)}{m_A + m_B}$$

The impulse on $A$ is $J_A = m_A (v_A - u_A)$ and on $B$ is $J_B = m_B (v_B - u_B) = -J_A$.

The kinetic energy converted to internal/thermal/deformation energy is:

$$K_{\text{loss}} = \frac{1}{2} \mu (1 - e^2) (u_A - u_B)^2, \qquad \mu = \frac{m_A m_B}{m_A + m_B}$$

### 4.2 Two-Dimensional Oblique Rigid Impact (`rigid-2d`)
Discs are **frictionless** and **non-rotating** (no spin or tangential friction impulse). Let $\hat{\mathbf{n}}$ be the unit vector pointing from centre $A$ to centre $B$ at contact, and $\mathbf{u}_{\text{rel}} = \mathbf{u}_A - \mathbf{u}_B$.

If $u_n = \mathbf{u}_{\text{rel}} \cdot \hat{\mathbf{n}} > 0$ (approaching), the scalar normal impulse applied to $A$ is:

$$j = -\frac{(1 + e)\,u_n}{\frac{1}{m_A} + \frac{1}{m_B}}$$

$$\mathbf{v}_A = \mathbf{u}_A + \frac{j}{m_A}\hat{\mathbf{n}}, \qquad \mathbf{v}_B = \mathbf{u}_B - \frac{j}{m_B}\hat{\mathbf{n}}$$

Tangential velocity components perpendicular to $\hat{\mathbf{n}}$ remain unchanged. For an elastic collision ($e = 1$) between equal masses where one is initially at rest ($\mathbf{u}_B = \mathbf{0}$), the outgoing velocity vectors are perpendicular ($\mathbf{v}_A \cdot \mathbf{v}_B = 0$) provided the collision is oblique (neither head-on nor missed).

### 4.3 Default Restitution Rule
Each body carries an intrinsic restitution property $e_i \in [0, 1]$. When two bodies collide without an explicit pair override in `pairRestitutionOverrides`, the scene's `defaultRestitutionRule` combines them (default `"min"`, i.e., $e = \min(e_A, e_B)$).

### 4.4 Sticky / Perfectly Inelastic Mode (`sticky-1d`)
Equivalent to $e = 0$. Two bodies merge into a single composite mass $M = m_A + m_B$ moving at the centre-of-mass velocity:

$$v = \frac{m_A u_A + m_B u_B}{m_A + m_B}$$

All relative kinetic energy in the centre-of-mass frame is converted to internal/deformation/thermal energy:

$$K_{\text{loss}} = \frac{1}{2}\mu(u_A - u_B)^2$$

---

## 5. Compliant Contact Models

### 5.1 Newton's Cradle — Hertzian Contact (`cradle`)
Adjacent spherical bobs interact via nonlinear **Hertzian elastic contact** when overlap $\delta = (R_i + R_j) - |\mathbf{r}_j - \mathbf{r}_i| > 0$:

$$F(\delta) = k\,\delta^{3/2}, \qquad U_c(\delta) = \int_0^\delta k\,s^{3/2}\,ds = \frac{2}{5}\,k\,\delta^{5/2} = 0.4\,k\,\delta^{5/2}$$

Here $k$ has SI units $\text{N/m}^{3/2}$. In real cradles, tiny dispersion, finite Hertzian contact time, and slight inelasticity eventually cause minor motion in intermediate bobs; the idealized pairwise demonstration emphasizes crisp sequential momentum transfer.

### 5.2 Recoil Launcher (`recoil`)
An internal, massless actuator delivers equal and opposite instantaneous impulses $-J$ (left) and $+J$ (right) along the line of centres:

$$v_L = u_L - \frac{J}{m_L}, \qquad v_R = u_R + \frac{J}{m_R}$$

Total momentum is unchanged ($\Delta P = -J + J = 0$). Energy supplied by the internal mechanism equals:

$$\Delta K = K_{\text{final}} - K_{\text{init}} = \frac{J^2}{2\mu} + J(u_R - u_L)$$

### 5.3 Linear Spring Separation (`spring`)
Two blocks of masses $m_L, m_R$ coupled to a massless ideal Hookean spring of stiffness $k$ ($\text{N/m}$) initially compressed by $x_0$ ($\text{m}$), released from rest, separate completely once the spring reaches its natural length ($x = 0$):

- Stored elastic energy: $U_0 = \frac{1}{2}k x_0^2$
- Peak restoring force: $F_{\text{peak}} = k x_0$
- Reduced mass: $\mu = \frac{m_L m_R}{m_L + m_R}$
- Relative angular frequency: $\omega = \sqrt{k / \mu}$
- Release time (quarter-period from maximum compression to natural length):
  $$t_{\text{rel}} = \frac{\pi}{2\omega} = \frac{\pi}{2\sqrt{k/\mu}}$$
- Notice $t_{\text{rel}}$ is **independent of the initial compression $x_0$** (isochronous harmonic oscillator property).
- Final speeds (from rest): $v_L = -\sqrt{\frac{2 U_0}{m_L(1 + m_L/m_R)}}$, $v_R = -\frac{m_L}{m_R} v_L$.

### 5.4 Wall Bounces: Rigid vs. Compliant (`compliant-wall`)
A fixed rigid wall is treated as having infinite mass.
- **If `systemIncludesWalls` is `false` (default):** the wall is **external** to the moving-body system, so the system's linear momentum is **not** conserved during a wall bounce; the change equals the external wall impulse $\mathbf{J}_{\text{wall}} = \Delta \mathbf{p}$.
- **If `systemIncludesWalls` is `true`:** the wall (conceptually Earth-attached) absorbs $-\mathbf{J}_{\text{wall}}$, keeping the combined momentum bookkeeping closed (Earth's recoil speed is negligible, and its kinetic energy change is vanishingly small).
- **Rigid wall bounce (vertical wall, normal along $x$):** $v_x = -e u_x$, $v_y = u_y$, $J_x = m(v_x - u_x)$, $K_{\text{loss}} = \frac{1}{2} m u_x^2 (1 - e^2)$. No peak force is reported.
- **Undamped linear compliant wall ($F = k\delta$):** For normal impact speed $u_n$ by mass $m$:
  $$\omega = \sqrt{\frac{k}{m}}, \qquad \delta_{\max} = \frac{u_n}{\omega}, \qquad t_{\text{contact}} = \frac{\pi}{\omega}, \qquad F_{\text{peak}} = m u_n \omega = \sqrt{k m}\,u_n, \qquad |J| = 2 m u_n$$

---

## 6. Centre-of-Mass (COM) Frame

For a system of $N$ bodies:

$$\mathbf{R}_{\text{cm}} = \frac{\sum_i m_i \mathbf{r}_i}{\sum_i m_i}, \qquad \mathbf{V}_{\text{cm}} = \frac{\sum_i m_i \mathbf{v}_i}{\sum_i m_i} = \frac{\mathbf{P}}{M}$$

In the inertial frame translating at constant $\mathbf{V}_{\text{cm}}$ (no external forces):
- Relative velocities are $\mathbf{u}_i^* = \mathbf{u}_i - \mathbf{V}_{\text{cm}}$ and $\mathbf{v}_i^* = \mathbf{v}_i - \mathbf{V}_{\text{cm}}$.
- Total momentum is identically zero: $\mathbf{P}^* = \mathbf{0}$.
- For a two-body 1D or normal-projected collision, each body's speed simply scales by $e$ and reverses sign along the line of impact: $\mathbf{v}_{i,n}^* = -e\,\mathbf{u}_{i,n}^*$.
- Kinetic energy splits by König's theorem:
  $$K_{\text{lab}} = K_{\text{com}} + \frac{1}{2} M |\mathbf{V}_{\text{cm}}|^2$$
- Because $\frac{1}{2} M |\mathbf{V}_{\text{cm}}|^2$ is unchanged by internal forces, the dissipated energy $K_{\text{loss}}$ is **frame-invariant**: $K_{\text{loss, lab}} = K_{\text{loss, com}}$.

---

## 7. Known Simplifications & Non-Goals

- Bodies are modelled as rigid discs or carts in 2D without rotational inertia, rolling friction, or spin transfer.
- Aerodynamic drag, acoustic radiation, and plastic hysteresis loops are not explicitly modelled beyond the coefficient of restitution $e$.
- Pure rigid impacts report impulse area only and omit contact force spikes.
- `floorFrictionMu` is available in the scene schema for optional friction experiments; all baseline worksheets set `floorFrictionMu = 0` unless stated otherwise.
- This documentation and its practice problems are original educational resources. **No PhET endorsement or formal classroom validation is claimed.**
