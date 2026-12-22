import { findCandidateBodyPairs } from './broadphase.ts';
import { getPairRestitution, takePrePostSnapshot } from './metrics.ts';
import { toiCartCart, toiDiskDisk, toiDiskWall, TOIResult } from './toi.ts';
import {
  Body,
  CollisionEvent,
  SceneState,
  StepResult,
  Vec2,
  Wall,
  cloneBody,
  cloneSceneState,
} from './types.ts';
import { checkStickyMergeAllowed } from './validation.ts';

const T_SIMUL = 1e-9; // Simultaneous event clustering tolerance (s)
const MAX_EVENTS_PER_STEP = 256;
const PGS_MAX_ITERS = 200;
const PGS_TOL = 1e-12;

interface CandidateContact {
  t: number;
  kind: 'body-body' | 'body-wall';
  idxA: number;
  idxB: number; // body index for body-body, wall index for body-wall
  toi: TOIResult;
}

let eventCounter = 0;
export function resetEventCounter(): void {
  eventCounter = 0;
}

function nextEventId(time: number): string {
  eventCounter += 1;
  return `evt-${eventCounter}-${time.toFixed(6)}`;
}

/** Advance all non-friction bodies by pure constant velocity */
function advanceBodiesFree(bodies: Body[], dt: number, is1D: boolean): void {
  for (const b of bodies) {
    b.position.x += b.velocity.x * dt;
    if (!is1D) {
      b.position.y += b.velocity.y * dt;
    } else {
      b.velocity.y = 0;
    }
    b.acceleration = undefined;
  }
}

/**
 * Advance bodies under optional bounded floor friction: a = -mu*g * v/|v|.
 * Clamps cleanly to exact zero velocity at stopping time (never reverses direction).
 */
function advanceBodiesWithFriction(
  state: SceneState,
  dt: number,
  is1D: boolean,
): void {
  const mu = state.floorFrictionMu;
  const g = state.gravity;
  const decel = mu * g;

  for (const b of state.bodies) {
    const speed = is1D ? Math.abs(b.velocity.x) : Math.hypot(b.velocity.x, b.velocity.y);
    if (speed <= 1e-14 || decel <= 0) {
      b.velocity.x = 0;
      b.velocity.y = 0;
      b.acceleration = { x: 0, y: 0 };
      b.atRest = true;
      continue;
    }

    const ux = b.velocity.x / speed;
    const uy = is1D ? 0 : b.velocity.y / speed;
    const tStop = speed / decel;
    const kBefore = 0.5 * b.mass * speed * speed;

    if (dt >= tStop) {
      // Exact stopping distance v^2 / (2 * mu * g)
      const dist = 0.5 * speed * tStop;
      b.position.x += ux * dist;
      if (!is1D) b.position.y += uy * dist;
      b.velocity.x = 0;
      b.velocity.y = 0;
      b.acceleration = { x: 0, y: 0 };
      b.atRest = true;
      state.dissipatedEnergy += kBefore;
      state.externalImpulse.x += -b.mass * speed * ux;
      state.externalImpulse.y += -b.mass * speed * uy;
    } else {
      const dist = speed * dt - 0.5 * decel * dt * dt;
      const newSpeed = speed - decel * dt;
      b.position.x += ux * dist;
      if (!is1D) b.position.y += uy * dist;
      b.velocity.x = ux * newSpeed;
      b.velocity.y = is1D ? 0 : uy * newSpeed;
      b.acceleration = { x: -decel * ux, y: is1D ? 0 : -decel * uy };
      b.atRest = false;
      const kAfter = 0.5 * b.mass * newSpeed * newSpeed;
      state.dissipatedEnergy += Math.max(0, kBefore - kAfter);
      state.externalImpulse.x += b.mass * (b.velocity.x - ux * speed);
      state.externalImpulse.y += b.mass * (b.velocity.y - uy * speed);
    }
  }
}

/** Find earliest collision candidate(s) within remaining dt */
function findNextContacts(state: SceneState, dt: number): CandidateContact[] {
  const is1D = state.model === 'rigid-1d' || state.model === 'sticky-1d' || state.model === 'recoil';
  const bodies = state.bodies;
  const walls = state.walls;
  let minT = Infinity;
  const candidates: CandidateContact[] = [];

  const bodyPairs = findCandidateBodyPairs(bodies, dt);
  for (let p = 0; p < bodyPairs.length; p++) {
    const [i, j] = bodyPairs[p];
    const a = bodies[i];
    const b = bodies[j];
    const toi = is1D ? toiCartCart(a, b, dt) : toiDiskDisk(a, b, dt);
    if (!toi || toi.grazing) continue;
    if (toi.t < minT - T_SIMUL) {
      minT = toi.t;
      candidates.length = 0;
      candidates.push({ t: toi.t, kind: 'body-body', idxA: i, idxB: j, toi });
    } else if (toi.t <= minT + T_SIMUL) {
      candidates.push({ t: toi.t, kind: 'body-body', idxA: i, idxB: j, toi });
    }
  }

  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    for (let wIdx = 0; wIdx < walls.length; wIdx++) {
      const w = walls[wIdx];
      const toi = toiDiskWall(b, w, dt);
      if (!toi || toi.grazing) continue;
      if (toi.t < minT - T_SIMUL) {
        minT = toi.t;
        candidates.length = 0;
        candidates.push({ t: toi.t, kind: 'body-wall', idxA: i, idxB: wIdx, toi });
      } else if (toi.t <= minT + T_SIMUL) {
        candidates.push({ t: toi.t, kind: 'body-wall', idxA: i, idxB: wIdx, toi });
      }
    }
  }

  if (candidates.length === 0) return [];
  // Sort deterministically by body IDs (independent of draw order)
  candidates.sort((c1, c2) => {
    const key1 = `${bodies[c1.idxA].id}|${c1.kind === 'body-body' ? bodies[c1.idxB].id : `w:${walls[c1.idxB].id}`}`;
    const key2 = `${bodies[c2.idxA].id}|${c2.kind === 'body-body' ? bodies[c2.idxB].id : `w:${walls[c2.idxB].id}`}`;
    return key1.localeCompare(key2);
  });
  return candidates;
}

/** Resolve an isolated single body-body pair with exact analytic impulse formula */
function resolveSingleBodyPair(
  state: SceneState,
  c: CandidateContact,
): CollisionEvent | null {
  const a = state.bodies[c.idxA];
  const b = state.bodies[c.idxB];
  const nx = c.toi.normal.x;
  const ny = c.toi.normal.y;
  const gIn = (b.velocity.x - a.velocity.x) * nx + (b.velocity.y - a.velocity.y) * ny;
  if (gIn >= 0) return null; // separating: zero impulse

  // Sticky merge mode?
  if (state.stickyMode !== 'off') {
    const check = checkStickyMergeAllowed(a, b, state.stickyMode, state.model);
    if (!check.allowed) {
      state.pausedDiagnostic = check.reason || 'Off-axis sticky merge rejected.';
      return null;
    }
    return resolveStickyMerge(state, a, b, c.toi, gIn);
  }

  const pre = takePrePostSnapshot(state);
  const e = getPairRestitution(state, a, b);
  const invMA = 1 / a.mass;
  const invMB = 1 / b.mass;
  const mu = (a.mass * b.mass) / (a.mass + b.mass);

  // j = -(1 + e) * g / (1/mA + 1/mB) > 0 since g < 0
  const j = (-(1 + e) * gIn) / (invMA + invMB);
  const jAx = -j * nx;
  const jAy = -j * ny;
  const jBx = j * nx;
  const jBy = j * ny;

  a.velocity.x += jAx * invMA;
  a.velocity.y += jAy * invMA;
  b.velocity.x += jBx * invMB;
  b.velocity.y += jBy * invMB;
  if (state.model === 'rigid-1d') {
    a.velocity.y = 0;
    b.velocity.y = 0;
  }

  const gOut = (b.velocity.x - a.velocity.x) * nx + (b.velocity.y - a.velocity.y) * ny;
  // Analytic isolated kinetic-energy loss: (1 - e^2) * mu * g^2 / 2
  const kLoss = 0.5 * (1 - e * e) * mu * gIn * gIn;
  state.dissipatedEnergy += Math.max(0, kLoss);
  state.lastSolverMode = 'analytic-pair';

  const post = takePrePostSnapshot(state);
  return {
    id: nextEventId(state.time),
    time: state.time,
    kind: 'body-body',
    participants: [a.id, b.id],
    participantLabels: [a.label, b.label],
    contactPoint: { x: c.toi.contactPoint.x, y: c.toi.contactPoint.y },
    normal: { x: nx, y: ny },
    restitution: e,
    impulseMagnitude: j,
    impulseVectorA: { x: jAx, y: jAy },
    impulseVectorB: { x: jBx, y: jBy },
    relativeNormalSpeedIn: gIn,
    relativeNormalSpeedOut: gOut,
    kineticChange: post.systemKinetic - pre.systemKinetic,
    dissipatedEnergy: Math.max(0, kLoss),
    externalImpulse: { x: 0, y: 0 },
    modelledDuration: 0, // Pure rigid impact has ZERO modelled duration
    peakForce: null,     // NEVER invent a peak force for rigid impact
    maxCompression: null,
    solverMode: 'analytic-pair',
    pre,
    post,
  };
}

/** Explicitly merge two bodies into a single composite body (Exp 03 Sticky Clay) */
function resolveStickyMerge(
  state: SceneState,
  a: Body,
  b: Body,
  toi: TOIResult,
  gIn: number,
): CollisionEvent {
  const pre = takePrePostSnapshot(state);
  const preA = cloneBody(a);
  const preB = cloneBody(b);

  const M = a.mass + b.mass;
  const px = a.mass * a.velocity.x + b.mass * b.velocity.x;
  const py = a.mass * a.velocity.y + b.mass * b.velocity.y;
  const comX = (a.mass * a.position.x + b.mass * b.position.x) / M;
  const comY = (a.mass * a.position.y + b.mass * b.position.y) / M;
  const mu = (a.mass * b.mass) / M;

  const is1D = state.model === 'rigid-1d' || state.model === 'sticky-1d';
  const combinedRadius = is1D
    ? a.radius + b.radius
    : Math.max(a.radius, b.radius, Math.hypot(a.position.x - comX, a.position.y - comY) + a.radius * 0.5);

  const mergedId = `${a.id}+${b.id}`;
  const mergedLabel = `${a.label}${b.label}`;
  const j = -mu * gIn; // scalar impulse magnitude bringing normal relative speed to zero
  const nx = toi.normal.x;
  const ny = toi.normal.y;

  const kLoss = is1D
    ? 0.5 * mu * (a.velocity.x - b.velocity.x) ** 2
    : 0.5 * mu * ((a.velocity.x - b.velocity.x) ** 2 + (a.velocity.y - b.velocity.y) ** 2);

  const children = [
    ...(a.mergedFrom ?? [
      {
        id: a.id,
        label: a.label,
        mass: a.mass,
        radius: a.radius,
        offset: { x: a.position.x - comX, y: a.position.y - comY },
        material: a.material,
        pattern: a.pattern,
      },
    ]),
    ...(b.mergedFrom ?? [
      {
        id: b.id,
        label: b.label,
        mass: b.mass,
        radius: b.radius,
        offset: { x: b.position.x - comX, y: b.position.y - comY },
        material: b.material,
        pattern: b.pattern,
      },
    ]),
  ];

  // Re-anchor offsets relative to new COM
  const merged: Body = {
    id: mergedId,
    label: mergedLabel,
    kind: a.kind === 'clay' || b.kind === 'clay' ? 'clay' : a.kind,
    mass: M,
    radius: combinedRadius,
    position: { x: comX, y: is1D ? a.position.y : comY },
    velocity: { x: px / M, y: is1D ? 0 : py / M },
    restitution: 0,
    material: 'sakura-clay',
    pattern: 'double',
    locked: a.locked || b.locked,
    mergedFrom: children,
  };

  state.bodies = state.bodies.filter((body) => body.id !== a.id && body.id !== b.id);
  state.bodies.push(merged);
  state.dissipatedEnergy += Math.max(0, kLoss);
  state.lastSolverMode = 'analytic-pair';

  const post = takePrePostSnapshot(state);
  return {
    id: nextEventId(state.time),
    time: state.time,
    kind: 'sticky-merge',
    participants: [a.id, b.id],
    participantLabels: [a.label, b.label],
    contactPoint: { x: toi.contactPoint.x, y: toi.contactPoint.y },
    normal: { x: nx, y: ny },
    restitution: 0,
    impulseMagnitude: j,
    impulseVectorA: { x: -j * nx, y: -j * ny },
    impulseVectorB: { x: j * nx, y: j * ny },
    relativeNormalSpeedIn: gIn,
    relativeNormalSpeedOut: 0,
    kineticChange: post.systemKinetic - pre.systemKinetic,
    dissipatedEnergy: Math.max(0, kLoss),
    externalImpulse: { x: 0, y: 0 },
    modelledDuration: 0,
    peakForce: null,
    maxCompression: null,
    solverMode: 'sticky-merge',
    note: state.stickyMode === 'guided-carriage'
      ? 'Composite constrained to non-rotating guided carriage.'
      : 'Head-on perfectly inelastic merge into one composite body.',
    pre,
    post,
    mergedBodyId: mergedId,
    preMergeBodies: [preA, preB],
    postMergeBody: cloneBody(merged),
  };
}

/** Resolve an isolated body-wall impact with exact analytic formula */
function resolveSingleBodyWall(
  state: SceneState,
  c: CandidateContact,
): CollisionEvent | null {
  const b = state.bodies[c.idxA];
  const w: Wall = state.walls[c.idxB];
  const nx = c.toi.normal.x; // outward from wall toward body
  const ny = c.toi.normal.y;
  const gIn = b.velocity.x * nx + b.velocity.y * ny;
  if (gIn >= 0) return null; // separating

  const pre = takePrePostSnapshot(state);
  const e = w.restitution;
  // Stationary wall has zero inverse mass: j = -(1 + e) * m * gIn > 0
  const j = -(1 + e) * b.mass * gIn;
  const jBx = j * nx;
  const jBy = j * ny;

  b.velocity.x += jBx / b.mass;
  b.velocity.y += jBy / b.mass;
  if (state.model === 'rigid-1d') {
    b.velocity.y = 0;
  }

  const gOut = b.velocity.x * nx + b.velocity.y * ny;
  const kLoss = 0.5 * (1 - e * e) * b.mass * gIn * gIn;
  state.dissipatedEnergy += Math.max(0, kLoss);
  state.externalImpulse.x += jBx;
  state.externalImpulse.y += jBy;
  state.lastSolverMode = 'analytic-pair';

  const post = takePrePostSnapshot(state);
  return {
    id: nextEventId(state.time),
    time: state.time,
    kind: 'body-wall',
    participants: [b.id, w.id],
    participantLabels: [b.label, w.label],
    contactPoint: { x: c.toi.contactPoint.x, y: c.toi.contactPoint.y },
    normal: { x: nx, y: ny },
    restitution: e,
    impulseMagnitude: j,
    impulseVectorA: { x: jBx, y: jBy },     // impulse ON body
    impulseVectorB: { x: -jBx, y: -jBy },   // equal & opposite impulse ON wall/support
    relativeNormalSpeedIn: gIn,
    relativeNormalSpeedOut: gOut,
    kineticChange: post.systemKinetic - pre.systemKinetic,
    dissipatedEnergy: Math.max(0, kLoss),
    externalImpulse: { x: jBx, y: jBy },
    modelledDuration: 0,
    peakForce: null,
    maxCompression: null,
    solverMode: 'analytic-pair',
    pre,
    post,
  };
}

/**
 * Deterministic contact-island constraint solver (Projected Gauss-Seidel).
 * Computes pre-impact restitution targets once so restitution is never applied twice.
 */
function resolveContactIsland(
  state: SceneState,
  contacts: CandidateContact[],
): CollisionEvent[] {
  const pre = takePrePostSnapshot(state);
  const kBefore = pre.systemKinetic;
  const m = contacts.length;

  const invM = state.bodies.map((b) => 1 / b.mass);
  const jAccum = new Float64Array(m);
  const targetVn = new Float64Array(m);
  const gInArr = new Float64Array(m);
  const eArr = new Float64Array(m);
  const effMass = new Float64Array(m);

  for (let cIdx = 0; cIdx < m; cIdx++) {
    const c = contacts[cIdx];
    const nx = c.toi.normal.x;
    const ny = c.toi.normal.y;
    const a = state.bodies[c.idxA];
    if (c.kind === 'body-body') {
      const b = state.bodies[c.idxB];
      const e = getPairRestitution(state, a, b);
      const gIn = (b.velocity.x - a.velocity.x) * nx + (b.velocity.y - a.velocity.y) * ny;
      gInArr[cIdx] = gIn;
      eArr[cIdx] = e;
      targetVn[cIdx] = gIn < 0 ? -e * gIn : 0;
      effMass[cIdx] = 1 / (invM[c.idxA] + invM[c.idxB]);
    } else {
      const w = state.walls[c.idxB];
      const e = w.restitution;
      const gIn = a.velocity.x * nx + a.velocity.y * ny;
      gInArr[cIdx] = gIn;
      eArr[cIdx] = e;
      targetVn[cIdx] = gIn < 0 ? -e * gIn : 0;
      effMass[cIdx] = 1 / invM[c.idxA];
    }
  }

  let iter = 0;
  let maxResidual = 0;
  for (; iter < PGS_MAX_ITERS; iter++) {
    maxResidual = 0;
    for (let cIdx = 0; cIdx < m; cIdx++) {
      const c = contacts[cIdx];
      const nx = c.toi.normal.x;
      const ny = c.toi.normal.y;
      const a = state.bodies[c.idxA];
      let vn: number;
      if (c.kind === 'body-body') {
        const b = state.bodies[c.idxB];
        vn = (b.velocity.x - a.velocity.x) * nx + (b.velocity.y - a.velocity.y) * ny;
      } else {
        vn = a.velocity.x * nx + a.velocity.y * ny;
      }
      const deltaJ = effMass[cIdx] * (targetVn[cIdx] - vn);
      const oldJ = jAccum[cIdx];
      const newJ = Math.max(0, oldJ + deltaJ);
      const applied = newJ - oldJ;
      jAccum[cIdx] = newJ;

      if (Math.abs(applied) > 0) {
        if (c.kind === 'body-body') {
          const b = state.bodies[c.idxB];
          a.velocity.x -= applied * nx * invM[c.idxA];
          a.velocity.y -= applied * ny * invM[c.idxA];
          b.velocity.x += applied * nx * invM[c.idxB];
          b.velocity.y += applied * ny * invM[c.idxB];
        } else {
          a.velocity.x += applied * nx * invM[c.idxA];
          a.velocity.y += applied * ny * invM[c.idxA];
        }
        const err = Math.abs(targetVn[cIdx] - vn);
        if (err > maxResidual) maxResidual = err;
      }
    }
    if (maxResidual < PGS_TOL) break;
  }

  if (state.model === 'rigid-1d') {
    for (const b of state.bodies) b.velocity.y = 0;
  }

  const post = takePrePostSnapshot(state);
  const netDissipated = Math.max(0, kBefore - post.systemKinetic);
  state.dissipatedEnergy += netDissipated;
  state.lastSolverMode = 'contact-island';

  const events: CollisionEvent[] = [];
  for (let cIdx = 0; cIdx < m; cIdx++) {
    const c = contacts[cIdx];
    const j = jAccum[cIdx];
    if (j <= 1e-15) continue;
    const nx = c.toi.normal.x;
    const ny = c.toi.normal.y;
    const a = state.bodies[c.idxA];

    if (c.kind === 'body-body') {
      const b = state.bodies[c.idxB];
      const gOut = (b.velocity.x - a.velocity.x) * nx + (b.velocity.y - a.velocity.y) * ny;
      events.push({
        id: nextEventId(state.time),
        time: state.time,
        kind: 'body-body',
        participants: [a.id, b.id],
        participantLabels: [a.label, b.label],
        contactPoint: { x: c.toi.contactPoint.x, y: c.toi.contactPoint.y },
        normal: { x: nx, y: ny },
        restitution: eArr[cIdx],
        impulseMagnitude: j,
        impulseVectorA: { x: -j * nx, y: -j * ny },
        impulseVectorB: { x: j * nx, y: j * ny },
        relativeNormalSpeedIn: gInArr[cIdx],
        relativeNormalSpeedOut: gOut,
        kineticChange: post.systemKinetic - kBefore,
        dissipatedEnergy: cIdx === 0 ? netDissipated : 0,
        externalImpulse: { x: 0, y: 0 },
        modelledDuration: 0,
        peakForce: null,
        maxCompression: null,
        solverMode: 'contact-island',
        islandSize: m,
        islandIterations: iter + 1,
        islandResidual: maxResidual,
        note: `Simultaneous contact island (${m} contacts, ${iter + 1} PGS iters, residual ${maxResidual.toExponential(2)} m/s). Simultaneous rigid impacts are model-dependent; use Newton's Cradle for wave propagation.`,
        pre,
        post,
      });
    } else {
      const w = state.walls[c.idxB];
      const gOut = a.velocity.x * nx + a.velocity.y * ny;
      const extJ: Vec2 = { x: j * nx, y: j * ny };
      state.externalImpulse.x += extJ.x;
      state.externalImpulse.y += extJ.y;
      events.push({
        id: nextEventId(state.time),
        time: state.time,
        kind: 'body-wall',
        participants: [a.id, w.id],
        participantLabels: [a.label, w.label],
        contactPoint: { x: c.toi.contactPoint.x, y: c.toi.contactPoint.y },
        normal: { x: nx, y: ny },
        restitution: eArr[cIdx],
        impulseMagnitude: j,
        impulseVectorA: extJ,
        impulseVectorB: { x: -extJ.x, y: -extJ.y },
        relativeNormalSpeedIn: gInArr[cIdx],
        relativeNormalSpeedOut: gOut,
        kineticChange: post.systemKinetic - kBefore,
        dissipatedEnergy: cIdx === 0 ? netDissipated : 0,
        externalImpulse: extJ,
        modelledDuration: 0,
        peakForce: null,
        maxCompression: null,
        solverMode: 'contact-island',
        islandSize: m,
        islandIterations: iter + 1,
        islandResidual: maxResidual,
        note: `Simultaneous contact island (${m} contacts, ${iter + 1} PGS iters, residual ${maxResidual.toExponential(2)} m/s).`,
        pre,
        post,
      });
    }
  }
  return events;
}

/**
 * Step a rigid hard-contact scene forward by `dt` seconds using analytic CCD / TOI.
 * Subdivides accelerated trajectories when floor friction is active.
 */
export function stepRigidScene(input: SceneState, dt: number): StepResult {
  const state = cloneSceneState(input);
  const events: CollisionEvent[] = [];
  const is1D = state.model === 'rigid-1d' || state.model === 'sticky-1d' || state.model === 'recoil';
  const hasFriction = state.floorFrictionMu > 0;
  state.frictionTimingDisclosed = hasFriction;

  if (dt <= 0) return { state, events, forceSamples: [] };

  let remaining = dt;
  let eventCount = 0;

  while (remaining > 1e-13) {
    if (eventCount >= MAX_EVENTS_PER_STEP) {
      state.pausedDiagnostic = `Simulation paused: exceeded ${MAX_EVENTS_PER_STEP} collision events in a single step (dense cluster / Zeno bounce guard).`;
      return { state, events, forceSamples: [], pausedReason: state.pausedDiagnostic };
    }

    // With floor friction, subdivide step into small segments for accurate TOI under deceleration
    const subDt = hasFriction ? Math.min(remaining, 1 / 2400) : remaining;
    const contacts = findNextContacts(state, subDt);

    if (contacts.length === 0) {
      if (hasFriction) {
        advanceBodiesWithFriction(state, subDt, is1D);
      } else {
        advanceBodiesFree(state.bodies, subDt, is1D);
      }
      state.time += subDt;
      remaining -= subDt;
      continue;
    }

    const toiTime = Math.max(0, Math.min(contacts[0].t, subDt));
    if (toiTime > 0) {
      if (hasFriction) {
        advanceBodiesWithFriction(state, toiTime, is1D);
      } else {
        advanceBodiesFree(state.bodies, toiTime, is1D);
      }
      state.time += toiTime;
      remaining -= toiTime;
    }

    if (contacts.length === 1) {
      const c = contacts[0];
      const evt = c.kind === 'body-body'
        ? resolveSingleBodyPair(state, c)
        : resolveSingleBodyWall(state, c);
      if (state.pausedDiagnostic) {
        return { state, events, forceSamples: [], pausedReason: state.pausedDiagnostic };
      }
      if (evt) {
        events.push(evt);
        eventCount += 1;
      } else if (toiTime === 0) {
        // Guard against zero-progress loop on a separating contact
        const tiny = Math.min(remaining, 1e-9);
        if (hasFriction) advanceBodiesWithFriction(state, tiny, is1D);
        else advanceBodiesFree(state.bodies, tiny, is1D);
        state.time += tiny;
        remaining -= tiny;
      }
    } else {
      const islandEvts = resolveContactIsland(state, contacts);
      events.push(...islandEvts);
      eventCount += Math.max(1, islandEvts.length);
      if (toiTime === 0 && islandEvts.length === 0) {
        const tiny = Math.min(remaining, 1e-9);
        if (hasFriction) advanceBodiesWithFriction(state, tiny, is1D);
        else advanceBodiesFree(state.bodies, tiny, is1D);
        state.time += tiny;
        remaining -= tiny;
      }
    }
  }

  state.peakCollisionsInStep = Math.max(state.peakCollisionsInStep ?? 0, events.length);
  return { state, events, forceSamples: [] };
}
