import { stepCompliantWallScene, stepCradleScene } from './compliantSolver.ts';
import { stepRecoilScene } from './recoilSolver.ts';
import { stepRigidScene } from './rigidSolver.ts';
import { stepSpringScene } from './springSolver.ts';
import { SceneState, StepResult } from './types.ts';

/**
 * Unified pure simulation stepper. Routes strictly by `state.model`
 * while preserving a single shared scene/data architecture.
 */
export function stepSimulation(state: SceneState, dt: number): StepResult {
  if (state.pausedDiagnostic) {
    return { state, events: [], forceSamples: [], pausedReason: state.pausedDiagnostic };
  }
  switch (state.model) {
    case 'rigid-1d':
    case 'rigid-2d':
    case 'sticky-1d':
      return stepRigidScene(state, dt);
    case 'recoil':
      return stepRecoilScene(state, dt);
    case 'spring':
      return stepSpringScene(state, dt);
    case 'compliant-wall':
      return stepCompliantWallScene(state, dt);
    case 'cradle':
      return stepCradleScene(state, dt);
  }
}

/** Deterministic PRNG (Mulberry32) for reproducible challenge variants & stress scenes */
export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate analytic mass-ratio sweep data for Exp 01, Exp 08, and JEE 03 */
export function computeMassRatioSweep(
  uA: number,
  e: number,
  ratios: number[],
): { ratio: number; vAOverU: number; vBOverU: number; transferFraction: number }[] {
  return ratios.map((r) => {
    // r = mB / mA (target / incident), mA = 1, mB = r, uB = 0
    const vA = (uA - e * r * uA) / (1 + r);
    const vB = (uA + e * uA) / (1 + r);
    const kIn = 0.5 * 1 * uA * uA;
    const kB = 0.5 * r * vB * vB;
    return {
      ratio: r,
      vAOverU: Math.abs(uA) > 1e-12 ? vA / uA : 0,
      vBOverU: Math.abs(uA) > 1e-12 ? vB / uA : 0,
      transferFraction: kIn > 1e-12 ? kB / kIn : 0,
    };
  });
}

/**
 * Compute first-contact ghost prediction for Exp 02 (billiards oblique impact).
 * Returns predicted time, body positions at impact, contact point, and unit normal.
 */
export function predictFirstContactGhost(state: SceneState, maxTime = 10): {
  time: number;
  bodyAId: string;
  bodyBId: string;
  posA: { x: number; y: number };
  posB: { x: number; y: number };
  contactPoint: { x: number; y: number };
  normal: { x: number; y: number };
  impactParameter: number;
} | null {
  if (state.bodies.length < 2) return null;
  const res = stepSimulation({ ...state, floorFrictionMu: 0 }, maxTime);
  const first = res.events.find((e) => e.kind === 'body-body' || e.kind === 'sticky-merge');
  if (!first) return null;
  const [idA, idB] = first.participants;
  const pA = first.pre.positions[idA];
  const pB = first.pre.positions[idB];
  const a0 = state.bodies.find((b) => b.id === idA);
  const b0 = state.bodies.find((b) => b.id === idB);
  if (!pA || !pB || !a0 || !b0) return null;

  // Impact parameter b = perpendicular distance between relative velocity line and centres
  const rvx = a0.velocity.x - b0.velocity.x;
  const rvy = a0.velocity.y - b0.velocity.y;
  const speed = Math.hypot(rvx, rvy);
  let impactParameter = 0;
  if (speed > 1e-12) {
    const dx = b0.position.x - a0.position.x;
    const dy = b0.position.y - a0.position.y;
    impactParameter = Math.abs(dx * rvy - dy * rvx) / speed;
  }

  return {
    time: first.time - state.time,
    bodyAId: idA,
    bodyBId: idB,
    posA: pA,
    posB: pB,
    contactPoint: first.contactPoint,
    normal: first.normal,
    impactParameter,
  };
}

export * from './types.ts';
export * from './validation.ts';
export * from './metrics.ts';
export * from './broadphase.ts';
export * from './toi.ts';
export * from './rigidSolver.ts';
export * from './springSolver.ts';
export * from './compliantSolver.ts';
export * from './recoilSolver.ts';
