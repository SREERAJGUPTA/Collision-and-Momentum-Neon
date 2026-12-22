# Worksheet 04 — Newton's Cradle (Hertzian Compliant Contact)

**Scene:** `public/sample-scenes/newtons-cradle.json`  
**Model:** `cradle` (**finite-duration compliant Hertzian contact**)  
**Coordinate convention:** Right-handed plane, **`+x` right, `+y` up**, gravity $g = 9.81\,\text{m/s}^2$ along $-y$ | SI units (`m`, `s`, `kg`, `N`, `J`, `N·s`)

> **Contact-model reminder:** Unlike the pure rigid models in Worksheets 01–03, the cradle uses a **finite-duration Hertzian force law** $F(\delta) = k\,\delta^{3/2}$ where overlap $\delta > 0$. Because contact duration is resolved, a **measured force curve** and peak force are physically meaningful here.

---

## Hertzian Force & Stored Elastic Energy

When two identical elastic spheres overlap by distance $\delta$ (`m`), the normal contact force is:

$$F(\delta) = k\,\delta^{3/2}$$

Integrating from $0$ to $\delta$ gives the stored contact potential energy:

$$U_c(\delta) = \int_0^\delta k\,s^{3/2}\,ds = \frac{2}{5}\,k\,\delta^{5/2} = 0.4\,k\,\delta^{5/2}$$

---

## Experiment 04A — Hertzian Contact Law Evaluation

*Original practice problem (not an official past exam item).*

A pair of cradle spheres has Hertzian stiffness constant $k = 100\,000\,\text{N/m}^{3/2}$ and reaches a transient compression $\delta = 0.001\,\text{m}$ ($1\,\text{mm}$).

1. **Calculate** the instantaneous contact force $F(\delta)$ in newtons (give both exact radical form and 4 decimal places).
2. **Calculate** the stored elastic contact energy $U_c(\delta)$ in joules (show the $0.4\,k\,\delta^{5/2}$ substitution).
3. **Scaling question:** If the compression doubles from $0.001\,\text{m}$ to $0.002\,\text{m}$, by what exact factor does $F$ increase? By what exact factor does $U_c$ increase?

| Quantity | Value (SI units) |
| --- | --- |
| Contact force $F(0.001\,\text{m})$ | |
| Stored energy $U_c(0.001\,\text{m})$ | |
| Force ratio $F(2\delta)/F(\delta)$ | |
| Energy ratio $U_c(2\delta)/U_c(\delta)$ | |

---

## Experiment 04B — Impulse Transfer in a Single Pair

*Original practice problem (not an official past exam item).*

Load `newtons-cradle.json` (each bob has mass $m = 0.10\,\text{kg}$). Consider the first bob swinging down to reach an impact speed of $u_1 = 0.20\,\text{m/s}$ just before colliding head-on and elastically with an identical stationary bob ($u_2 = 0\,\text{m/s}$).

1. **Predict** the velocities $v_1$ and $v_2$ immediately after this elastic head-on impact.
2. **Compute** the magnitude of the impulse $|J|$ exchanged between the two bobs (in $\text{N}\cdot\text{s}$).
3. **Run** the 5-ball cradle and describe the sequence of bob motions. Why do real cradles gradually lose their crisp single-ball swing over many cycles? (Explain via kinetic energy converted to internal/thermal/sound energy, air resistance, and finite-time dispersion.)
