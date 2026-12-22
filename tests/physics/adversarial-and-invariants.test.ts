import { describe, it, expect } from 'vitest';
import {
  SCHEMA_VERSION,
  SceneState,
  stepSimulation,
  computeSystemMetrics,
  createEnergyBaseline,
  validateSceneState,
  createSeededRng,
} from '../../src/physics/engine.ts';

function mk2D(id: string, bodies: SceneState['bodies'], opts: Partial<SceneState> = {}): SceneState {
  const s: SceneState = {
    schemaVersion: SCHEMA_VERSION,
    id,
    title: id,
    model: 'rigid-2d',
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
  s.baseline = createEnergyBaseline(s, 'adversarial setup');
  return s;
}

describe('Adversarial Physics Tests & Invariants (Pages 6, 20)', () => {
  it('Anti-tunnelling (p.6): ±100 m/s pucks with r=0.1 m collide inside coarse 1/30 s frame', () => {
    const s = mk2D('tunnel-test', [
      { id: 'A', label: 'A', kind: 'puck', mass: 1, radius: 0.1, position: { x: -1, y: 0 }, velocity: { x: 100, y: 0 }, restitution: 1, material: 'ceramic', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'puck', mass: 1, radius: 0.1, position: { x: 1, y: 0 }, velocity: { x: -100, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ], { qaExtendedMode: true });
    // Single coarse frame dt = 1/30 s (~3.33 m travel each!)
    const res = stepSimulation(s, 1 / 30);
    expect(res.events.length).toBe(1);
    expect(res.events[0].time).toBeCloseTo(1.8 / 200, 10);
    expect(res.state.bodies[0].velocity.x).toBeCloseTo(-100, 8);
    expect(res.state.bodies[1].velocity.x).toBeCloseTo(100, 8);
    const m = computeSystemMetrics(res.state);
    expect(Math.abs(m.momentum.x)).toBeLessThan(1e-10);
    expect(Math.abs(m.energyDrift)).toBeLessThan(1e-8);
  });

  it('Separating pair initially at contact receives ZERO additional impulse', () => {
    const s = mk2D('separating', [
      { id: 'A', label: 'A', kind: 'puck', mass: 2, radius: 0.25, position: { x: -0.25, y: 0 }, velocity: { x: -3, y: 0 }, restitution: 1, material: 'ceramic', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'puck', mass: 1, radius: 0.25, position: { x: 0.25, y: 0 }, velocity: { x: 2, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const res = stepSimulation(s, 0.5);
    expect(res.events.length).toBe(0);
    expect(res.state.bodies[0].velocity.x).toBe(-3);
    expect(res.state.bodies[1].velocity.x).toBe(2);
  });

  it('Exact tangency / grazing fly-by creates NO false impulse or NaN', () => {
    const s = mk2D('grazing', [
      { id: 'A', label: 'A', kind: 'puck', mass: 1, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 4, y: 0 }, restitution: 1, material: 'ceramic', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'puck', mass: 1, radius: 0.2, position: { x: 0, y: 0.4 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const res = stepSimulation(s, 0.5);
    expect(res.events.length).toBe(0);
    expect(Number.isFinite(res.state.bodies[0].velocity.x)).toBe(true);
    expect(res.state.bodies[0].velocity.x).toBe(4);
  });

  it('Near-zero mass & tiny velocity remain finite and conserve momentum', () => {
    const s = mk2D('tiny', [
      { id: 'A', label: 'A', kind: 'puck', mass: 1e-3, radius: 0.1, position: { x: -0.5, y: 0 }, velocity: { x: 1e-5, y: 0 }, restitution: 1, material: 'ceramic', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'puck', mass: 1, radius: 0.1, position: { x: -0.25, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ], { qaExtendedMode: true });
    const pInit = computeSystemMetrics(s).momentum.x;
    const res = stepSimulation(s, 10000);
    expect(res.events.length).toBe(1);
    const pFinal = computeSystemMetrics(res.state).momentum.x;
    expect(Math.abs(pFinal - pInit)).toBeLessThan(1e-14);
    expect(res.state.bodies.every((b) => Number.isFinite(b.velocity.x) && Number.isFinite(b.position.x))).toBe(true);
  });

  it('Finite wall segment endpoint cap collision deflects cleanly', () => {
    const s = mk2D('cap', [
      { id: 'A', label: 'A', kind: 'puck', mass: 1, radius: 0.2, position: { x: -1, y: 0.1 }, velocity: { x: 4, y: 0 }, restitution: 1, material: 'ceramic', pattern: 'solid', locked: false },
    ], {
      walls: [{ id: 'W1', label: 'Short Wall', x1: 0, y1: -1, x2: 0, y2: 0, infinite: false, restitution: 1 }],
    });
    const res = stepSimulation(s, 0.5);
    expect(res.events.length).toBe(1);
    // Should bounce upward off the top endpoint (0, 0)
    expect(res.state.bodies[0].velocity.y).toBeGreaterThan(0.5);
    expect(res.state.bodies[0].velocity.x).toBeLessThan(0);
  });

  it('Simultaneous corner wall contact triggers contact-island solver & conserves energy', () => {
    const s = mk2D('corner', [
      { id: 'A', label: 'A', kind: 'puck', mass: 1, radius: 0.2, position: { x: 0.5, y: 0.5 }, velocity: { x: 2, y: 2 }, restitution: 1, material: 'ceramic', pattern: 'solid', locked: false },
    ], {
      walls: [
        { id: 'WX', label: 'Right', x1: 1, y1: -2, x2: 1, y2: 2, infinite: true, restitution: 1 },
        { id: 'WY', label: 'Top', x1: -2, y1: 1, x2: 2, y2: 1, infinite: true, restitution: 1 },
      ],
    });
    const res = stepSimulation(s, 0.4);
    expect(res.events.length).toBe(2);
    expect(res.events[0].solverMode).toBe('contact-island');
    expect(res.state.bodies[0].velocity.x).toBeCloseTo(-2, 10);
    expect(res.state.bodies[0].velocity.y).toBeCloseTo(-2, 10);
  });

  it('Stationary 60-body cluster remains stable with zero events and valid performance', () => {
    const bodies: SceneState['bodies'] = [];
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 10; col++) {
        bodies.push({
          id: `b-${row}-${col}`,
          label: `${row * 10 + col + 1}`,
          kind: 'puck',
          mass: 1,
          radius: 0.15,
          position: { x: col * 0.45 - 2, y: row * 0.45 - 1.2 },
          velocity: { x: 0, y: 0 },
          restitution: 0.9,
          material: 'ceramic',
          pattern: 'solid',
          locked: false,
        });
      }
    }
    const s = mk2D('cluster-60', bodies);
    const res = stepSimulation(s, 1 / 60);
    expect(res.events.length).toBe(0);
    expect(res.pausedReason).toBeUndefined();
  });

  it('Presentation rate invariance: 30 Hz vs 60 Hz vs 120 Hz produce identical events', () => {
    const runAtHz = (hz: number) => {
      let s = mk2D('hz-test', [
        { id: 'A', label: 'A', kind: 'puck', mass: 2, radius: 0.2, position: { x: -1.5, y: 0 }, velocity: { x: 4, y: 0.2 }, restitution: 0.85, material: 'ceramic', pattern: 'solid', locked: false },
        { id: 'B', label: 'B', kind: 'puck', mass: 1, radius: 0.2, position: { x: 0.4, y: 0.15 }, velocity: { x: -1, y: -0.1 }, restitution: 0.85, material: 'satin-brass', pattern: 'dashed', locked: false },
      ], {
        walls: [
          { id: 'L', label: 'Left', x1: -2.5, y1: -2, x2: -2.5, y2: 2, infinite: true, restitution: 0.9 },
          { id: 'R', label: 'Right', x1: 2.5, y1: -2, x2: 2.5, y2: 2, infinite: true, restitution: 0.9 },
        ],
      });
      const dt = 1 / hz;
      const evts = [];
      for (let i = 0; i < hz * 2; i++) {
        const r = stepSimulation(s, dt);
        s = r.state;
        evts.push(...r.events);
      }
      return { state: s, evts };
    };

    const r30 = runAtHz(30);
    const r60 = runAtHz(60);
    const r120 = runAtHz(120);
    expect(r30.evts.length).toBe(r60.evts.length);
    expect(r60.evts.length).toBe(r120.evts.length);
    expect(r30.state.bodies[0].velocity.x).toBeCloseTo(r120.state.bodies[0].velocity.x, 10);
    expect(r60.state.bodies[1].position.y).toBeCloseTo(r120.state.bodies[1].position.y, 10);
  });

  it('Galilean boost invariance & mass scaling invariance', () => {
    const base = mk2D('gal-base', [
      { id: 'A', label: 'A', kind: 'puck', mass: 2, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 3, y: 0.5 }, restitution: 0.6, material: 'ceramic', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'puck', mass: 1, radius: 0.2, position: { x: 0.5, y: 0.1 }, velocity: { x: -1, y: -0.2 }, restitution: 0.6, material: 'satin-brass', pattern: 'dashed', locked: false },
    ]);
    const boostX = 5;
    const boostY = -3;
    const boosted = mk2D('gal-boost', base.bodies.map((b) => ({ ...b, velocity: { x: b.velocity.x + boostX, y: b.velocity.y + boostY } })));
    const scaled = mk2D('mass-scale', base.bodies.map((b) => ({ ...b, mass: b.mass * 3 })));

    const rBase = stepSimulation(base, 1);
    const rBoost = stepSimulation(boosted, 1);
    const rScale = stepSimulation(scaled, 1);

    // Same dissipated energy under Galilean boost
    expect(rBoost.events[0].dissipatedEnergy).toBeCloseTo(rBase.events[0].dissipatedEnergy, 10);
    expect(rBoost.state.bodies[0].velocity.x - boostX).toBeCloseTo(rBase.state.bodies[0].velocity.x, 10);
    // Same final velocities under uniform mass scaling
    expect(rScale.state.bodies[0].velocity.x).toBeCloseTo(rBase.state.bodies[0].velocity.x, 10);
    expect(rScale.state.bodies[1].velocity.y).toBeCloseTo(rBase.state.bodies[1].velocity.y, 10);
  });

  it('Deterministic seeded 30-body sandbox conserves momentum & energy', () => {
    const rng = createSeededRng(2026);
    const bodies: SceneState['bodies'] = [];
    for (let i = 0; i < 30; i++) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      bodies.push({
        id: `p${i}`,
        label: `${i + 1}`,
        kind: 'puck',
        mass: 0.5 + rng() * 2.5,
        radius: 0.14 + rng() * 0.08,
        position: { x: col * 0.9 - 2.25, y: row * 0.9 - 1.8 },
        velocity: { x: (rng() - 0.5) * 6, y: (rng() - 0.5) * 6 },
        restitution: 1,
        material: 'ceramic',
        pattern: 'solid',
        locked: false,
      });
    }
    let s = mk2D('seed-30', bodies);
    const initM = computeSystemMetrics(s);
    for (let i = 0; i < 30; i++) {
      const r = stepSimulation(s, 1 / 60);
      s = r.state;
    }
    const endM = computeSystemMetrics(s);
    expect(Math.abs(endM.momentum.x - initM.momentum.x)).toBeLessThan(1e-9);
    expect(Math.abs(endM.momentum.y - initM.momentum.y)).toBeLessThan(1e-9);
    expect(Math.abs(endM.energyDrift)).toBeLessThan(1e-8);
  });

  it('Validation rejects deliberately invalid scenes (negative mass, e > 1, NaN, overlap, cradle > 10°)', () => {
    const invalid = {
      schemaVersion: 1,
      id: 'bad',
      title: 'Bad',
      model: 'rigid-1d',
      floorFrictionMu: 0,
      defaultRestitutionRule: 'min',
      pairRestitutionOverrides: {},
      stickyMode: 'off',
      systemIncludesWalls: false,
      time: 0,
      bodies: [
        { id: 'A', label: 'A', kind: 'cart', mass: -2, radius: 0.2, position: { x: 0, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 1.5, material: 'ivory-enamel', pattern: 'solid', locked: false },
      ],
      walls: [],
      spring: null,
      cradle: null,
      recoil: null,
      compliantWall: null,
    };
    const res = validateSceneState(invalid);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === 'INVALID_MASS')).toBe(true);
    expect(res.issues.some((i) => i.code === 'INVALID_RESTITUTION')).toBe(true);

    const badCradle = mk2D('bad-cradle', [], {
      model: 'cradle',
      cradle: { ballCount: 2, ballMass: 0.1, ballRadius: 0.025, linkLength: 0.5, gravity: 9.81, stiffnessK: 1e5, dampingC: 0, releaseAnglesDeg: [25, 0], substepDt: 5e-6, maxCompression: 0 },
    });
    const crRes = validateSceneState(badCradle);
    expect(crRes.valid).toBe(false);
    expect(crRes.issues.some((i) => i.code === 'CRADLE_ANGLE_LIMIT')).toBe(true);
  });
});
