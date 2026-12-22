import { takePrePostSnapshot } from './metrics.ts';
import {
  CollisionEvent,
  ForceSample,
  SceneState,
  StepResult,
  cloneSceneState,
} from './types.ts';

/**
 * Compliant Contact Solvers:
 *  1. Experiment 07 — Compliant Wall: linear compression-only spring F = max(0, k*delta + c*deltaDot)
 *     Undamped normal impact analytic refs: duration = pi*sqrt(m/k), peak F = v*sqrt(m*k), |J| = 2*m*v.
 *  2. Experiment 04 — Newton's Cradle: small-angle approximation (theta <= 10 deg),
 *     restoring force -m*g*x/L, Hertzian compression-only contact F = max(0, k*delta^(3/2) + c*delta^(1/2)*deltaDot),
 *     conservative contact potential U_c = (2/5)*k*delta^(5/2).
 */

export function stepCompliantWallScene(input: SceneState, dt: number): StepResult {
  const state = cloneSceneState(input);
  const events: CollisionEvent[] = [];
  const forceSamples: ForceSample[] = [];
  const cw = state.compliantWall;
  if (!cw || dt <= 0) return { state, events, forceSamples };

  const body = state.bodies.find((b) => b.id === cw.bodyId);
  if (!body) return { state, events, forceSamples };

  const m = body.mass;
  const k = cw.stiffnessK;
  const c = Math.max(0, cw.dampingC);
  const sideSign = cw.wallSide === 'right' ? 1 : -1;

  // Enforce safe substep relative to contact half-period
  const halfPeriod = Math.PI * Math.sqrt(m / k);
  const targetSubDt = Math.min(cw.substepDt, halfPeriod / 2000);
  const substeps = Math.max(1, Math.ceil(dt / targetSubDt));
  const h = dt / substeps;

  const sampleStride = Math.max(1, Math.floor(substeps / 12));
  let prevF = 0;

  const evalContact = (x: number, v: number) => {
    const delta = sideSign === 1 ? x + body.radius - cw.wallX : cw.wallX - (x - body.radius);
    if (delta <= 0) return { delta: 0, force: 0, acc: 0, dissRate: 0 };
    const deltaDot = sideSign * v; // > 0 means compressing further
    // Compression-only: cannot pull (no tension)
    const rawF = k * delta + c * deltaDot;
    const force = Math.max(0, rawF);
    const acc = (-sideSign * force) / m;
    const dissRate = c > 0 && rawF > 0 ? c * deltaDot * deltaDot : 0;
    return { delta, force, acc, dissRate };
  };

  let cur = evalContact(body.position.x, body.velocity.x);
  prevF = cur.force;
  let preImpactSnapshot = cw.inContact ? null : takePrePostSnapshot(state);

  for (let i = 1; i <= substeps; i++) {
    const wasInContact = cw.inContact;
    // Velocity-Verlet integration
    const xNew = body.position.x + body.velocity.x * h + 0.5 * cur.acc * h * h;
    const vHalf = body.velocity.x + 0.5 * cur.acc * h;
    const mid = evalContact(xNew, vHalf);
    const vNew = vHalf + 0.5 * mid.acc * h;
    const next = evalContact(xNew, vNew);

    body.position.x = xNew;
    body.velocity.x = vNew;
    body.acceleration = { x: next.acc, y: 0 };
    state.time += h;

    // Accumulate impulse via trapezoid rule during contact
    if (next.delta > 0 || prevF > 0) {
      if (!wasInContact && next.delta > 0) {
        cw.inContact = true;
        cw.contactStartTime = state.time - h;
        cw.maxCompression = 0;
        cw.peakForce = 0;
        cw.integratedImpulse = 0;
        preImpactSnapshot = preImpactSnapshot ?? takePrePostSnapshot(state);
      }
      cw.integratedImpulse += 0.5 * (prevF + next.force) * h;
      if (next.delta > cw.maxCompression) cw.maxCompression = next.delta;
      if (next.force > cw.peakForce) cw.peakForce = next.force;
      state.dissipatedEnergy += 0.5 * (cur.dissRate + next.dissRate) * h;
    }

    // Contact ended: emit summary event with true measured duration & peak force
    if (cw.inContact && next.delta <= 0 && cur.delta > 0) {
      cw.inContact = false;
      const duration = state.time - (cw.contactStartTime ?? state.time);
      cw.completedDuration = duration;
      const post = takePrePostSnapshot(state);
      const pre = preImpactSnapshot ?? post;
      const jVec = -sideSign * cw.integratedImpulse;
      state.externalImpulse.x += jVec;
      events.push({
        id: `evt-cwall-${state.time.toFixed(6)}`,
        time: state.time,
        kind: 'compliant-wall',
        participants: [body.id, 'compliant-wall'],
        participantLabels: [body.label, 'Compliant Wall'],
        contactPoint: { x: cw.wallX, y: body.position.y },
        normal: { x: -sideSign, y: 0 },
        restitution: c === 0 ? 1 : Math.abs(vNew / Math.max(1e-9, Math.abs(pre.velocities[body.id]?.x ?? vNew))),
        impulseMagnitude: cw.integratedImpulse,
        impulseVectorA: { x: jVec, y: 0 },
        impulseVectorB: { x: -jVec, y: 0 },
        relativeNormalSpeedIn: -sideSign * (pre.velocities[body.id]?.x ?? 0),
        relativeNormalSpeedOut: -sideSign * vNew,
        kineticChange: post.systemKinetic - pre.systemKinetic,
        dissipatedEnergy: state.dissipatedEnergy,
        externalImpulse: { x: jVec, y: 0 },
        modelledDuration: duration,
        peakForce: cw.peakForce,
        maxCompression: cw.maxCompression,
        solverMode: 'compliant-verlet',
        note: `Resolved linear spring contact: Δt = ${duration.toFixed(5)} s, F_peak = ${cw.peakForce.toFixed(3)} N, δ_max = ${cw.maxCompression.toFixed(5)} m, ∫F dt = ${cw.integratedImpulse.toFixed(5)} N·s.`,
        pre,
        post,
      });
    }

    if (i % sampleStride === 0 || i === substeps || (next.delta > 0 && cur.delta === 0) || (next.delta === 0 && cur.delta > 0)) {
      const K = 0.5 * m * vNew * vNew;
      const U = 0.5 * k * next.delta * next.delta;
      forceSamples.push({
        time: state.time,
        forces: { wall: next.force },
        compressions: { wall: next.delta },
        kineticEnergy: K,
        potentialEnergy: U,
        dissipatedEnergy: state.dissipatedEnergy,
        totalMechanical: K + U + state.dissipatedEnergy,
      });
    }

    prevF = next.force;
    cur = next;
  }

  state.lastSolverMode = 'compliant-verlet';
  return { state, events, forceSamples };
}

/**
 * Step Newton's Cradle using small-angle approximation (theta <= 10 deg) and
 * compression-only Hertzian contact force F = max(0, k*delta^(3/2) + c*delta^(1/2)*deltaDot).
 */
export function stepCradleScene(input: SceneState, dt: number): StepResult {
  const state = cloneSceneState(input);
  const events: CollisionEvent[] = [];
  const forceSamples: ForceSample[] = [];
  const cfg = state.cradle;
  if (!cfg || dt <= 0) return { state, events, forceSamples };

  const n = state.bodies.length;
  if (n < 2) return { state, events, forceSamples };

  // Sort strictly by index order (left to right equilibrium positions)
  const xEq = new Float64Array(n);
  const x = new Float64Array(n);
  const v = new Float64Array(n);
  const a = new Float64Array(n);
  const fContact = new Float64Array(Math.max(1, n - 1));
  const dContact = new Float64Array(Math.max(1, n - 1));

  const sorted = [...state.bodies].sort((b1, b2) => b1.position.x - b2.position.x);
  for (let i = 0; i < n; i++) {
    xEq[i] = (i - (n - 1) / 2) * (2 * cfg.ballRadius);
    x[i] = sorted[i].position.x;
    v[i] = sorted[i].velocity.x;
  }

  const m = cfg.ballMass;
  const g = cfg.gravity;
  const L = cfg.linkLength;
  const k = cfg.stiffnessK;
  const c = Math.max(0, cfg.dampingC);
  const kGrav = (m * g) / L;

  const hTarget = Math.max(1e-7, cfg.substepDt);
  const substeps = Math.max(1, Math.ceil(dt / hTarget));
  const h = dt / substeps;
  const sampleStride = Math.max(1, Math.floor(substeps / 10));

  const evalForces = (): number => {
    let dissPower = 0;
    for (let i = 0; i < n; i++) {
      // Small-angle pendulum restoring force -mgx/L
      a[i] = (-kGrav * (x[i] - xEq[i])) / m;
    }
    for (let i = 0; i < n - 1; i++) {
      const delta = 2 * cfg.ballRadius - (x[i + 1] - x[i]);
      if (delta > 0) {
        const deltaDot = v[i] - v[i + 1]; // > 0 means approaching/compressing
        const sqrtD = Math.sqrt(delta);
        // Compression-only Hertzian contact force + optional damping that cannot pull
        const fRaw = k * delta * sqrtD + c * sqrtD * deltaDot;
        const f = fRaw > 0 ? fRaw : 0;
        fContact[i] = f;
        dContact[i] = delta;
        a[i] -= f / m;
        a[i + 1] += f / m;
        if (delta > cfg.maxCompression) cfg.maxCompression = delta;
        if (c > 0 && fRaw > 0) dissPower += c * sqrtD * deltaDot * deltaDot;
      } else {
        fContact[i] = 0;
        dContact[i] = 0;
      }
    }
    return dissPower;
  };

  let dissRate = evalForces();
  const aOld = new Float64Array(n);

  for (let s = 1; s <= substeps; s++) {
    for (let i = 0; i < n; i++) {
      aOld[i] = a[i];
      x[i] += v[i] * h + 0.5 * aOld[i] * h * h;
      v[i] += 0.5 * aOld[i] * h;
    }
    const newDissRate = evalForces();
    for (let i = 0; i < n; i++) {
      v[i] += 0.5 * a[i] * h;
    }
    // Re-evaluate damping power cleanly at updated velocities
    state.dissipatedEnergy += 0.5 * (dissRate + newDissRate) * h;
    dissRate = newDissRate;
    state.time += h;

    if (s % sampleStride === 0 || s === substeps) {
      let K = 0;
      let Ugrav = 0;
      let Ucont = 0;
      const forces: Record<string, number> = {};
      const compressions: Record<string, number> = {};
      for (let i = 0; i < n; i++) {
        K += 0.5 * m * v[i] * v[i];
        const u = x[i] - xEq[i];
        Ugrav += 0.5 * kGrav * u * u;
      }
      for (let i = 0; i < n - 1; i++) {
        const key = `${i}-${i + 1}`;
        forces[key] = fContact[i];
        compressions[key] = dContact[i];
        if (dContact[i] > 0) {
          Ucont += 0.4 * k * Math.pow(dContact[i], 2.5);
        }
      }
      forceSamples.push({
        time: state.time,
        forces,
        compressions,
        kineticEnergy: K,
        potentialEnergy: Ugrav + Ucont,
        dissipatedEnergy: state.dissipatedEnergy,
        totalMechanical: K + Ugrav + Ucont + state.dissipatedEnergy,
      });
    }
  }

  for (let i = 0; i < n; i++) {
    const b = sorted[i];
    b.position.x = x[i];
    // Visually matching small-angle pendulum arc y = L - sqrt(L^2 - u^2) ≈ u^2 / (2L)
    const u = x[i] - xEq[i];
    b.position.y = (u * u) / (2 * L);
    b.velocity.x = v[i];
    b.velocity.y = (u * v[i]) / L;
    b.acceleration = { x: a[i], y: 0 };
  }

  state.bodies = sorted;
  state.lastSolverMode = 'compliant-verlet';
  return { state, events, forceSamples };
}
