import { describe, it, expect, afterAll } from 'vitest';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  SCHEMA_VERSION,
  SceneState,
  stepSimulation,
  computeSystemMetrics,
  createEnergyBaseline,
  validateSceneState,
  checkStickyMergeAllowed,
} from '../../src/physics/engine.ts';

interface VerificationRecord {
  id: string;
  page: number;
  title: string;
  model: string;
  inputs: Record<string, unknown>;
  expected: Record<string, number | string | boolean>;
  actual: Record<string, number | string | boolean>;
  maxRelError: number;
  tolerance: number;
  verdict: 'passed' | 'failed';
}

const records: VerificationRecord[] = [];

function record(rec: Omit<VerificationRecord, 'verdict'>): void {
  const verdict = rec.maxRelError <= rec.tolerance ? 'passed' : 'failed';
  records.push({ ...rec, verdict });
}

function relErr(actual: number, expected: number, absScale = 1): number {
  const denom = Math.max(Math.abs(expected), 1e-12 * absScale);
  return Math.abs(actual - expected) / denom;
}

function absErr(actual: number, expected: number): number {
  return Math.abs(actual - expected);
}

function makeBase1D(id: string, bodies: SceneState['bodies'], opts: Partial<SceneState> = {}): SceneState {
  const s: SceneState = {
    schemaVersion: SCHEMA_VERSION,
    id,
    title: id,
    model: 'rigid-1d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies,
    walls: [],
    spring: null,
    cradle: null,
    recoil: null,
    compliantWall: null,
    dissipatedEnergy: 0,
    externalWork: 0,
    externalImpulse: { x: 0, y: 0 },
    ...opts,
  };
  s.baseline = createEnergyBaseline(s, 'test setup');
  return s;
}

afterAll(() => {
  try {
    mkdirSync(resolve(process.cwd(), 'docs'), { recursive: true });
    writeFileSync(
      resolve(process.cwd(), 'docs/verification-results.json'),
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          total: records.length,
          passed: records.filter((r) => r.verdict === 'passed').length,
          failed: records.filter((r) => r.verdict === 'failed').length,
          records,
        },
        null,
        2,
      ),
      'utf-8',
    );
  } catch {
    // non-fatal
  }
});

describe('Master Specification Analytic Acceptance Fixtures (Pages 1, 5, 7, 9–18)', () => {
  it('Opening Experiment (p.1 & p.7): 2 kg @ +3 vs 1 kg @ 0, e=1', () => {
    const s = makeBase1D('opening', [
      { id: 'A', label: 'A', kind: 'cart', mass: 2, radius: 0.25, position: { x: -1, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.25, position: { x: 0.5, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    // Independent analytic values:
    // t = (0.5 - (-1) - 0.5) / 3 = 1/3 s
    // vA = (6 - 3)/3 = +1, vB = (6 + 6)/3 = +4, P = +6, K = 9, JA = -4, JB = +4
    const res = stepSimulation(s, 1.0);
    expect(res.events.length).toBe(1);
    const ev = res.events[0];
    const vA = res.state.bodies.find((b) => b.id === 'A')!.velocity.x;
    const vB = res.state.bodies.find((b) => b.id === 'B')!.velocity.x;
    const m = computeSystemMetrics(res.state);

    const err = Math.max(
      relErr(vA, 1),
      relErr(vB, 4),
      relErr(m.momentum.x, 6),
      relErr(m.kineticEnergy, 9),
      relErr(ev.impulseVectorA.x, -4),
      relErr(ev.impulseVectorB.x, 4),
      relErr(ev.time, 1 / 3),
    );
    record({
      id: 'OPENING-01',
      page: 1,
      title: 'Opening air-track elastic collision + impulses',
      model: 'rigid-1d',
      inputs: { mA: 2, uA: 3, mB: 1, uB: 0, e: 1 },
      expected: { vA: 1, vB: 4, P: 6, K: 9, JA: -4, JB: 4, peakForce: 'null' },
      actual: { vA, vB, P: m.momentum.x, K: m.kineticEnergy, JA: ev.impulseVectorA.x, JB: ev.impulseVectorB.x, peakForce: String(ev.peakForce) },
      maxRelError: err,
      tolerance: 1e-8,
    });
    expect(err).toBeLessThanOrEqual(1e-8);
    expect(ev.modelledDuration).toBe(0);
    expect(ev.peakForce).toBeNull();
  });

  it('Core Physics Model (p.5): P, K, Vcm & empty scene COM = null', () => {
    const s = makeBase1D('core-metrics', [
      { id: 'A', label: 'A', kind: 'cart', mass: 2, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.2, position: { x: 1, y: 0 }, velocity: { x: -2, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const m = computeSystemMetrics(s);
    const sRev = makeBase1D('core-metrics-rev', [
      { ...s.bodies[0], velocity: { x: -3, y: 0 } },
      { ...s.bodies[1], velocity: { x: 2, y: 0 } },
    ]);
    const mRev = computeSystemMetrics(sRev);
    const sEmpty = makeBase1D('empty', []);
    const mEmpty = computeSystemMetrics(sEmpty);

    const err = Math.max(
      relErr(m.momentum.x, 4),
      relErr(m.kineticEnergy, 11),
      relErr(m.comVelocity!.x, 4 / 3),
      relErr(mRev.momentum.x, -4),
      relErr(mRev.kineticEnergy, 11),
    );
    record({
      id: 'MODEL-05',
      page: 5,
      title: 'Conserved quantities, sign reversal, empty COM undefined',
      model: 'rigid-1d',
      inputs: { mA: 2, vA: 3, mB: 1, vB: -2 },
      expected: { P: 4, K: 11, Vcm: 4 / 3, P_rev: -4, K_rev: 11, emptyCom: 'null' },
      actual: { P: m.momentum.x, K: m.kineticEnergy, Vcm: m.comVelocity!.x, P_rev: mRev.momentum.x, K_rev: mRev.kineticEnergy, emptyCom: String(mEmpty.comPosition) },
      maxRelError: err,
      tolerance: 1e-8,
    });
    expect(err).toBeLessThanOrEqual(1e-8);
    expect(mEmpty.comPosition).toBeNull();
    expect(mEmpty.comVelocity).toBeNull();
  });

  it('Exp 01A (p.9): 2 kg @ +3 vs 1 kg @ 0, e = 0.5', () => {
    const s = makeBase1D('exp01a', [
      { id: 'A', label: 'A', kind: 'cart', mass: 2, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 0.5, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.2, position: { x: 0.5, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 0.5, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const res = stepSimulation(s, 1.0);
    const vA = res.state.bodies.find((b) => b.id === 'A')!.velocity.x;
    const vB = res.state.bodies.find((b) => b.id === 'B')!.velocity.x;
    const loss = res.events[0].dissipatedEnergy;
    const err = Math.max(relErr(vA, 1.5), relErr(vB, 3.0), relErr(loss, 2.25));
    record({
      id: 'EXP01-A', page: 9, title: 'Air-track carts e = 0.5', model: 'rigid-1d',
      inputs: { mA: 2, uA: 3, mB: 1, uB: 0, e: 0.5 },
      expected: { vA: 1.5, vB: 3, loss: 2.25 },
      actual: { vA, vB, loss },
      maxRelError: err, tolerance: 1e-8,
    });
    expect(err).toBeLessThanOrEqual(1e-8);
  });

  it('Exp 01B (p.9): 1 kg @ +4 meets 3 kg @ -2, e = 1 (both reverse)', () => {
    const s = makeBase1D('exp01b', [
      { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.2, position: { x: -1.5, y: 0 }, velocity: { x: 4, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 3, radius: 0.2, position: { x: 1.5, y: 0 }, velocity: { x: -2, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const res = stepSimulation(s, 1.0);
    const vA = res.state.bodies.find((b) => b.id === 'A')!.velocity.x;
    const vB = res.state.bodies.find((b) => b.id === 'B')!.velocity.x;
    const m = computeSystemMetrics(res.state);
    const err = Math.max(relErr(vA, -5), relErr(vB, 1), relErr(m.momentum.x, -2), relErr(m.comVelocity!.x, -0.5));
    record({
      id: 'EXP01-B', page: 9, title: 'Both carts reverse elastically', model: 'rigid-1d',
      inputs: { mA: 1, uA: 4, mB: 3, uB: -2, e: 1 },
      expected: { vA: -5, vB: 1, P: -2, Vcm: -0.5, bothReverse: true },
      actual: { vA, vB, P: m.momentum.x, Vcm: m.comVelocity!.x, bothReverse: vA < 0 && vB > 0 },
      maxRelError: err, tolerance: 1e-8,
    });
    expect(err).toBeLessThanOrEqual(1e-8);
  });

  it('Exp 02A & 02B (p.10): Oblique billiards n=(0.6, 0.8), e=1 and e=0.5', () => {
    const r = 0.25;
    const d = 2 * r;
    // Place A & B so at t=0.2s centre vector B-A = d*(0.6, 0.8)
    const tHit = 0.2;
    const posB = { x: d * 0.6, y: d * 0.8 };
    const posA = { x: -5 * tHit, y: 0 };

    const sA = makeBase1D(
      'exp02a',
      [
        { id: 'A', label: 'A', kind: 'puck', mass: 1, radius: r, position: posA, velocity: { x: 5, y: 0 }, restitution: 1, material: 'ceramic', pattern: 'solid', locked: false },
        { id: 'B', label: 'B', kind: 'puck', mass: 1, radius: r, position: posB, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
      ],
      { model: 'rigid-2d' },
    );
    const resA = stepSimulation(sA, 0.5);
    const vAA = resA.state.bodies.find((b) => b.id === 'A')!.velocity;
    const vBA = resA.state.bodies.find((b) => b.id === 'B')!.velocity;
    const dot = vAA.x * vBA.x + vAA.y * vBA.y;
    const errA = Math.max(relErr(vAA.x, 3.2), relErr(vAA.y, -2.4), relErr(vBA.x, 1.8), relErr(vBA.y, 2.4), absErr(dot, 0));
    record({
      id: 'EXP02-A', page: 10, title: 'Oblique billiards elastic perpendicular split', model: 'rigid-2d',
      inputs: { mA: 1, mB: 1, uA: '(5,0)', uB: '(0,0)', n: '(0.6,0.8)', e: 1 },
      expected: { vAx: 3.2, vAy: -2.4, vBx: 1.8, vBy: 2.4, dot: 0 },
      actual: { vAx: vAA.x, vAy: vAA.y, vBx: vBA.x, vBy: vBA.y, dot },
      maxRelError: errA, tolerance: 1e-8,
    });
    expect(errA).toBeLessThanOrEqual(1e-8);

    const sB = makeBase1D(
      'exp02b',
      [
        { ...sA.bodies[0], restitution: 0.5 },
        { ...sA.bodies[1], restitution: 0.5 },
      ],
      { model: 'rigid-2d' },
    );
    const resB = stepSimulation(sB, 0.5);
    const vAB = resB.state.bodies.find((b) => b.id === 'A')!.velocity;
    const vBB = resB.state.bodies.find((b) => b.id === 'B')!.velocity;
    const mB = computeSystemMetrics(resB.state);
    const lossB = resB.events[0].dissipatedEnergy;
    const errB = Math.max(
      relErr(vAB.x, 3.65),
      relErr(vAB.y, -1.8),
      relErr(vBB.x, 1.35),
      relErr(vBB.y, 1.8),
      relErr(lossB, 1.6875),
      relErr(mB.momentum.x, 5),
      absErr(mB.momentum.y, 0),
    );
    record({
      id: 'EXP02-B', page: 10, title: 'Oblique billiards e = 0.5', model: 'rigid-2d',
      inputs: { mA: 1, mB: 1, uA: '(5,0)', uB: '(0,0)', n: '(0.6,0.8)', e: 0.5 },
      expected: { vAx: 3.65, vAy: -1.8, vBx: 1.35, vBy: 1.8, loss: 1.6875, Px: 5, Py: 0 },
      actual: { vAx: vAB.x, vAy: vAB.y, vBx: vBB.x, vBy: vBB.y, loss: lossB, Px: mB.momentum.x, Py: mB.momentum.y },
      maxRelError: errB, tolerance: 1e-8,
    });
    expect(errB).toBeLessThanOrEqual(1e-8);
  });

  it('Exp 03A & 03B (p.11): Sticky clay head-on merge + off-axis free merge rejection', () => {
    const sA = makeBase1D(
      'exp03a',
      [
        { id: 'A', label: 'A', kind: 'clay', mass: 3, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 4, y: 0 }, restitution: 0, material: 'sakura-clay', pattern: 'solid', locked: false },
        { id: 'B', label: 'B', kind: 'clay', mass: 1, radius: 0.2, position: { x: 1, y: 0 }, velocity: { x: -2, y: 0 }, restitution: 0, material: 'sakura-clay', pattern: 'dashed', locked: false },
      ],
      { model: 'sticky-1d', stickyMode: 'head-on' },
    );
    const resA = stepSimulation(sA, 1.0);
    expect(resA.state.bodies.length).toBe(1);
    const vMerged = resA.state.bodies[0].velocity.x;
    const evA = resA.events[0];
    const errA = Math.max(
      relErr(vMerged, 2.5),
      relErr(evA.pre.systemKinetic, 26),
      relErr(evA.post.systemKinetic, 12.5),
      relErr(evA.dissipatedEnergy, 13.5),
    );
    record({
      id: 'EXP03-A', page: 11, title: 'Sticky clay head-on merge', model: 'sticky-1d',
      inputs: { mA: 3, uA: 4, mB: 1, uB: -2 },
      expected: { v: 2.5, Kinit: 26, Kfinal: 12.5, loss: 13.5 },
      actual: { v: vMerged, Kinit: evA.pre.systemKinetic, Kfinal: evA.post.systemKinetic, loss: evA.dissipatedEnergy },
      maxRelError: errA, tolerance: 1e-8,
    });
    expect(errA).toBeLessThanOrEqual(1e-8);

    const sB = makeBase1D(
      'exp03b',
      [
        { id: 'A', label: 'A', kind: 'clay', mass: 2, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 0, material: 'sakura-clay', pattern: 'solid', locked: false },
        { id: 'B', label: 'B', kind: 'clay', mass: 4, radius: 0.2, position: { x: 1, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 0, material: 'sakura-clay', pattern: 'dashed', locked: false },
      ],
      { model: 'sticky-1d', stickyMode: 'head-on' },
    );
    const resB = stepSimulation(sB, 1.5);
    const evB = resB.events[0];
    const frac = evB.post.systemKinetic / evB.pre.systemKinetic;
    const errB = Math.max(relErr(resB.state.bodies[0].velocity.x, 1), relErr(frac, 1 / 3));
    record({
      id: 'EXP03-B', page: 11, title: 'Sticky clay K retention fraction 1/3', model: 'sticky-1d',
      inputs: { mA: 2, uA: 3, mB: 4, uB: 0 },
      expected: { v: 1, kRemainingFraction: 1 / 3 },
      actual: { v: resB.state.bodies[0].velocity.x, kRemainingFraction: frac },
      maxRelError: errB, tolerance: 1e-8,
    });
    expect(errB).toBeLessThanOrEqual(1e-8);

    // Off-axis free merge must be rejected
    const rej = checkStickyMergeAllowed(
      { ...sA.bodies[0], position: { x: 0, y: 0 }, velocity: { x: 3, y: 0 } },
      { ...sA.bodies[1], position: { x: 0.3, y: 0.2 }, velocity: { x: 0, y: 0 } },
      'head-on',
      'rigid-2d',
    );
    expect(rej.allowed).toBe(false);
    expect(rej.reason).toContain('angular momentum');
  });

  it('Exp 04A & 04B (p.12): Newton cradle Hertzian contact & timestep convergence', () => {
    // 04A: k=100000 N/m^(3/2), delta=0.001 m -> F=sqrt(10)=3.16227766 N, U=0.4*k*delta^(5/2)=0.001264911 J
    const k = 100000;
    const delta = 0.001;
    const Fexp = 3.1622776601683795;
    const Uexp = 0.0012649110640673518;
    const sA = makeBase1D(
      'exp04a',
      [
        { id: 'c0', label: '1', kind: 'cradle-ball', mass: 0.1, radius: 0.025, position: { x: -0.025 + delta / 2, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'polished-steel', pattern: 'solid', locked: false },
        { id: 'c1', label: '2', kind: 'cradle-ball', mass: 0.1, radius: 0.025, position: { x: 0.025 - delta / 2, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'polished-steel', pattern: 'dashed', locked: false },
      ],
      {
        model: 'cradle',
        cradle: { ballCount: 2, ballMass: 0.1, ballRadius: 0.025, linkLength: 0.5, gravity: 0, stiffnessK: k, dampingC: 0, releaseAnglesDeg: [0, 0], substepDt: 1e-6, maxCompression: 0 },
      },
    );
    const mA = computeSystemMetrics(sA);
    const stepA = stepSimulation(sA, 1e-6);
    const fActual = stepA.forceSamples[stepA.forceSamples.length - 1].forces['0-1'];
    const errA = Math.max(relErr(fActual, Fexp), relErr(mA.contactPotential, Uexp));
    record({
      id: 'EXP04-A', page: 12, title: 'Hertz contact force & stored energy at δ=1mm', model: 'cradle',
      inputs: { k: 100000, delta: 0.001 },
      expected: { F: Fexp, U: Uexp },
      actual: { F: fActual, U: mA.contactPotential },
      maxRelError: errA, tolerance: 5e-3,
    });
    expect(errA).toBeLessThanOrEqual(5e-3);

    // 04B: 0.10 kg ball @ 0.20 m/s elastic head-on -> |J| = 0.020 N s
    const sB = makeBase1D('exp04b', [
      { id: 'A', label: 'A', kind: 'cradle-ball', mass: 0.1, radius: 0.025, position: { x: -0.1, y: 0 }, velocity: { x: 0.2, y: 0 }, restitution: 1, material: 'polished-steel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cradle-ball', mass: 0.1, radius: 0.025, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'polished-steel', pattern: 'dashed', locked: false },
    ]);
    const resB = stepSimulation(sB, 0.5);
    const errB = relErr(resB.events[0].impulseMagnitude, 0.02);
    record({
      id: 'EXP04-B', page: 12, title: 'Isolated cradle pair impulse magnitude', model: 'rigid-1d',
      inputs: { m: 0.1, u: 0.2, e: 1 },
      expected: { impulse: 0.02 },
      actual: { impulse: resB.events[0].impulseMagnitude },
      maxRelError: errB, tolerance: 1e-8,
    });
    expect(errB).toBeLessThanOrEqual(1e-8);

    // 5-ball chain timestep-halving convergence check (drift < 0.1%, peak force convergence < 0.5%)
    const runChain = (substepDt: number) => {
      const r = 0.025;
      const L = 0.5;
      const angRad = (6 * Math.PI) / 180;
      const bodies = Array.from({ length: 5 }, (_, i) => {
        const xEq = (i - 2) * 2 * r;
        const x = i === 0 ? xEq - L * Math.sin(angRad) : xEq;
        return {
          id: `b${i}`, label: `${i + 1}`, kind: 'cradle-ball' as const, mass: 0.1, radius: r,
          position: { x, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1,
          material: 'polished-steel' as const, pattern: 'solid' as const, locked: false,
        };
      });
      const sc = makeBase1D('cradle5', bodies, {
        model: 'cradle',
        cradle: { ballCount: 5, ballMass: 0.1, ballRadius: r, linkLength: L, gravity: 9.81, stiffnessK: 5e6, dampingC: 0, releaseAnglesDeg: [-6, 0, 0, 0, 0], substepDt, maxCompression: 0 },
      });
      let cur = sc;
      let peakF = 0;
      let maxDrift = 0;
      const initE = cur.baseline!.totalInitial;
      for (let t = 0; t < 0.72; t += 0.02) {
        const rStep = stepSimulation(cur, 0.02);
        cur = rStep.state;
        for (const fs of rStep.forceSamples) {
          for (const val of Object.values(fs.forces)) {
            if (val > peakF) peakF = val;
          }
          const d = Math.abs(fs.totalMechanical - initE) / Math.max(initE, 1e-12);
          if (d > maxDrift) maxDrift = d;
        }
      }
      return { peakF, maxDrift, vLast: cur.bodies[4].velocity.x, initE };
    };

    const coarse = runChain(1e-5);
    const fine = runChain(5e-6);
    const convErr = relErr(coarse.peakF, fine.peakF);
    expect(fine.maxDrift).toBeLessThan(0.001); // < 0.1% energy drift
    expect(convErr).toBeLessThan(0.005); // < 0.5% peak force convergence
    record({
      id: 'EXP04-CHAIN', page: 12, title: '5-ball Hertz cradle convergence & drift', model: 'cradle',
      inputs: { balls: 5, angleDeg: 6, stiffnessK: 5e6, dtCoarse: 1e-5, dtFine: 5e-6 },
      expected: { maxDriftPct: 0.1, peakForceConvPct: 0.5 },
      actual: { maxDriftPct: fine.maxDrift * 100, peakForceConvPct: convErr * 100, peakForceN: fine.peakF, vBall5: fine.vLast },
      maxRelError: Math.max(fine.maxDrift, convErr), tolerance: 0.005,
    });
  });

  it('Exp 05A & 05B (p.13): Recoil internal impulse & reservoir check', () => {
    const mkRecoil = (id: string, u0: number) =>
      makeBase1D(
        id,
        [
          { id: 'L', label: 'A', kind: 'cart', mass: 1, radius: 0.2, position: { x: -0.2, y: 0 }, velocity: { x: u0, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
          { id: 'R', label: 'B', kind: 'cart', mass: 3, radius: 0.2, position: { x: 0.2, y: 0 }, velocity: { x: u0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
        ],
        {
          model: 'recoil',
          recoil: { leftBodyId: 'L', rightBodyId: 'R', impulseJ: 3, reservoirEnergy: 10, energyUsed: 0, externallyHeld: false, fired: false, fireTime: 0.1 },
        },
      );

    const resA = stepSimulation(mkRecoil('exp05a', 0), 0.3);
    const vLA = resA.state.bodies.find((b) => b.id === 'L')!.velocity.x;
    const vRA = resA.state.bodies.find((b) => b.id === 'R')!.velocity.x;
    const mA = computeSystemMetrics(resA.state);
    const errA = Math.max(relErr(vLA, -3), relErr(vRA, 1), relErr(mA.kineticEnergy, 6), absErr(mA.comVelocity!.x, 0));
    record({
      id: 'EXP05-A', page: 13, title: 'Recoil from rest J=3 N·s', model: 'recoil',
      inputs: { mL: 1, mR: 3, u0: 0, J: 3 },
      expected: { vL: -3, vR: 1, K: 6, Vcm: 0 },
      actual: { vL: vLA, vR: vRA, K: mA.kineticEnergy, Vcm: mA.comVelocity!.x },
      maxRelError: errA, tolerance: 1e-8,
    });
    expect(errA).toBeLessThanOrEqual(1e-8);

    const resB = stepSimulation(mkRecoil('exp05b', 2), 0.3);
    const vLB = resB.state.bodies.find((b) => b.id === 'L')!.velocity.x;
    const vRB = resB.state.bodies.find((b) => b.id === 'R')!.velocity.x;
    const evB = resB.events[0];
    const mB = computeSystemMetrics(resB.state);
    const errB = Math.max(
      relErr(vLB, -1), relErr(vRB, 3),
      relErr(evB.pre.systemKinetic, 8), relErr(evB.post.systemKinetic, 14),
      relErr(evB.kineticChange, 6), relErr(mB.momentum.x, 8),
    );
    record({
      id: 'EXP05-B', page: 13, title: 'Recoil with shared +2 m/s velocity', model: 'recoil',
      inputs: { mL: 1, mR: 3, u0: 2, J: 3 },
      expected: { vL: -1, vR: 3, Kinit: 8, Kfinal: 14, supplied: 6, P: 8 },
      actual: { vL: vLB, vR: vRB, Kinit: evB.pre.systemKinetic, Kfinal: evB.post.systemKinetic, supplied: evB.kineticChange, P: mB.momentum.x },
      maxRelError: errB, tolerance: 1e-8,
    });
    expect(errB).toBeLessThanOrEqual(1e-8);

    // Reservoir exceeded check must fail validation
    const over = mkRecoil('exp05-over', 0);
    over.recoil!.reservoirEnergy = 2; // needs 6 J
    const val = validateSceneState(over);
    expect(val.valid).toBe(false);
    expect(val.issues.some((i) => i.code === 'RECOIL_EXCEEDS_RESERVOIR')).toBe(true);
  });

  it('Exp 06A & 06B (p.14): Spring separation closed-form exactness', () => {
    const mkSpring = (id: string, xComp: number) => {
      const restL = 0.5;
      const gap = restL - xComp;
      const r = 0.2;
      return makeBase1D(
        id,
        [
          { id: 'L', label: 'A', kind: 'cart', mass: 1, radius: r, position: { x: -(gap / 2 + r), y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
          { id: 'R', label: 'B', kind: 'cart', mass: 3, radius: r, position: { x: +(gap / 2 + r), y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
        ],
        {
          model: 'spring',
          spring: { bodyAId: 'L', bodyBId: 'R', k: 200, restLength: restL, initialCompression: xComp, mode: 'release', disengaged: false },
        },
      );
    };

    const sA = mkSpring('exp06a', 0.1);
    const resA = stepSimulation(sA, 0.2);
    const evA = resA.events[0];
    const vLA = resA.state.bodies.find((b) => b.id === 'L')!.velocity.x;
    const vRA = resA.state.bodies.find((b) => b.id === 'R')!.velocity.x;
    const tExp = Math.PI / (2 * Math.sqrt(200 / 0.75));
    const errA = Math.max(
      relErr(sA.baseline!.springPotential, 1),
      relErr(vLA, -Math.sqrt(1.5)),
      relErr(vRA, Math.sqrt(1 / 6)),
      relErr(evA.time, tExp),
    );
    record({
      id: 'EXP06-A', page: 14, title: 'Spring separation release velocities & rest time', model: 'spring',
      inputs: { mL: 1, mR: 3, k: 200, x: 0.1 },
      expected: { U: 1, vL: -Math.sqrt(1.5), vR: Math.sqrt(1 / 6), tRel: tExp },
      actual: { U: sA.baseline!.springPotential, vL: vLA, vR: vRA, tRel: evA.time },
      maxRelError: errA, tolerance: 1e-8,
    });
    expect(errA).toBeLessThanOrEqual(1e-8);

    const sB = mkSpring('exp06b', 0.2);
    const resB = stepSimulation(sB, 0.2);
    const evB = resB.events[0];
    const errB = Math.max(
      relErr(sB.baseline!.springPotential, 4),
      relErr(resB.state.bodies[0].velocity.x, 2 * vLA),
      relErr(resB.state.bodies[1].velocity.x, 2 * vRA),
      relErr(evB.peakForce!, 40),
      relErr(evB.time, tExp),
    );
    record({
      id: 'EXP06-B', page: 14, title: 'Spring double compression scaling', model: 'spring',
      inputs: { mL: 1, mR: 3, k: 200, x: 0.2 },
      expected: { U: 4, vL: 2 * -Math.sqrt(1.5), vR: 2 * Math.sqrt(1 / 6), peakF: 40, tRel: tExp },
      actual: { U: sB.baseline!.springPotential, vL: resB.state.bodies[0].velocity.x, vR: resB.state.bodies[1].velocity.x, peakF: evB.peakForce!, tRel: evB.time },
      maxRelError: errB, tolerance: 1e-8,
    });
    expect(errB).toBeLessThanOrEqual(1e-8);
  });

  it('Exp 07A & 07B (p.15): Rigid wall bounce & compliant linear spring wall', () => {
    const sA = makeBase1D(
      'exp07a',
      [{ id: 'A', label: 'A', kind: 'puck', mass: 0.2, radius: 0.1, position: { x: 0.5, y: 0 }, velocity: { x: 4, y: 3 }, restitution: 0.5, material: 'ceramic', pattern: 'solid', locked: false }],
      {
        model: 'rigid-2d',
        walls: [{ id: 'W1', label: 'Wall', x1: 1, y1: -5, x2: 1, y2: 5, infinite: true, restitution: 0.5 }],
      },
    );
    const resA = stepSimulation(sA, 0.5);
    const evA = resA.events[0];
    const vA = resA.state.bodies[0].velocity;
    const errA = Math.max(relErr(vA.x, -2), relErr(vA.y, 3), relErr(evA.impulseVectorA.x, -1.2), relErr(evA.dissipatedEnergy, 1.2));
    record({
      id: 'EXP07-A', page: 15, title: 'Rigid oblique wall bounce e = 0.5', model: 'rigid-2d',
      inputs: { m: 0.2, u: '(4,3)', e: 0.5 },
      expected: { vx: -2, vy: 3, Jx: -1.2, loss: 1.2 },
      actual: { vx: vA.x, vy: vA.y, Jx: evA.impulseVectorA.x, loss: evA.dissipatedEnergy },
      maxRelError: errA, tolerance: 1e-8,
    });
    expect(errA).toBeLessThanOrEqual(1e-8);

    // 07B: 1 kg puck, undamped k=1000 N/m wall at v=2 m/s
    const dExp = 2 / Math.sqrt(1000);
    const tExp = Math.PI / Math.sqrt(1000);
    const fExp = 2 * Math.sqrt(1000);
    const runWall = (substepDt: number) => {
      const sB = makeBase1D(
        'exp07b',
        [{ id: 'A', label: 'A', kind: 'puck', mass: 1, radius: 0.1, position: { x: 0.89, y: 0 }, velocity: { x: 2, y: 0 }, restitution: 1, material: 'ceramic', pattern: 'solid', locked: false }],
        {
          model: 'compliant-wall',
          compliantWall: { bodyId: 'A', wallX: 1, wallSide: 'right', stiffnessK: 1000, dampingC: 0, substepDt, inContact: false, maxCompression: 0, peakForce: 0, integratedImpulse: 0 },
        },
      );
      const r = stepSimulation(sB, 0.2);
      const ev = r.events[0];
      const maxDrift = Math.max(...r.forceSamples.map((fs) => Math.abs(fs.totalMechanical - 2) / 2));
      return { ev, maxDrift };
    };
    const fine = runWall(2e-5);
    const errB = Math.max(
      relErr(fine.ev.maxCompression!, dExp),
      relErr(fine.ev.modelledDuration, tExp),
      relErr(fine.ev.peakForce!, fExp),
      relErr(fine.ev.impulseMagnitude, 4),
    );
    expect(fine.maxDrift).toBeLessThan(0.001);
    record({
      id: 'EXP07-B', page: 15, title: 'Compliant undamped linear spring wall', model: 'compliant-wall',
      inputs: { m: 1, k: 1000, v: 2, c: 0 },
      expected: { deltaMax: dExp, duration: tExp, peakF: fExp, impulse: 4 },
      actual: { deltaMax: fine.ev.maxCompression!, duration: fine.ev.modelledDuration, peakF: fine.ev.peakForce!, impulse: fine.ev.impulseMagnitude },
      maxRelError: errB, tolerance: 0.005,
    });
    expect(errB).toBeLessThanOrEqual(0.005);
  });

  it('Exp 08A & 08B (p.16): Three equal carts, unequal mass transfer 5/9, simultaneous touching & friction stop', () => {
    const sA = makeBase1D('exp08a', [
      { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.15, position: { x: -2, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.15, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
      { id: 'C', label: 'C', kind: 'cart', mass: 1, radius: 0.15, position: { x: 2, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'teal-anodized', pattern: 'dotted', locked: false },
    ]);
    const resA = stepSimulation(sA, 2.0);
    expect(resA.events.length).toBe(2);
    const vFinal = resA.state.bodies.map((b) => b.velocity.x);
    const errA = Math.max(absErr(vFinal[0], 0), absErr(vFinal[1], 0), relErr(vFinal[2], 3));
    record({
      id: 'EXP08-A', page: 16, title: 'Three equal carts separated sequence', model: 'rigid-1d',
      inputs: { m: [1, 1, 1], u: [3, 0, 0] },
      expected: { vA: 0, vB: 0, vC: 3, events: 2 },
      actual: { vA: vFinal[0], vB: vFinal[1], vC: vFinal[2], events: resA.events.length },
      maxRelError: errA, tolerance: 1e-8,
    });
    expect(errA).toBeLessThanOrEqual(1e-8);

    const sB = makeBase1D('exp08b', [
      { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 6, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 5, radius: 0.2, position: { x: 1, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const resB = stepSimulation(sB, 1.0);
    const vA = resB.state.bodies[0].velocity.x;
    const vB = resB.state.bodies[1].velocity.x;
    const transfer = (0.5 * 5 * vB * vB) / (0.5 * 1 * 36);
    const errB = Math.max(relErr(vA, -4), relErr(vB, 2), relErr(transfer, 5 / 9));
    record({
      id: 'EXP08-B', page: 16, title: '1 kg vs 5 kg elastic transfer 5/9', model: 'rigid-1d',
      inputs: { mA: 1, uA: 6, mB: 5, uB: 0, e: 1 },
      expected: { vA: -4, vB: 2, transfer: 5 / 9 },
      actual: { vA, vB, transfer },
      maxRelError: errB, tolerance: 1e-8,
    });
    expect(errB).toBeLessThanOrEqual(1e-8);

    // Friction stopping distance v^2 / (2 * mu * g)
    const mu = 0.25;
    const g = 9.81;
    const v0 = 4;
    const sFric = makeBase1D('fric', [
      { id: 'A', label: 'A', kind: 'cart', mass: 2, radius: 0.2, position: { x: 0, y: 0 }, velocity: { x: v0, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
    ], { floorFrictionMu: mu, gravity: g });
    const resFric = stepSimulation(sFric, 3.0);
    const dStop = resFric.state.bodies[0].position.x;
    const dExp = (v0 * v0) / (2 * mu * g);
    expect(resFric.state.bodies[0].velocity.x).toBe(0);
    expect(relErr(dStop, dExp)).toBeLessThan(1e-5);
  });

  it('Exp 09A & 09B (p.17): COM position/velocity & inertial COM frame', () => {
    const sA = makeBase1D('exp09a', [
      { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.2, position: { x: 0, y: 0 }, velocity: { x: 4, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 3, radius: 0.2, position: { x: 4, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const mA = computeSystemMetrics(sA);
    const errA = Math.max(relErr(mA.comPosition!.x, 3), relErr(mA.comVelocity!.x, 1));
    record({
      id: 'EXP09-A', page: 17, title: 'COM weighted position & velocity', model: 'rigid-1d',
      inputs: { mA: 1, xA: 0, vA: 4, mB: 3, xB: 4, vB: 0 },
      expected: { Rcm: 3, Vcm: 1 },
      actual: { Rcm: mA.comPosition!.x, Vcm: mA.comVelocity!.x },
      maxRelError: errA, tolerance: 1e-8,
    });
    expect(errA).toBeLessThanOrEqual(1e-8);

    const sB = makeBase1D('exp09b', [
      { id: 'A', label: 'A', kind: 'cart', mass: 2, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.2, position: { x: 0.5, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const mLab = computeSystemMetrics(sB);
    const comFrame = { mode: 'com' as const, velocity: mLab.comVelocity!, t0: 0, label: 'COM', isInertial: true };
    const mComPre = computeSystemMetrics(sB, undefined, comFrame);
    const resB = stepSimulation(sB, 1.0);
    const mComPost = computeSystemMetrics(resB.state, undefined, comFrame);
    const errB = Math.max(
      relErr(mLab.comVelocity!.x, 2),
      relErr(mLab.kineticEnergy, 9),
      relErr(mComPre.kineticEnergy, 3),
      absErr(mComPre.momentum.x, 0),
      absErr(mComPost.momentum.x, 0),
      relErr(resB.state.bodies[0].velocity.x - 2, -1),
      relErr(resB.state.bodies[1].velocity.x - 2, 2),
    );
    record({
      id: 'EXP09-B', page: 17, title: 'Opening collision in COM frame', model: 'rigid-1d',
      inputs: { mA: 2, uA: 3, mB: 1, uB: 0, e: 1 },
      expected: { Vcm: 2, Klab: 9, Kcom: 3, Pcom: 0, uAcom: 1, uBcom: -2, vAcom: -1, vBcom: 2 },
      actual: { Vcm: mLab.comVelocity!.x, Klab: mLab.kineticEnergy, Kcom: mComPre.kineticEnergy, Pcom: mComPre.momentum.x, uAcom: 3 - 2, uBcom: 0 - 2, vAcom: resB.state.bodies[0].velocity.x - 2, vBcom: resB.state.bodies[1].velocity.x - 2 },
      maxRelError: errB, tolerance: 1e-8,
    });
    expect(errB).toBeLessThanOrEqual(1e-8);
  });

  it('JEE Practice 01–04 (p.18): All four connected challenges', () => {
    // JEE 01: 2 kg @ +5 vs 3 kg @ 0, e=0.5 -> vA=+0.5, vB=+3, loss=11.25 J
    const s1 = makeBase1D('jee01', [
      { id: 'A', label: 'A', kind: 'cart', mass: 2, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 5, y: 0 }, restitution: 0.5, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 3, radius: 0.2, position: { x: 1, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 0.5, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const r1 = stepSimulation(s1, 1.0);
    const e1 = Math.max(relErr(r1.state.bodies[0].velocity.x, 0.5), relErr(r1.state.bodies[1].velocity.x, 3), relErr(r1.events[0].dissipatedEnergy, 11.25));
    record({
      id: 'JEE-01', page: 18, title: 'Find restitution & loss', model: 'rigid-1d',
      inputs: { mA: 2, uA: 5, mB: 3, uB: 0, vA_target: 0.5 },
      expected: { vB: 3, e: 0.5, loss: 11.25 },
      actual: { vB: r1.state.bodies[1].velocity.x, e: r1.events[0].restitution, loss: r1.events[0].dissipatedEnergy },
      maxRelError: e1, tolerance: 1e-8,
    });
    expect(e1).toBeLessThanOrEqual(1e-8);

    // JEE 02: Second impact with wall -> t1=0.45 s, t_wall=1.175 s, t2=1.900 s
    const s2 = makeBase1D('jee02', [
      { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.1, position: { x: 0, y: 0 }, velocity: { x: 4, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.1, position: { x: 2, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ], {
      walls: [{ id: 'W', label: 'Wall', x1: 5, y1: -1, x2: 5, y2: 1, infinite: true, restitution: 1 }],
    });
    const r2 = stepSimulation(s2, 2.5);
    expect(r2.events.length).toBe(3);
    const e2 = Math.max(relErr(r2.events[0].time, 0.45), relErr(r2.events[1].time, 1.175), relErr(r2.events[2].time, 1.9));
    record({
      id: 'JEE-02', page: 18, title: 'Second impact timings with wall', model: 'rigid-1d',
      inputs: { xA: 0, xB: 2, uA: 4, uB: 0, halfL: 0.1, wallX: 5 },
      expected: { t1: 0.45, tWall: 1.175, t2: 1.9 },
      actual: { t1: r2.events[0].time, tWall: r2.events[1].time, t2: r2.events[2].time },
      maxRelError: e2, tolerance: 1e-8,
    });
    expect(e2).toBeLessThanOrEqual(1e-8);

    // JEE 03: Transfer fraction 0.64 -> ratios 1/4 and 4
    const checkRatio = (ratio: number) => {
      const s = makeBase1D(`jee03-${ratio}`, [
        { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.15, position: { x: -1, y: 0 }, velocity: { x: 4, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
        { id: 'B', label: 'B', kind: 'cart', mass: ratio, radius: 0.15, position: { x: 1, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
      ]);
      const r = stepSimulation(s, 1.0);
      const vB = r.state.bodies[1].velocity.x;
      return (0.5 * ratio * vB * vB) / (0.5 * 1 * 16);
    };
    const f1 = checkRatio(0.25);
    const f2 = checkRatio(4);
    const e3 = Math.max(relErr(f1, 0.64), relErr(f2, 0.64));
    record({
      id: 'JEE-03', page: 18, title: 'Mass ratios for 0.64 transfer fraction', model: 'rigid-1d',
      inputs: { transferTarget: 0.64 },
      expected: { f_quarter: 0.64, f_four: 0.64 },
      actual: { f_quarter: f1, f_four: f2 },
      maxRelError: e3, tolerance: 1e-8,
    });
    expect(e3).toBeLessThanOrEqual(1e-8);

    // JEE 04: Two observers mA=mB=1, uA=3, uB=-1, e=0.5 -> lab 0,2; COM -1,+1; loss 3 J
    const s4 = makeBase1D('jee04', [
      { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 0.5, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.2, position: { x: 1, y: 0 }, velocity: { x: -1, y: 0 }, restitution: 0.5, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const r4 = stepSimulation(s4, 1.0);
    const vA4 = r4.state.bodies[0].velocity.x;
    const vB4 = r4.state.bodies[1].velocity.x;
    const e4 = Math.max(
      absErr(vA4, 0),
      relErr(vB4, 2),
      relErr(vA4 - 1, -1),
      relErr(vB4 - 1, 1),
      relErr(r4.events[0].dissipatedEnergy, 3),
    );
    record({
      id: 'JEE-04', page: 18, title: 'Two observers frame-invariant loss', model: 'rigid-1d',
      inputs: { mA: 1, mB: 1, uA: 3, uB: -1, e: 0.5 },
      expected: { vAlab: 0, vBlab: 2, vAcom: -1, vBcom: 1, loss: 3 },
      actual: { vAlab: vA4, vBlab: vB4, vAcom: vA4 - 1, vBcom: vB4 - 1, loss: r4.events[0].dissipatedEnergy },
      maxRelError: e4, tolerance: 1e-8,
    });
    expect(e4).toBeLessThanOrEqual(1e-8);
  });
});
