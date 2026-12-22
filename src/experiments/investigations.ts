import {
  SCHEMA_VERSION,
  SceneState,
  createEnergyBaseline,
  createSeededRng,
} from '../physics/engine.ts';

export type SyllabusTag = 'JEE 2026 Core' | 'Enrichment / Modelling';

export interface InvestigationPreset {
  id: string;
  label: string;
  description: string;
  build: () => SceneState;
}

export interface InvestigationDef {
  id: string;
  number: string; // '01'..'09', 'SB', '30', '60'
  shortTitle: string;
  title: string;
  subtitle: string;
  syllabusTag: SyllabusTag;
  modelLabel: string;
  viewMode: 'side' | 'top';
  predictionQuestion: string;
  predictionOptions: string[];
  predictionAnswerIndex: number;
  predictionExplanation: string;
  guidedChecklist: string[];
  derivationSteps: { label: string; equation: string; note: string }[];
  signConvention: string;
  constraintsNote: string;
  defaultCamera: { centerX: number; centerY: number; scalePxPerM: number };
  defaultOverlays: {
    velocity: boolean;
    momentum: boolean;
    com: boolean;
    trails: boolean;
    normal: boolean;
    impulse: boolean;
    ghostContact: boolean;
    arithmeticMean: boolean;
  };
  defaultGraphTab: 'momentum' | 'energy' | 'com' | 'force' | 'sweep';
  presets: InvestigationPreset[];
  buildOpening: () => SceneState;
}

function finalize(s: Omit<SceneState, 'schemaVersion' | 'dissipatedEnergy' | 'externalWork' | 'externalImpulse' | 'baseline'>): SceneState {
  const full: SceneState = {
    schemaVersion: SCHEMA_VERSION,
    dissipatedEnergy: 0,
    externalWork: 0,
    externalImpulse: { x: 0, y: 0 },
    ...s,
  };
  full.baseline = createEnergyBaseline(full, `Opening: ${s.title}`);
  return full;
}

export function buildOpeningAirTrack(e = 1, mA = 2, uA = 3, mB = 1, uB = 0): SceneState {
  return finalize({
    id: 'exp-01-opening',
    title: 'Air-Track Carts',
    model: 'rigid-1d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      {
        id: 'A', label: 'A', kind: 'cart', mass: mA, radius: 0.25,
        position: { x: -1.0, y: 0 }, velocity: { x: uA, y: 0 },
        restitution: e, material: 'ivory-enamel', pattern: 'solid', locked: false,
      },
      {
        id: 'B', label: 'B', kind: 'cart', mass: mB, radius: 0.25,
        position: { x: 0.5, y: 0 }, velocity: { x: uB, y: 0 },
        restitution: e, material: 'satin-brass', pattern: 'dashed', locked: false,
      },
    ],
    walls: [],
    spring: null, cradle: null, recoil: null, compliantWall: null,
  });
}

export function buildBilliardsOblique(e = 1): SceneState {
  const r = 0.25;
  const d = 2 * r;
  return finalize({
    id: 'exp-02-billiards',
    title: 'Billiards and Oblique Impact',
    model: 'rigid-2d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      {
        id: 'A', label: 'A', kind: 'puck', mass: 1, radius: r,
        position: { x: -1.5, y: 0 }, velocity: { x: 5, y: 0 },
        restitution: e, material: 'ceramic', pattern: 'solid', locked: false,
      },
      {
        id: 'B', label: 'B', kind: 'puck', mass: 1, radius: r,
        position: { x: d * 0.6, y: d * 0.8 }, velocity: { x: 0, y: 0 },
        restitution: e, material: 'satin-brass', pattern: 'dashed', locked: false,
      },
    ],
    walls: [],
    spring: null, cradle: null, recoil: null, compliantWall: null,
  });
}

export function buildStickyClay(mA = 3, uA = 4, mB = 1, uB = -2): SceneState {
  return finalize({
    id: 'exp-03-sticky',
    title: 'Sticky Clay',
    model: 'sticky-1d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'head-on',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      {
        id: 'A', label: 'A', kind: 'clay', mass: mA, radius: 0.26,
        position: { x: -1.2, y: 0 }, velocity: { x: uA, y: 0 },
        restitution: 0, material: 'sakura-clay', pattern: 'solid', locked: false,
      },
      {
        id: 'B', label: 'B', kind: 'clay', mass: mB, radius: 0.22,
        position: { x: 0.8, y: 0 }, velocity: { x: uB, y: 0 },
        restitution: 0, material: 'sakura-clay', pattern: 'dashed', locked: false,
      },
    ],
    walls: [],
    spring: null, cradle: null, recoil: null, compliantWall: null,
  });
}

export function buildNewtonsCradle(liftedCount = 1, angleDeg = 8): SceneState {
  const n = 5;
  const r = 0.05;
  const L = 0.6;
  const clampedAng = Math.min(10, Math.max(1, Math.abs(angleDeg)));
  const rad = (clampedAng * Math.PI) / 180;
  const angles = Array.from({ length: n }, (_, i) => (i < liftedCount ? -clampedAng : 0));
  const bodies = Array.from({ length: n }, (_, i) => {
    const xEq = (i - (n - 1) / 2) * (2 * r);
    const x = i < liftedCount ? xEq - L * Math.sin(rad) : xEq;
    const u = x - xEq;
    const y = (u * u) / (2 * L);
    return {
      id: `b${i}`,
      label: `${i + 1}`,
      kind: 'cradle-ball' as const,
      mass: 0.1,
      radius: r,
      position: { x, y },
      velocity: { x: 0, y: 0 },
      restitution: 1,
      material: 'polished-steel' as const,
      pattern: (i % 2 === 0 ? 'solid' : 'dashed') as 'solid' | 'dashed',
      locked: false,
    };
  });
  return finalize({
    id: 'exp-04-cradle',
    title: "Newton's Cradle",
    model: 'cradle',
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
    cradle: {
      ballCount: n,
      ballMass: 0.1,
      ballRadius: r,
      linkLength: L,
      gravity: 9.81,
      stiffnessK: 5e6,
      dampingC: 0,
      releaseAnglesDeg: angles,
      substepDt: 5e-6,
      maxCompression: 0,
      liftedCount,
    },
    recoil: null,
    compliantWall: null,
  });
}

export function buildRecoilScene(u0 = 0, J = 3, externallyHeld = false): SceneState {
  const r = 0.22;
  return finalize({
    id: 'exp-05-recoil',
    title: 'Recoil and Internal Impulse',
    model: 'recoil',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      {
        id: 'L', label: 'A', kind: 'cart', mass: 1, radius: r,
        position: { x: -r - 0.005, y: 0 }, velocity: { x: u0, y: 0 },
        restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false,
      },
      {
        id: 'R', label: 'B', kind: 'cart', mass: 3, radius: r,
        position: { x: r + 0.005, y: 0 }, velocity: { x: u0, y: 0 },
        restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false,
      },
    ],
    walls: [],
    spring: null,
    cradle: null,
    recoil: {
      leftBodyId: 'L',
      rightBodyId: 'R',
      impulseJ: J,
      reservoirEnergy: 12,
      energyUsed: 0,
      externallyHeld,
      fired: false,
      fireTime: 0.15,
    },
    compliantWall: null,
  });
}

export function buildSpringScene(k = 200, xComp = 0.1, mode: 'release' | 'attached' = 'release'): SceneState {
  const restLength = 0.55;
  const gap = restLength - xComp;
  const r = 0.22;
  return finalize({
    id: 'exp-06-spring',
    title: 'Spring Separation',
    model: 'spring',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      {
        id: 'L', label: 'A', kind: 'cart', mass: 1, radius: r,
        position: { x: -(gap / 2 + r), y: 0 }, velocity: { x: 0, y: 0 },
        restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false,
      },
      {
        id: 'R', label: 'B', kind: 'cart', mass: 3, radius: r,
        position: { x: gap / 2 + r, y: 0 }, velocity: { x: 0, y: 0 },
        restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false,
      },
    ],
    walls: [],
    spring: {
      bodyAId: 'L',
      bodyBId: 'R',
      k,
      restLength,
      initialCompression: xComp,
      mode,
      disengaged: false,
    },
    cradle: null,
    recoil: null,
    compliantWall: null,
  });
}

export function buildRigidWallScene(): SceneState {
  return finalize({
    id: 'exp-07-wall-rigid',
    title: 'Wall Bounce and Impulse (Rigid)',
    model: 'rigid-2d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      {
        id: 'A', label: 'A', kind: 'puck', mass: 0.2, radius: 0.14,
        position: { x: -0.6, y: -0.6 }, velocity: { x: 4, y: 3 },
        restitution: 0.5, material: 'ceramic', pattern: 'solid', locked: false,
      },
    ],
    walls: [
      { id: 'W1', label: 'Vertical Wall', x1: 1.0, y1: -1.6, x2: 1.0, y2: 1.6, infinite: false, restitution: 0.5, locked: true },
    ],
    spring: null, cradle: null, recoil: null, compliantWall: null,
  });
}

export function buildCompliantWallScene(k = 1000, dampingC = 0): SceneState {
  return finalize({
    id: 'exp-07-wall-compliant',
    title: 'Wall Force-Time Lab (Compliant Spring)',
    model: 'compliant-wall',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      {
        id: 'A', label: 'A', kind: 'puck', mass: 1, radius: 0.18,
        position: { x: -0.2, y: 0 }, velocity: { x: 2, y: 0 },
        restitution: 1, material: 'ceramic', pattern: 'solid', locked: false,
      },
    ],
    walls: [
      { id: 'CW', label: 'Spring Wall', x1: 0.8, y1: -1.2, x2: 0.8, y2: 1.2, infinite: false, restitution: 1, locked: true },
    ],
    spring: null,
    cradle: null,
    recoil: null,
    compliantWall: {
      bodyId: 'A',
      wallX: 0.8,
      wallSide: 'right',
      stiffnessK: k,
      dampingC,
      substepDt: 2e-5,
      inContact: false,
      maxCompression: 0,
      peakForce: 0,
      integratedImpulse: 0,
    },
  });
}

export function buildThreeCartsSequence(): SceneState {
  return finalize({
    id: 'exp-08-three-carts',
    title: 'Three Equal Carts Sequence',
    model: 'rigid-1d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.18, position: { x: -1.8, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.18, position: { x: -0.1, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
      { id: 'C', label: 'C', kind: 'cart', mass: 1, radius: 0.18, position: { x: 1.4, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'teal-anodized', pattern: 'dotted', locked: false },
    ],
    walls: [], spring: null, cradle: null, recoil: null, compliantWall: null,
  });
}

export function buildHeavyTargetSequence(): SceneState {
  return finalize({
    id: 'exp-08-heavy',
    title: 'Heavy Target (1 kg vs 5 kg)',
    model: 'rigid-1d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.18, position: { x: -1.2, y: 0 }, velocity: { x: 6, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 5, radius: 0.28, position: { x: 0.6, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
    ],
    walls: [], spring: null, cradle: null, recoil: null, compliantWall: null,
  });
}

export function buildSimultaneousCluster(): SceneState {
  return finalize({
    id: 'exp-08-simul',
    title: 'Simultaneous Touching Carts (Island Solver)',
    model: 'rigid-1d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.2, position: { x: -0.9, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.2, position: { x: 0.0, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
      { id: 'C', label: 'C', kind: 'cart', mass: 1, radius: 0.2, position: { x: 0.4, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'teal-anodized', pattern: 'dotted', locked: false },
    ],
    walls: [], spring: null, cradle: null, recoil: null, compliantWall: null,
  });
}

export function buildRicochetChain(): SceneState {
  return finalize({
    id: 'exp-08-ricochet',
    title: 'Ricochet Chain in Arena',
    model: 'rigid-2d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [
      { id: 'A', label: 'A', kind: 'puck', mass: 1.5, radius: 0.16, position: { x: -1.8, y: -0.4 }, velocity: { x: 4.5, y: 1.6 }, restitution: 0.95, material: 'ceramic', pattern: 'solid', locked: false },
      { id: 'B', label: 'B', kind: 'puck', mass: 1, radius: 0.16, position: { x: -0.4, y: 0.3 }, velocity: { x: 0, y: 0 }, restitution: 0.95, material: 'satin-brass', pattern: 'dashed', locked: false },
      { id: 'C', label: 'C', kind: 'puck', mass: 1, radius: 0.16, position: { x: 0.5, y: -0.35 }, velocity: { x: -0.5, y: 0.4 }, restitution: 0.95, material: 'teal-anodized', pattern: 'dotted', locked: false },
      { id: 'D', label: 'D', kind: 'puck', mass: 2, radius: 0.2, position: { x: 1.4, y: 0.2 }, velocity: { x: -1.2, y: -0.8 }, restitution: 0.95, material: 'ivory-enamel', pattern: 'double', locked: false },
    ],
    walls: [
      { id: 'WL', label: 'Left', x1: -2.6, y1: -1.4, x2: -2.6, y2: 1.4, infinite: false, restitution: 0.95, locked: true },
      { id: 'WR', label: 'Right', x1: 2.6, y1: -1.4, x2: 2.6, y2: 1.4, infinite: false, restitution: 0.95, locked: true },
      { id: 'WT', label: 'Top', x1: -2.6, y1: 1.4, x2: 2.6, y2: 1.4, infinite: false, restitution: 0.95, locked: true },
      { id: 'WB', label: 'Bottom', x1: -2.6, y1: -1.4, x2: 2.6, y2: -1.4, infinite: false, restitution: 0.95, locked: true },
    ],
    spring: null, cradle: null, recoil: null, compliantWall: null,
  });
}

export function buildManyBodySandbox(count: 30 | 60, seed = 2026): SceneState {
  const rng = createSeededRng(seed);
  const cols = count === 30 ? 6 : 10;
  const rows = Math.ceil(count / cols);
  const halfW = count === 30 ? 3.2 : 4.2;
  const halfH = count === 30 ? 2.0 : 2.6;
  const spacingX = (halfW * 1.8) / cols;
  const spacingY = (halfH * 1.8) / rows;
  const materials = ['ivory-enamel', 'satin-brass', 'ceramic', 'teal-anodized', 'sakura-clay'] as const;
  const patterns = ['solid', 'dashed', 'dotted', 'double'] as const;

  const bodies = Array.from({ length: count }, (_, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = -halfW * 0.8 + col * spacingX + (rng() - 0.5) * 0.08;
    const y = -halfH * 0.78 + row * spacingY + (rng() - 0.5) * 0.08;
    return {
      id: `p${i + 1}`,
      label: `${i + 1}`,
      kind: 'puck' as const,
      mass: Number((0.4 + rng() * 2.2).toFixed(2)),
      radius: count === 30 ? 0.13 + rng() * 0.04 : 0.10 + rng() * 0.03,
      position: { x, y },
      velocity: { x: (rng() - 0.5) * 5.2, y: (rng() - 0.5) * 4.4 },
      restitution: 0.98,
      material: materials[i % materials.length],
      pattern: patterns[i % patterns.length],
      locked: false,
    };
  });

  return finalize({
    id: `sandbox-${count}`,
    title: count === 30 ? 'Active 30-Body Sandbox' : '60-Body Stress Scene',
    model: 'rigid-2d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies,
    walls: [
      { id: 'WL', label: 'Left', x1: -halfW, y1: -halfH, x2: -halfW, y2: halfH, infinite: false, restitution: 1, locked: true },
      { id: 'WR', label: 'Right', x1: halfW, y1: -halfH, x2: halfW, y2: halfH, infinite: false, restitution: 1, locked: true },
      { id: 'WT', label: 'Top', x1: -halfW, y1: halfH, x2: halfW, y2: halfH, infinite: false, restitution: 1, locked: true },
      { id: 'WB', label: 'Bottom', x1: -halfW, y1: -halfH, x2: halfW, y2: -halfH, infinite: false, restitution: 1, locked: true },
    ],
    spring: null, cradle: null, recoil: null, compliantWall: null,
    seed,
  });
}

export function buildBlankSandbox(): SceneState {
  return finalize({
    id: 'blank-sandbox',
    title: 'Blank Bench',
    model: 'rigid-2d',
    gravity: 9.81,
    floorFrictionMu: 0,
    defaultRestitutionRule: 'min',
    pairRestitutionOverrides: {},
    stickyMode: 'off',
    systemIncludesWalls: false,
    time: 0,
    bodies: [],
    walls: [],
    spring: null, cradle: null, recoil: null, compliantWall: null,
  });
}

export const INVESTIGATIONS: InvestigationDef[] = [
  {
    id: 'exp-01',
    number: '01',
    shortTitle: 'Air-track carts',
    title: 'Air-track carts',
    subtitle: 'A light cart can leave faster than the heavy cart that struck it.',
    syllabusTag: 'JEE 2026 Core',
    modelLabel: 'Rigid 1D impulse · +x right, +y up',
    viewMode: 'side',
    predictionQuestion: 'Cart A (2 kg, +3 m/s) strikes stationary Cart B (1 kg) elastically (e = 1). Which cart moves faster after impact?',
    predictionOptions: [
      'Cart A moves faster than Cart B',
      'Cart B moves faster than Cart A',
      'Both move at the same speed',
      'Cart A comes to a complete stop',
    ],
    predictionAnswerIndex: 1,
    predictionExplanation: 'Because mA > mB and e = 1, Cart A slows to +1 m/s while lighter Cart B accelerates to +4 m/s. Total momentum stays +6 kg·m/s and kinetic energy stays 9 J.',
    guidedChecklist: [
      'Start with equal masses (1 kg each), B stationary, e = 1 — observe velocity exchange.',
      'Set e = 0.5 and inspect the Collision Event Card kinetic-energy loss.',
      'Set e = 0 and verify equal outgoing speeds without welding the carts together.',
      'Open the Mass-Ratio Sweep graph and sweep mB/mA while keeping uA unchanged.',
    ],
    derivationSteps: [
      { label: 'Momentum balance', equation: 'mₐuₐ + mᵦuᵦ = mₐvₐ + mᵦvᵦ', note: 'Isolated horizontal system: zero external impulse along the rail.' },
      { label: 'Restitution rule', equation: 'vᵦ − vₐ = e(uₐ − uᵦ)', note: 'For A left of B approaching with uₐ > uᵦ.' },
      { label: 'Outgoing vₐ', equation: 'vₐ = [mₐuₐ + mᵦuᵦ − emᵦ(uₐ − uᵦ)] / (mₐ + mᵦ)', note: 'Negative result reverses arrow direction leftward.' },
      { label: 'Outgoing vᵦ', equation: 'vᵦ = [mₐuₐ + mᵦuᵦ + emₐ(uₐ − uᵦ)] / (mₐ + mᵦ)', note: 'When mₐ > mᵦ and e = 1, vᵦ exceeds uₐ.' },
    ],
    signConvention: 'Rightward (+x) is positive. Reversed arrows indicate negative signed velocity and momentum.',
    constraintsNote: 'Ideal isolated rail by default (air drag & floor friction off). Enable optional constant opposing drag separately.',
    defaultCamera: { centerX: 0.1, centerY: 0, scalePxPerM: 170 },
    defaultOverlays: { velocity: true, momentum: false, com: false, trails: true, normal: false, impulse: true, ghostContact: false, arithmeticMean: false },
    defaultGraphTab: 'momentum',
    presets: [
      { id: 'opening', label: 'Opening (2 kg / 1 kg, e=1)', description: 'vA=+1, vB=+4 m/s', build: () => buildOpeningAirTrack(1, 2, 3, 1, 0) },
      { id: 'equal', label: 'Equal masses (e=1)', description: 'Complete velocity exchange', build: () => buildOpeningAirTrack(1, 1, 3, 1, 0) },
      { id: 'half', label: 'Challenge 1A (e=0.5)', description: '2 kg @ +3 vs 1 kg @ 0', build: () => buildOpeningAirTrack(0.5, 2, 3, 1, 0) },
      { id: 'both-rev', label: 'Challenge 1B (both reverse)', description: '1 kg @ +4 vs 3 kg @ −2', build: () => buildOpeningAirTrack(1, 1, 4, 3, -2) },
      { id: 'zero-e', label: 'e = 0 (unwelded)', description: 'Equal outgoing v, no merge', build: () => buildOpeningAirTrack(0, 2, 3, 1, 0) },
    ],
    buildOpening: () => buildOpeningAirTrack(1, 2, 3, 1, 0),
  },
  {
    id: 'exp-02',
    number: '02',
    shortTitle: '2D billiards',
    title: 'Billiards and oblique impact',
    subtitle: 'The contact normal matters more than the incoming velocity arrow.',
    syllabusTag: 'JEE 2026 Core',
    modelLabel: 'Rigid 2D smooth disks · +x right, +y up',
    viewMode: 'top',
    predictionQuestion: 'Equal 1 kg smooth pucks collide obliquely with e = 1 (puck B initially at rest). What angle separates their nonzero outgoing velocity vectors?',
    predictionOptions: ['45°', '60°', '90° (mutually perpendicular)', 'Depends on the impact parameter'],
    predictionAnswerIndex: 2,
    predictionExplanation: 'Because mA = mB, uB = 0, and e = 1, kinetic energy gives vA² + vB² = uA² while momentum gives vA + vB = uA, forcing vA · vB = 0 (90°).',
    guidedChecklist: [
      'Enable the Ghost First Contact overlay to inspect the line of centres (normal) and tangent.',
      'Play Challenge 2A (e = 1) and verify vA = (3.2, −2.4), vB = (1.8, 2.4) m/s and vA · vB = 0.',
      'Switch restitution to e = 0.5 and confirm Px = +5, Py = 0 kg·m/s while K drops by 1.6875 J.',
      'Drag Puck B off-path to test a true miss — no false collision event is created.',
    ],
    derivationSteps: [
      { label: 'Decompose on n & t', equation: 'uₙ = u · n,   uₜ = u · t', note: 'n points from A centre to B centre at contact; t ⊥ n.' },
      { label: 'Tangential unchanged', equation: 'vₐₜ = uₐₜ,   vᵦₜ = uᵦₜ', note: 'Smooth frictionless contact applies zero tangential impulse.' },
      { label: 'Normal impulse', equation: 'j = −(1 + e)(uᵦₙ − uₐₙ) / (1/mₐ + 1/mᵦ)', note: '1D restitution formula applied purely along n.' },
      { label: 'Momentum closure', equation: 'pₐ′ + pᵦ′ = pₐ + pᵦ (both x and y)', note: 'Check the head-to-tail momentum polygon.' },
    ],
    signConvention: 'Top-down right-handed plane: +x right, +y up. Zero vectors are excluded from angle calculations.',
    constraintsNote: 'Translational smooth-disk model only — no spin or rolling friction.',
    defaultCamera: { centerX: -0.2, centerY: 0.15, scalePxPerM: 185 },
    defaultOverlays: { velocity: true, momentum: true, com: false, trails: true, normal: true, impulse: true, ghostContact: true, arithmeticMean: false },
    defaultGraphTab: 'momentum',
    presets: [
      { id: 'c2a', label: 'Challenge 2A (e=1)', description: 'n = (0.6, 0.8), 90° split', build: () => buildBilliardsOblique(1) },
      { id: 'c2b', label: 'Challenge 2B (e=0.5)', description: 'Loss 1.6875 J, P=(5,0)', build: () => buildBilliardsOblique(0.5) },
      { id: 'grazing', label: 'Near-miss / grazing', description: 'Verify zero false impulse', build: () => { const s = buildBilliardsOblique(1); s.bodies[1].position = { x: 0.3, y: 0.52 }; return s; } },
    ],
    buildOpening: () => buildBilliardsOblique(1),
  },
  {
    id: 'exp-03',
    number: '03',
    shortTitle: 'Sticky clay',
    title: 'Sticky clay',
    subtitle: 'Explicit perfectly inelastic merging vs ordinary e = 0 smooth contact.',
    syllabusTag: 'JEE 2026 Core',
    modelLabel: 'Explicit sticky merge (head-on / guided carriage)',
    viewMode: 'side',
    predictionQuestion: 'A 3 kg clay block at +4 m/s sticks head-on to a 1 kg block at −2 m/s. What fraction of kinetic energy is lost to deformation/heat?',
    predictionOptions: ['Less than one quarter', 'About 51.9% (13.5 J of 26 J)', '100% — all kinetic energy is gone', '0% — energy is conserved as K'],
    predictionAnswerIndex: 1,
    predictionExplanation: 'Total P = +10 kg·m/s across M = 4 kg gives v = +2.5 m/s and K_after = 12.5 J. The 13.5 J difference is converted into internal deformation and thermal energy.',
    guidedChecklist: [
      'Run the opening merge (3 kg @ +4, 1 kg @ −2) and confirm composite mass 4 kg at +2.5 m/s.',
      'Rewind across the merge using t− / t+ to inspect pre-merge bodies vs composite body.',
      'Compare with Experiment 01 (e = 0 unwelded) to see why e = 0 does not automatically merge.',
      'Check the off-axis note: free off-axis merges require angular momentum, which this engine excludes.',
    ],
    derivationSteps: [
      { label: 'Composite velocity', equation: 'v = (mₐuₐ + mᵦuᵦ) / (mₐ + mᵦ) = P / M', note: 'Continuous COM position retained across merge.' },
      { label: 'Kinetic energy after', equation: 'K_after = |P|² / (2M)', note: 'Minimum K consistent with total momentum P.' },
      { label: 'Converted energy', equation: 'K_loss = ½ μ (uₐ − uᵦ)²', note: 'Converted to internal deformation and heat — never "destroyed".' },
    ],
    signConvention: '+x right. Composite retains parent IDs and shapes for replay.',
    constraintsNote: 'Off-axis free sticking rotates to conserve angular momentum; only head-on capture or non-rotating guided carriage is enabled.',
    defaultCamera: { centerX: 0, centerY: 0, scalePxPerM: 175 },
    defaultOverlays: { velocity: true, momentum: true, com: true, trails: true, normal: false, impulse: true, ghostContact: false, arithmeticMean: false },
    defaultGraphTab: 'energy',
    presets: [
      { id: 'c3a', label: 'Challenge 3A (3 kg / 1 kg)', description: 'v=+2.5, loss=13.5 J', build: () => buildStickyClay(3, 4, 1, -2) },
      { id: 'c3b', label: 'Challenge 3B (2 kg / 4 kg)', description: '1/3 of K remains', build: () => buildStickyClay(2, 3, 4, 0) },
    ],
    buildOpening: () => buildStickyClay(3, 4, 1, -2),
  },
  {
    id: 'exp-04',
    number: '04',
    shortTitle: "Newton's cradle",
    title: "Newton's cradle",
    subtitle: 'Resolved Hertzian compression waves through a suspended steel chain.',
    syllabusTag: 'Enrichment / Modelling',
    modelLabel: 'Small-angle (≤10°) Hertzian contact · Velocity-Verlet',
    viewMode: 'side',
    predictionQuestion: 'When ball 1 strikes a stationary 4-ball chain in a real cradle, why does a pure 1D hard-contact sequence not fully explain the chain?',
    predictionOptions: [
      'Momentum conservation fails for steel',
      'Simultaneous chain impacts require finite-duration elastic compression waves',
      'Gravity turns off during impact',
      'The strings carry all kinetic energy',
    ],
    predictionAnswerIndex: 1,
    predictionExplanation: 'Adjacent spheres overlap microscopically and transmit a nonlinear Hertzian force F = k·δ^(3/2) through the chain. Suspension forces also act over the swing.',
    guidedChecklist: [
      'Lift 1 ball at 8° and observe the force-time traces F₀₁, F₁₂, F₂₃, F₃₄ overlapping in succession.',
      'Lift 2 balls and compare the transmitted wave behaviour without scripted motion.',
      'Keep release angle ≤ 10° so the small-angle pendulum restoring force −mgx/L remains valid.',
      'Inspect the magnified Hertz compression inset for actual micro-overlap δ.',
    ],
    derivationSteps: [
      { label: 'Restoring force', equation: 'F_grav ≈ −(mg / L) x', note: 'Valid for small angles θ ≤ 10°.' },
      { label: 'Hertz contact force', equation: 'F_c = max(0, k δ^(3/2) + c δ^(1/2) δ̇)', note: 'Compression-only: zero tension allowed.' },
      { label: 'Stored contact energy', equation: 'U_c = (2/5) k δ^(5/2)', note: 'Exact integral of k δ^(3/2) dδ for conservative case.' },
    ],
    signConvention: 'Horizontal ball displacement x measured from equilibrium. Suspension forces are external over the swing.',
    constraintsNote: 'Release angle restricted to ≤ 10°. Timestep-refined Verlet integrator reports actual emergent dynamics.',
    defaultCamera: { centerX: 0, centerY: 0.25, scalePxPerM: 520 },
    defaultOverlays: { velocity: true, momentum: false, com: false, trails: true, normal: false, impulse: false, ghostContact: false, arithmeticMean: false },
    defaultGraphTab: 'force',
    presets: [
      { id: 'lift-1', label: '1 ball lifted (8°)', description: 'Wave pulse through 5 balls', build: () => buildNewtonsCradle(1, 8) },
      { id: 'lift-2', label: '2 balls lifted (8°)', description: 'Two-ball emergent wave', build: () => buildNewtonsCradle(2, 8) },
      { id: 'lift-3', label: '3 balls lifted (6°)', description: 'Three-ball wave test', build: () => buildNewtonsCradle(3, 6) },
    ],
    buildOpening: () => buildNewtonsCradle(1, 8),
  },
  {
    id: 'exp-05',
    number: '05',
    shortTitle: 'Recoil launcher',
    title: 'Recoil and internal impulse',
    subtitle: 'Equal and opposite internal impulses supplied by a stored energy reservoir.',
    syllabusTag: 'JEE 2026 Core',
    modelLabel: 'Idealised internal impulse · energy reservoir tracked',
    viewMode: 'side',
    predictionQuestion: 'Cart A (1 kg) and Cart B (3 kg) start latched together at rest and receive opposite impulses of 3 N·s. Which cart gains more kinetic energy?',
    predictionOptions: [
      'Cart A (1 kg) gains 3× more kinetic energy',
      'Cart B (3 kg) gains 3× more kinetic energy',
      'Both gain equal kinetic energy',
      'Neither gains kinetic energy',
    ],
    predictionAnswerIndex: 0,
    predictionExplanation: 'Equal magnitude momenta |p| = 3 kg·m/s give K = p²/(2m), so lighter Cart A gets 4.5 J while Cart B gets 1.5 J (total 6 J from the reservoir).',
    guidedChecklist: [
      'Run from rest (J = 3 N·s): verify vA = −3 m/s, vB = +1 m/s, K = 6 J, Vcm = 0.',
      'Load Challenge 5B (shared u₀ = +2 m/s): verify vA = −1, vB = +3, K_init = 8 J, K_final = 14 J, supplied ΔK = 6 J.',
      'Toggle "Externally held launcher" to compare free pair momentum conservation against support impulse.',
    ],
    derivationSteps: [
      { label: 'Opposite impulse', equation: 'pₐ′ = mₐu₀ − J,   pᵦ′ = mᵦu₀ + J', note: 'Total momentum P stays unchanged for the free pair.' },
      { label: 'Supplied energy', equation: 'ΔK = J² / (2μ),   μ = mₐmᵦ / (mₐ + mᵦ)', note: 'Frame-invariant energy drawn from internal reservoir.' },
      { label: 'Reservoir bound', equation: '|J| ≤ √(2μ E_reservoir)', note: 'Requests exceeding stored energy are rejected.' },
    ],
    signConvention: 'Harmless enclosed air-track release latch. +J pushes right cart rightward, −J pushes left cart leftward.',
    constraintsNote: 'Zero weapon analogies. Idealised instantaneous internal impulse event (no invented peak force).',
    defaultCamera: { centerX: 0, centerY: 0, scalePxPerM: 185 },
    defaultOverlays: { velocity: true, momentum: true, com: true, trails: true, normal: false, impulse: true, ghostContact: false, arithmeticMean: false },
    defaultGraphTab: 'momentum',
    presets: [
      { id: 'c5a', label: 'Challenge 5A (from rest)', description: 'vA=−3, vB=+1, K=6 J', build: () => buildRecoilScene(0, 3, false) },
      { id: 'c5b', label: 'Challenge 5B (u₀ = +2 m/s)', description: 'K: 8 J → 14 J, P=+8', build: () => buildRecoilScene(2, 3, false) },
      { id: 'held', label: 'Externally held support', description: 'Support absorbs −J', build: () => buildRecoilScene(0, 3, true) },
    ],
    buildOpening: () => buildRecoilScene(0, 3, false),
  },
  {
    id: 'exp-06',
    number: '06',
    shortTitle: 'Spring separation',
    title: 'Spring separation',
    subtitle: 'Watch stored elastic energy accelerate both carts smoothly.',
    syllabusTag: 'JEE 2026 Core',
    modelLabel: 'Closed-form harmonic oscillator (isolated)',
    viewMode: 'side',
    predictionQuestion: 'You double the initial spring compression x while keeping k and cart masses fixed. How does the spring-to-rest release time change?',
    predictionOptions: ['Doubles', 'Halves', 'Stays exactly the same', 'Increases by √2'],
    predictionAnswerIndex: 2,
    predictionExplanation: 'Simple harmonic period depends only on √(μ/k), not on amplitude x. Doubling x yields 4× stored energy, 2× peak force, 2× final speeds, and identical release time.',
    guidedChecklist: [
      'Run 6A (k=200 N/m, x=0.10 m): verify U=1 J, vA≈−1.2247 m/s, vB≈+0.4082 m/s, t_rel≈0.09619 s.',
      'Compare with 6B (x=0.20 m) using Branch Compare: 4× energy, 2× speeds, 2× peak force, same t_rel.',
      'Switch to Attached Spring mode to observe continuous simple harmonic oscillation.',
    ],
    derivationSteps: [
      { label: 'Elastic energy', equation: 'U = ½ k x²', note: 'Converts smoothly into Kₐ + Kᵦ until disengagement.' },
      { label: 'Reduced frequency', equation: 'ω = √(k / μ),   μ = mₐmᵦ / (mₐ + mᵦ)', note: 'Governs relative motion x(t) = x₀ cos(ωt).' },
      { label: 'Release time', equation: 't_rel = π / (2ω)', note: 'Amplitude-independent disengagement with zero artificial impulse.' },
    ],
    signConvention: 'Equal and opposite spring forces F = ±k·x act along the rail. Massless ideal spring.',
    constraintsNote: 'Isolated case uses exact closed-form solution; friction/wall cases switch to converged Verlet.',
    defaultCamera: { centerX: 0, centerY: 0, scalePxPerM: 220 },
    defaultOverlays: { velocity: true, momentum: true, com: true, trails: true, normal: false, impulse: false, ghostContact: false, arithmeticMean: false },
    defaultGraphTab: 'energy',
    presets: [
      { id: 'c6a', label: 'Challenge 6A (x = 0.10 m)', description: 'U=1 J, t_rel=0.09619 s', build: () => buildSpringScene(200, 0.1, 'release') },
      { id: 'c6b', label: 'Challenge 6B (x = 0.20 m)', description: '4× U, 2× v, same t_rel', build: () => buildSpringScene(200, 0.2, 'release') },
      { id: 'osc', label: 'Attached oscillating spring', description: 'Continuous SHM mode', build: () => buildSpringScene(200, 0.12, 'attached') },
    ],
    buildOpening: () => buildSpringScene(200, 0.1, 'release'),
  },
  {
    id: 'exp-07',
    number: '07',
    shortTitle: 'Wall bounce',
    title: 'Wall bounce and impulse',
    subtitle: 'Distinguish system boundaries, rigid impulses and finite-duration force curves.',
    syllabusTag: 'JEE 2026 Core',
    modelLabel: 'Rigid wall + Compliant linear spring Force-Time Lab',
    viewMode: 'top',
    predictionQuestion: 'A 1 kg puck strikes an undamped k = 1000 N/m wall normally at 2 m/s. How does total impulse ∫F dt compare with a rigid e = 1 wall?',
    predictionOptions: [
      'Larger than rigid impulse',
      'Smaller than rigid impulse',
      'Equal (4 N·s), spread over finite duration ≈ 0.09935 s',
      'Zero because the wall is elastic',
    ],
    predictionAnswerIndex: 2,
    predictionExplanation: 'By the impulse-momentum theorem, changing +2 m/s to −2 m/s requires J = 4 N·s in both models. The compliant wall reveals the real duration π√(m/k) and peak force v√(mk).',
    guidedChecklist: [
      'Run Rigid Wall (7A): verify v = (−2, 3) m/s, Jx = −1.2 N·s, loss = 1.2 J, and NO invented peak force.',
      'Switch to Force-Time Lab (7B): inspect F(t) peak ≈ 63.25 N, δ_max ≈ 0.06325 m, duration ≈ 0.09935 s.',
      'Check the System Scope toggle: wall contact adds external impulse to the puck-only system.',
    ],
    derivationSteps: [
      { label: 'Rigid wall bounce', equation: 'vₙ′ = −e uₙ,   vₜ′ = uₜ', note: 'Normal reversed & scaled; tangent preserved on smooth wall.' },
      { label: 'Compliant duration', equation: 'Δt = π √(m / k)', note: 'Half-period of undamped linear spring contact.' },
      { label: 'Peak force & compression', equation: 'F_peak = v √(mk),   δ_max = v √(m/k)', note: 'Only defined in finite-duration compliant contact.' },
    ],
    signConvention: 'Wall normal points outward from wall into the arena. Wall impulse on body equals −(impulse on wall/support).',
    constraintsNote: 'Pure rigid impact records modelledDuration = 0 and never fabricates a peak force.',
    defaultCamera: { centerX: 0.25, centerY: 0, scalePxPerM: 210 },
    defaultOverlays: { velocity: true, momentum: true, com: false, trails: true, normal: true, impulse: true, ghostContact: false, arithmeticMean: false },
    defaultGraphTab: 'force',
    presets: [
      { id: 'c7a', label: 'Challenge 7A (rigid oblique)', description: 'v=(−2,3), Jx=−1.2 N·s', build: buildRigidWallScene },
      { id: 'c7b', label: 'Challenge 7B (compliant k=1000)', description: 'Δt=0.09935 s, Fp=63.25 N', build: () => buildCompliantWallScene(1000, 0) },
      { id: 'damped', label: 'Damped spring wall (c=12)', description: 'Inelastic finite-duration', build: () => buildCompliantWallScene(1000, 12) },
    ],
    buildOpening: buildRigidWallScene,
  },
  {
    id: 'exp-08',
    number: '08',
    shortTitle: 'Multi-collisions',
    title: 'Unequal masses and sequences',
    subtitle: 'Explore collision order, extreme mass ratios and active many-body sandboxes.',
    syllabusTag: 'Enrichment / Modelling',
    modelLabel: 'Swept-broadphase CCD + contact-island fallback',
    viewMode: 'side',
    predictionQuestion: 'For an isolated head-on elastic collision with a stationary target, what mass ratio m_target / m_incident transfers 100% of incoming kinetic energy?',
    predictionOptions: ['0.1 (very light target)', '1.0 (equal masses)', '10 (heavy target)', '100 (massive wall)'],
    predictionAnswerIndex: 1,
    predictionExplanation: 'The transfer fraction 4r/(1+r)² achieves its unique maximum of 1.0 when r = m_target/m_incident = 1. Light targets gain high speed with less energy; heavy targets recoil the striker.',
    guidedChecklist: [
      'Run Three Equal Carts (8A) and verify final velocities 0, 0, +3 m/s across two separated events.',
      'Load Heavy Target (8B: 1 kg vs 5 kg) and verify −4, +2 m/s with transfer fraction 5/9.',
      'Load Simultaneous Touching Carts to inspect how the engine labels the contact-island solver.',
      'Launch the 30-body or 60-body sandbox to test broadphase CCD performance and conservation.',
    ],
    derivationSteps: [
      { label: 'Energy transfer fraction', equation: 'f = 4 m M / (m + M)² = 4r / (1 + r)²', note: 'Symmetric under r ↔ 1/r! Maximum f = 1 at r = 1.' },
      { label: 'Friction stopping distance', equation: 'd_stop = v₀² / (2 μ g)', note: 'Velocity clamps cleanly at zero (no reversal).' },
    ],
    signConvention: 'Simultaneous initial touching uses a deterministic PGS contact-island solver and is labelled distinctly from separated sequential hits.',
    constraintsNote: 'Supports 30-body active sandbox and 60-body stress scene with swept AABB broadphase.',
    defaultCamera: { centerX: 0, centerY: 0, scalePxPerM: 165 },
    defaultOverlays: { velocity: true, momentum: false, com: true, trails: true, normal: false, impulse: true, ghostContact: false, arithmeticMean: false },
    defaultGraphTab: 'sweep',
    presets: [
      { id: 'c8a', label: 'Three equal carts (8A)', description: '0, 0, +3 m/s in 2 events', build: buildThreeCartsSequence },
      { id: 'c8b', label: 'Heavy target 1 vs 5 kg (8B)', description: '−4, +2 m/s, f = 5/9', build: buildHeavyTargetSequence },
      { id: 'simul', label: 'Simultaneous touching', description: 'Contact-island solver demo', build: buildSimultaneousCluster },
      { id: 'ricochet', label: 'Ricochet chain (arena)', description: '4 pucks + 4 walls', build: buildRicochetChain },
      { id: 's30', label: '30-body active sandbox', description: 'Swept CCD benchmark', build: () => buildManyBodySandbox(30, 2026) },
      { id: 's60', label: '60-body stress scene', description: 'High-density stress test', build: () => buildManyBodySandbox(60, 2026) },
    ],
    buildOpening: buildThreeCartsSequence,
  },
  {
    id: 'exp-09',
    number: '09',
    shortTitle: 'COM & frames',
    title: 'Centre of mass and frames',
    subtitle: 'See the steady point inside the collision and step into a moving observer frame.',
    syllabusTag: 'JEE 2026 Core',
    modelLabel: 'Galilean transform overlay (lab engine invariant)',
    viewMode: 'side',
    predictionQuestion: 'In the opening elastic collision (2 kg @ +3 m/s, 1 kg @ 0 m/s), what is the total kinetic energy measured in the zero-momentum COM frame?',
    predictionOptions: ['0 J', '3 J', '6 J', '9 J (same as lab frame)'],
    predictionAnswerIndex: 1,
    predictionExplanation: 'V_cm = +2 m/s gives K_cm = ½(3)(2)² = 6 J. Lab K = 9 J splits into K_cm (6 J) + K_rel (3 J). In the COM frame total momentum is zero and outgoing speeds simply reverse.',
    guidedChecklist: [
      'Enable COM & Arithmetic Mean overlays to contrast mass-weighted R_cm with the unweighted midpoint.',
      'Switch Observer Frame to "Inertial COM Frame" and observe P_com = 0 throughout the collision.',
      'Compare Lab Frame (K = 9 J) vs COM Frame (K = 3 J); verify lost energy ΔK is identical in both frames when e = 0.5.',
    ],
    derivationSteps: [
      { label: 'Centre of mass', equation: 'R_cm = Σ mᵢrᵢ / M,   V_cm = Σ mᵢvᵢ / M', note: 'Undefined (null) for an empty scene.' },
      { label: 'Galilean boost', equation: 'v′ = v − V_frame,   r′ = r − V_frame (t − t₀)', note: 'Visual & readout transform; engine stays in lab coordinates.' },
      { label: 'König energy split', equation: 'K_lab = ½ M V_cm² + Σ ½ mᵢ |vᵢ − V_cm|²', note: 'K_cm is invariant for isolated systems; loss is frame-independent.' },
    ],
    signConvention: 'Constant-velocity observer frames are inertial. External walls freeze V_frame at t₀ so accelerating frames are never mislabelled inertial.',
    constraintsNote: 'Keep the physical engine in lab coordinates; observer transforms apply to visuals, readouts, and graphs.',
    defaultCamera: { centerX: 0.1, centerY: 0, scalePxPerM: 175 },
    defaultOverlays: { velocity: true, momentum: true, com: true, trails: true, normal: false, impulse: true, ghostContact: false, arithmeticMean: true },
    defaultGraphTab: 'com',
    presets: [
      { id: 'c9b', label: 'Challenge 9B (opening in COM)', description: 'Vcm=+2, Klab=9, Kcom=3', build: () => buildOpeningAirTrack(1, 2, 3, 1, 0) },
      { id: 'c9a', label: 'Challenge 9A (weighted COM)', description: '1 kg @ 0, 3 kg @ 4 → Rcm=3', build: () => finalize({
        id: 'exp-09a', title: 'Weighted COM (1 kg & 3 kg)', model: 'rigid-1d', gravity: 9.81, floorFrictionMu: 0,
        defaultRestitutionRule: 'min', pairRestitutionOverrides: {}, stickyMode: 'off', systemIncludesWalls: false, time: 0,
        bodies: [
          { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.2, position: { x: 0, y: 0 }, velocity: { x: 4, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
          { id: 'B', label: 'B', kind: 'cart', mass: 3, radius: 0.2, position: { x: 4, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
        ],
        walls: [], spring: null, cradle: null, recoil: null, compliantWall: null,
      }) },
      { id: 'lossy-frame', label: 'Inelastic frame check (e=0.5)', description: 'Same ΔK in all inertial frames', build: () => buildOpeningAirTrack(0.5, 2, 3, 1, 0) },
    ],
    buildOpening: () => buildOpeningAirTrack(1, 2, 3, 1, 0),
  },
];

export const INVESTIGATION_MAP: Record<string, InvestigationDef> = Object.fromEntries(
  INVESTIGATIONS.map((inv) => [inv.id, inv]),
);
