import { takePrePostSnapshot } from './metrics.ts';
import { stepRigidScene } from './rigidSolver.ts';
import {
  CollisionEvent,
  SceneState,
  StepResult,
  cloneSceneState,
} from './types.ts';

/**
 * Recoil and Internal Impulse Solver (Experiment 05).
 * Two attached carts moving together receive equal & opposite internal impulse (-J, +J)
 * once when the latch releases, deducted from a declared internal energy reservoir.
 * Distinguishes free pair from externally held launcher support.
 */
export function stepRecoilScene(input: SceneState, dt: number): StepResult {
  const state = cloneSceneState(input);
  const rc = state.recoil;
  if (!rc || dt <= 0) return stepRigidScene(state, dt);

  if (rc.fired || state.time + dt < rc.fireTime - 1e-12) {
    return stepRigidScene(state, dt);
  }

  const events: CollisionEvent[] = [];
  const tToFire = Math.max(0, rc.fireTime - state.time);
  let cur = state;

  if (tToFire > 1e-13) {
    const preStep = stepRigidScene(cur, tToFire);
    cur = preStep.state;
    events.push(...preStep.events);
  }

  const left = cur.bodies.find((b) => b.id === rc.leftBodyId);
  const right = cur.bodies.find((b) => b.id === rc.rightBodyId);
  if (left && right && cur.recoil && !cur.recoil.fired) {
    const mu = (left.mass * right.mass) / (left.mass + right.mass);
    const J = cur.recoil.impulseJ;
    const pre = takePrePostSnapshot(cur);

    // Compute exact energy requirement for this impulse
    const deltaKNeeded = (J * J) / (2 * mu);
    if (!cur.recoil.externallyHeld && deltaKNeeded > cur.recoil.reservoirEnergy + 1e-12) {
      cur.pausedDiagnostic = `Recoil impulse J = ${J.toFixed(3)} N·s exceeds available energy reservoir (${cur.recoil.reservoirEnergy.toFixed(3)} J).`;
      return { state: cur, events, forceSamples: [], pausedReason: cur.pausedDiagnostic };
    }

    if (cur.recoil.externallyHeld) {
      // Launcher held externally: only right cart moves freely, left cart exchanges impulse with support
      right.velocity.x += J / right.mass;
      cur.externalImpulse.x += J;
    } else {
      left.velocity.x -= J / left.mass;
      right.velocity.x += J / right.mass;
    }

    const post = takePrePostSnapshot(cur);
    const deltaKActual = post.systemKinetic - pre.systemKinetic;
    cur.recoil.fired = true;
    cur.recoil.energyUsed = Math.max(0, deltaKActual);
    cur.externalWork += deltaKActual;
    cur.lastSolverMode = 'analytic-pair';

    // Give tiny visual separation so latch doesn't re-collide immediately
    if (Math.abs(right.position.x - left.position.x - (left.radius + right.radius)) < 1e-9) {
      const nudge = 1e-6;
      left.position.x -= nudge * 0.5;
      right.position.x += nudge * 0.5;
    }

    events.push({
      id: `evt-recoil-${cur.time.toFixed(6)}`,
      time: cur.time,
      kind: 'recoil-release',
      participants: [left.id, right.id],
      participantLabels: [left.label, right.label],
      contactPoint: {
        x: 0.5 * (left.position.x + left.radius + right.position.x - right.radius),
        y: left.position.y,
      },
      normal: { x: 1, y: 0 },
      restitution: 1,
      impulseMagnitude: Math.abs(J),
      impulseVectorA: cur.recoil.externallyHeld ? { x: 0, y: 0 } : { x: -J, y: 0 },
      impulseVectorB: { x: J, y: 0 },
      relativeNormalSpeedIn: 0,
      relativeNormalSpeedOut: right.velocity.x - left.velocity.x,
      kineticChange: deltaKActual,
      dissipatedEnergy: 0,
      externalImpulse: cur.recoil.externallyHeld ? { x: J, y: 0 } : { x: 0, y: 0 },
      modelledDuration: 0,
      peakForce: null,
      maxCompression: null,
      solverMode: 'internal-impulse',
      note: cur.recoil.externallyHeld
        ? `Externally held launcher supplied +${J.toFixed(3)} N·s to ${right.label}; support absorbed equal & opposite impulse.`
        : `Idealised internal impulse (−${J.toFixed(3)}, +${J.toFixed(3)}) N·s supplied by stored energy reservoir (ΔK = ${deltaKActual.toFixed(3)} J).`,
      pre,
      post,
    });
  }

  const remaining = Math.max(0, dt - tToFire);
  if (remaining > 1e-13) {
    const postStep = stepRigidScene(cur, remaining);
    return {
      state: postStep.state,
      events: [...events, ...postStep.events],
      forceSamples: postStep.forceSamples,
      pausedReason: postStep.pausedReason,
    };
  }
  return { state: cur, events, forceSamples: [] };
}
