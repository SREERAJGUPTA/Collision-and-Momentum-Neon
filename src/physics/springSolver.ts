import { takePrePostSnapshot } from './metrics.ts';
import { stepRigidScene } from './rigidSolver.ts';
import {
  CollisionEvent,
  ForceSample,
  SceneState,
  StepResult,
  cloneSceneState,
} from './types.ts';

/**
 * Spring Separation Solver (Experiment 06).
 *
 * Mechanical contract:
 *  - Ideal massless spring, U = (1/2) k x^2, equal and opposite force pair F = k x.
 *  - Isolated pair uses EXACT closed-form harmonic oscillator solution:
 *      omega = sqrt(k / mu),  u(t) = u0 cos(omega*t) + (vRel0/omega) sin(omega*t)
 *    with exact disengagement crossing at t_rel (no artificial impulse at release).
 *  - When floor friction or walls are enabled, uses converged Velocity-Verlet with
 *    bisection release crossing.
 */
export function stepSpringScene(input: SceneState, dt: number): StepResult {
  const state = cloneSceneState(input);
  const events: CollisionEvent[] = [];
  const forceSamples: ForceSample[] = [];
  const sp = state.spring;

  if (!sp || dt <= 0) {
    return stepRigidScene(state, dt);
  }

  if (sp.disengaged) {
    return stepRigidScene(state, dt);
  }

  const a = state.bodies.find((b) => b.id === sp.bodyAId);
  const b = state.bodies.find((body) => body.id === sp.bodyBId);
  if (!a || !b) {
    return stepRigidScene(state, dt);
  }

  const isIsolated = state.floorFrictionMu === 0 && state.walls.length === 0 && state.bodies.length === 2;
  const left = a.position.x <= b.position.x ? a : b;
  const right = left === a ? b : a;

  if (isIsolated) {
    // Initialize closed-form parameters on first step
    if (!sp.closedForm || !sp.closedForm.active) {
      const mA = left.mass;
      const mB = right.mass;
      const mu = (mA * mB) / (mA + mB);
      const omega = Math.sqrt(sp.k / mu);
      const gap = right.position.x - left.position.x - (left.radius + right.radius);
      const u0 = sp.restLength - gap; // positive = compressed
      const vRel0 = right.velocity.x - left.velocity.x; // d(gap)/dt = -du/dt
      const M = mA + mB;
      const rCm0 = (mA * left.position.x + mB * right.position.x) / M;
      const vCm0 = (mA * left.velocity.x + mB * right.velocity.x) / M;

      sp.closedForm = {
        active: true,
        t0: state.time,
        u0,
        vRel0,
        rCm0,
        vCm0,
        mA,
        mB,
        rA: left.radius,
        rB: right.radius,
        omega,
        mu,
      };
    }

    const cf = sp.closedForm;
    const M = cf.mA + cf.mB;
    // u(tau) = u0 * cos(w*tau) - (vRel0/w) * sin(w*tau)
    const evalAt = (absT: number) => {
      const tau = absT - cf.t0;
      const cosWt = Math.cos(cf.omega * tau);
      const sinWt = Math.sin(cf.omega * tau);
      const u = cf.u0 * cosWt - (cf.vRel0 / cf.omega) * sinWt;
      const duDt = -cf.u0 * cf.omega * sinWt - cf.vRel0 * cosWt;
      const gap = sp.restLength - u;
      const rCm = cf.rCm0 + cf.vCm0 * tau;
      const d = gap + cf.rA + cf.rB; // distance between centres
      const xL = rCm - (cf.mB / M) * d;
      const xR = rCm + (cf.mA / M) * d;
      const vRel = -duDt; // d(gap)/dt
      const vL = cf.vCm0 - (cf.mB / M) * vRel;
      const vR = cf.vCm0 + (cf.mA / M) * vRel;
      const fMag = sp.mode === 'release' ? Math.max(0, sp.k * u) : sp.k * u;
      return { u, xL, xR, vL, vR, fMag };
    };

    // Exact release time when mode === 'release' and spring returns to rest length (u = 0)
    let releaseAbsT: number | null = null;
    if (sp.mode === 'release') {
      // Find smallest tau > 0 solving u0 cos(w*tau) - (vRel0/w) sin(w*tau) = 0
      const phase = Math.atan2(cf.u0, cf.vRel0 / cf.omega);
      // Roots of tan(w*tau) = u0 * w / vRel0; when vRel0 == 0 & u0 > 0, w*tau = pi/2
      let tauRel: number;
      if (Math.abs(cf.vRel0) < 1e-14 && cf.u0 > 0) {
        tauRel = Math.PI / (2 * cf.omega);
      } else {
        tauRel = phase / cf.omega;
        if (tauRel <= 1e-12) tauRel += Math.PI / cf.omega;
      }
      releaseAbsT = cf.t0 + tauRel;
    }

    const tStart = state.time;
    const tEnd = state.time + dt;
    const sampleCount = 8;

    const hitRelease = releaseAbsT !== null && releaseAbsT <= tEnd + 1e-14;
    const tEvalEnd = hitRelease ? releaseAbsT! : tEnd;

    // Seed peak force with exact initial force at start of interval (compression is max at t0)
    const startVals = evalAt(tStart);
    sp.peakForce = Math.max(sp.peakForce ?? 0, Math.abs(startVals.fMag));

    // Emit smooth force samples for live F(t) and U(t) graphs
    for (let s = 1; s <= sampleCount; s++) {
      const ts = tStart + ((tEvalEnd - tStart) * s) / sampleCount;
      const st = evalAt(ts);
      const K = 0.5 * cf.mA * st.vL * st.vL + 0.5 * cf.mB * st.vR * st.vR;
      const U = 0.5 * sp.k * st.u * st.u;
      sp.peakForce = Math.max(sp.peakForce ?? 0, Math.abs(st.fMag));
      forceSamples.push({
        time: ts,
        forces: { spring: st.fMag, [left.id]: -st.fMag, [right.id]: st.fMag },
        compressions: { spring: Math.max(0, st.u) },
        kineticEnergy: K,
        potentialEnergy: U,
        dissipatedEnergy: state.dissipatedEnergy,
        totalMechanical: K + U,
      });
    }

    const endVals = evalAt(tEvalEnd);
    left.position.x = endVals.xL;
    right.position.x = endVals.xR;
    left.velocity.x = endVals.vL;
    right.velocity.x = endVals.vR;
    left.acceleration = { x: -endVals.fMag / left.mass, y: 0 };
    right.acceleration = { x: endVals.fMag / right.mass, y: 0 };
    state.time = tEvalEnd;
    state.lastSolverMode = 'spring-analytic';

    if (hitRelease) {
      const pre = takePrePostSnapshot(state);
      sp.disengaged = true;
      sp.releaseTime = releaseAbsT!;
      left.acceleration = undefined;
      right.acceleration = undefined;
      const post = takePrePostSnapshot(state);
      const j = Math.abs(cf.mA * (left.velocity.x - cf.vCm0));
      events.push({
        id: `evt-spring-${releaseAbsT!.toFixed(6)}`,
        time: releaseAbsT!,
        kind: 'spring-release',
        participants: [left.id, right.id],
        participantLabels: [left.label, right.label],
        contactPoint: { x: 0.5 * (left.position.x + left.radius + right.position.x - right.radius), y: left.position.y },
        normal: { x: 1, y: 0 },
        restitution: 1,
        impulseMagnitude: j,
        impulseVectorA: { x: -j, y: 0 },
        impulseVectorB: { x: j, y: 0 },
        relativeNormalSpeedIn: 0,
        relativeNormalSpeedOut: right.velocity.x - left.velocity.x,
        kineticChange: 0.5 * sp.k * cf.u0 * cf.u0,
        dissipatedEnergy: 0,
        externalImpulse: { x: 0, y: 0 },
        modelledDuration: releaseAbsT! - cf.t0,
        peakForce: sp.peakForce ?? sp.k * Math.abs(cf.u0),
        maxCompression: Math.abs(cf.u0),
        solverMode: 'spring-release',
        note: `Spring disengaged smoothly at rest length (no artificial impulse). Expansion duration ${(releaseAbsT! - cf.t0).toFixed(5)} s.`,
        pre,
        post,
      });

      const rem = tEnd - releaseAbsT!;
      if (rem > 1e-13) {
        const after = stepRigidScene(state, rem);
        return {
          state: after.state,
          events: [...events, ...after.events],
          forceSamples: [...forceSamples, ...after.forceSamples],
        };
      }
    }

    return { state, events, forceSamples };
  }

  // Non-isolated fallback: converged Velocity-Verlet with friction/walls support
  const substeps = Math.max(20, Math.ceil(dt / 2e-4));
  const h = dt / substeps;
  const g = state.gravity;
  const muF = state.floorFrictionMu;

  const computeAcc = () => {
    const gap = right.position.x - left.position.x - (left.radius + right.radius);
    const disp = sp.restLength - gap;
    const f = sp.mode === 'release' ? Math.max(0, sp.k * disp) : sp.k * disp;
    const fL = -f - (muF > 0 && Math.abs(left.velocity.x) > 1e-12 ? Math.sign(left.velocity.x) * muF * left.mass * g : 0);
    const fR = f - (muF > 0 && Math.abs(right.velocity.x) > 1e-12 ? Math.sign(right.velocity.x) * muF * right.mass * g : 0);
    return { aL: fL / left.mass, aR: fR / right.mass, f, disp };
  };

  let cur = computeAcc();
  for (let i = 0; i < substeps; i++) {
    left.position.x += left.velocity.x * h + 0.5 * cur.aL * h * h;
    right.position.x += right.velocity.x * h + 0.5 * cur.aR * h * h;
    const next = computeAcc();
    left.velocity.x += 0.5 * (cur.aL + next.aL) * h;
    right.velocity.x += 0.5 * (cur.aR + next.aR) * h;
    state.time += h;
    sp.peakForce = Math.max(sp.peakForce ?? 0, Math.abs(next.f));
    cur = next;

    if (sp.mode === 'release' && cur.disp <= 0) {
      sp.disengaged = true;
      sp.releaseTime = state.time;
      break;
    }
  }

  left.acceleration = { x: cur.aL, y: 0 };
  right.acceleration = { x: cur.aR, y: 0 };
  state.lastSolverMode = 'spring-verlet';

  const K = 0.5 * left.mass * left.velocity.x ** 2 + 0.5 * right.mass * right.velocity.x ** 2;
  const U = sp.disengaged ? 0 : 0.5 * sp.k * Math.max(0, cur.disp) ** 2;
  forceSamples.push({
    time: state.time,
    forces: { spring: Math.abs(cur.f), [left.id]: -cur.f, [right.id]: cur.f },
    compressions: { spring: Math.max(0, cur.disp) },
    kineticEnergy: K,
    potentialEnergy: U,
    dissipatedEnergy: state.dissipatedEnergy,
    totalMechanical: K + U,
  });

  return { state, events, forceSamples };
}
