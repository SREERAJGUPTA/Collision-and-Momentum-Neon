import {
  Body,
  EnergyBaseline,
  ObserverFrame,
  PrePostSnapshot,
  SceneState,
  SystemMetrics,
  Vec2,
} from './types.ts';

/**
 * Compute core conserved quantities for a set of bodies in the given observer frame.
 * Always sums vector components BEFORE computing magnitudes.
 * Returns null COM position/velocity when the body set is empty (never zero).
 */
export function computeSystemMetrics(
  state: SceneState,
  bodyIds?: string[],
  frame?: ObserverFrame,
): SystemMetrics {
  const bodies = bodyIds
    ? state.bodies.filter((b) => bodyIds.includes(b.id))
    : state.bodies;

  const vFrameX = frame ? frame.velocity.x : 0;
  const vFrameY = frame ? frame.velocity.y : 0;
  const dtFrame = frame ? state.time - frame.t0 : 0;

  let M = 0;
  let Px = 0;
  let Py = 0;
  let K = 0;
  let sumMx = 0;
  let sumMy = 0;
  let sumX = 0;
  let sumY = 0;

  const perBody: SystemMetrics['perBody'] = {};

  for (const b of bodies) {
    const vx = b.velocity.x - vFrameX;
    const vy = b.velocity.y - vFrameY;
    const rx = b.position.x - vFrameX * dtFrame;
    const ry = b.position.y - vFrameY * dtFrame;
    const px = b.mass * vx;
    const py = b.mass * vy;
    const speedSq = vx * vx + vy * vy;
    const speed = Math.sqrt(speedSq);
    const kb = 0.5 * b.mass * speedSq;

    M += b.mass;
    Px += px;
    Py += py;
    K += kb;
    sumMx += b.mass * rx;
    sumMy += b.mass * ry;
    sumX += rx;
    sumY += ry;

    perBody[b.id] = {
      momentum: { x: px, y: vy === 0 && py === 0 ? 0 : py },
      kinetic: kb,
      speed,
      angleDeg: speed > 1e-12 ? (Math.atan2(vy, vx) * 180) / Math.PI : null,
    };
  }

  const comPosition: Vec2 | null = M > 0 ? { x: sumMx / M, y: sumMy / M } : null;
  const comVelocity: Vec2 | null = M > 0 ? { x: Px / M, y: Py / M } : null;
  const arithmeticMeanPosition: Vec2 | null =
    bodies.length > 0 ? { x: sumX / bodies.length, y: sumY / bodies.length } : null;

  let kineticCom = 0;
  let kineticRelative = 0;
  if (comVelocity && M > 0) {
    kineticCom = 0.5 * M * (comVelocity.x * comVelocity.x + comVelocity.y * comVelocity.y);
    for (const b of bodies) {
      const vx = b.velocity.x - vFrameX - comVelocity.x;
      const vy = b.velocity.y - vFrameY - comVelocity.y;
      kineticRelative += 0.5 * b.mass * (vx * vx + vy * vy);
    }
  }

  // Spring potential energy (isolated pair or attached spring)
  let springPotential = 0;
  if (state.spring && !state.spring.disengaged) {
    const a = state.bodies.find((b) => b.id === state.spring!.bodyAId);
    const b = state.bodies.find((b) => b.id === state.spring!.bodyBId);
    if (a && b) {
      const gap = Math.abs(b.position.x - a.position.x) - (a.radius + b.radius);
      const disp = state.spring.restLength - gap;
      if (state.spring.mode === 'release') {
        const comp = Math.max(0, disp);
        springPotential = 0.5 * state.spring.k * comp * comp;
      } else {
        springPotential = 0.5 * state.spring.k * disp * disp;
      }
    }
  }

  // Compliant wall contact potential energy
  let contactPotential = 0;
  if (state.model === 'compliant-wall' && state.compliantWall) {
    const cw = state.compliantWall;
    const b = state.bodies.find((body) => body.id === cw.bodyId);
    if (b) {
      const delta =
        cw.wallSide === 'right'
          ? Math.max(0, b.position.x + b.radius - cw.wallX)
          : Math.max(0, cw.wallX - (b.position.x - b.radius));
      contactPotential = 0.5 * cw.stiffnessK * delta * delta;
    }
  }

  // Cradle Hertzian contact potential (2/5)k*delta^(5/2) & small-angle gravity (1/2)*(mg/L)*x^2
  let gravityPotential = 0;
  if (state.model === 'cradle' && state.cradle) {
    const c = state.cradle;
    const sorted = [...state.bodies].sort((a, b) => a.position.x - b.position.x);
    for (let i = 0; i < sorted.length; i++) {
      const xEq = (i - (sorted.length - 1) / 2) * (2 * c.ballRadius);
      const u = sorted[i].position.x - xEq;
      gravityPotential += 0.5 * ((c.ballMass * c.gravity) / c.linkLength) * u * u;
    }
    for (let i = 0; i < sorted.length - 1; i++) {
      const overlap = 2 * c.ballRadius - (sorted[i + 1].position.x - sorted[i].position.x);
      if (overlap > 0) {
        contactPotential += 0.4 * c.stiffnessK * Math.pow(overlap, 2.5);
      }
    }
  }

  const reservoirRemaining = state.recoil
    ? Math.max(0, state.recoil.reservoirEnergy - state.recoil.energyUsed)
    : 0;

  // Frame-independent accounting uses lab-frame energies for baseline drift check
  const totalAccountedEnergy =
    K + springPotential + contactPotential + gravityPotential + state.dissipatedEnergy - state.externalWork;

  const isLab = !frame || (frame.velocity.x === 0 && frame.velocity.y === 0);
  const energyDrift =
    isLab && state.baseline
      ? totalAccountedEnergy - state.baseline.totalInitial
      : 0;

  return {
    bodyCount: bodies.length,
    totalMass: M,
    momentum: { x: Px, y: Py },
    momentumMagnitude: Math.hypot(Px, Py),
    kineticEnergy: K,
    springPotential,
    contactPotential,
    gravityPotential,
    reservoirRemaining,
    dissipatedEnergy: state.dissipatedEnergy,
    externalWork: state.externalWork,
    externalImpulse: { x: state.externalImpulse.x, y: state.externalImpulse.y },
    comPosition,
    comVelocity,
    arithmeticMeanPosition,
    kineticCom,
    kineticRelative,
    totalAccountedEnergy,
    energyDrift,
    perBody,
  };
}

/** Capture a compact immutable snapshot of pre- or post-impact velocities/momentum/energy */
export function takePrePostSnapshot(state: SceneState): PrePostSnapshot {
  const velocities: Record<string, Vec2> = {};
  const positions: Record<string, Vec2> = {};
  let M = 0;
  let Px = 0;
  let Py = 0;
  let K = 0;
  let sumMx = 0;
  let sumMy = 0;

  for (const b of state.bodies) {
    velocities[b.id] = { x: b.velocity.x, y: b.velocity.y };
    positions[b.id] = { x: b.position.x, y: b.position.y };
    M += b.mass;
    Px += b.mass * b.velocity.x;
    Py += b.mass * b.velocity.y;
    K += 0.5 * b.mass * (b.velocity.x * b.velocity.x + b.velocity.y * b.velocity.y);
    sumMx += b.mass * b.position.x;
    sumMy += b.mass * b.position.y;
  }

  return {
    velocities,
    positions,
    systemMomentum: { x: Px, y: Py },
    systemKinetic: K,
    comPosition: M > 0 ? { x: sumMx / M, y: sumMy / M } : null,
    comVelocity: M > 0 ? { x: Px / M, y: Py / M } : null,
  };
}

/** Establish a declared energy/momentum conservation baseline for the current scene */
export function createEnergyBaseline(state: SceneState, reason = 'Initial trial setup'): EnergyBaseline {
  const m = computeSystemMetrics({ ...state, baseline: undefined });
  return {
    kinetic: m.kineticEnergy,
    springPotential: m.springPotential,
    contactPotential: m.contactPotential,
    gravityPotential: m.gravityPotential,
    reservoir: m.reservoirRemaining,
    dissipated: state.dissipatedEnergy,
    externalWork: state.externalWork,
    totalInitial: m.totalAccountedEnergy,
    momentumInitial: { x: m.momentum.x, y: m.momentum.y },
    baselineTime: state.time,
    reason,
  };
}

/** Resolve pair restitution according to explicit override or default rule */
export function getPairRestitution(
  state: SceneState,
  bodyA: Body,
  bodyB: Body,
): number {
  const key = bodyA.id < bodyB.id ? `${bodyA.id}|${bodyB.id}` : `${bodyB.id}|${bodyA.id}`;
  if (key in state.pairRestitutionOverrides) {
    return state.pairRestitutionOverrides[key];
  }
  switch (state.defaultRestitutionRule) {
    case 'min':
      return Math.min(bodyA.restitution, bodyB.restitution);
    case 'max':
      return Math.max(bodyA.restitution, bodyB.restitution);
    case 'average':
      return 0.5 * (bodyA.restitution + bodyB.restitution);
  }
}

/** Apply a Galilean observer frame transform strictly for visual/graph readout (lab state untouched) */
export function transformPointToFrame(p: Vec2, time: number, frame: ObserverFrame): Vec2 {
  const dt = time - frame.t0;
  return {
    x: p.x - frame.velocity.x * dt,
    y: p.y - frame.velocity.y * dt,
  };
}

export function transformVelocityToFrame(v: Vec2, frame: ObserverFrame): Vec2 {
  return {
    x: v.x - frame.velocity.x,
    y: v.y - frame.velocity.y,
  };
}

/** Return effective observer frame vector for rendering and readouts */
export function resolveObserverFrame(
  state: SceneState,
  mode: ObserverFrame['mode'],
  customVelocity: Vec2,
  frozenComVelocity: Vec2 | null,
  t0: number,
): ObserverFrame {
  if (mode === 'lab') {
    return { mode: 'lab', velocity: { x: 0, y: 0 }, t0, label: 'Lab Frame', isInertial: true };
  }
  if (mode === 'custom') {
    return {
      mode: 'custom',
      velocity: { x: customVelocity.x, y: customVelocity.y },
      t0,
      label: `Boosted Frame (${customVelocity.x.toFixed(2)}, ${customVelocity.y.toFixed(2)}) m/s`,
      isInertial: true,
    };
  }
  // COM frame: use frozen V_cm when available so walls/external impulses never masquerade as inertial re-centering
  const m = computeSystemMetrics(state);
  const v = frozenComVelocity ?? m.comVelocity ?? { x: 0, y: 0 };
  const hasExternalWall = state.walls.length > 0 || state.model === 'compliant-wall' || state.floorFrictionMu > 0;
  return {
    mode: 'com',
    velocity: v,
    t0,
    label: hasExternalWall ? 'Frozen COM Frame (external forces active)' : 'Inertial COM Frame',
    isInertial: true,
  };
}
