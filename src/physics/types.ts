/**
 * Sakura Atelier — Collision & Momentum Studio
 * Core typed data contracts for the pure SI physics engine (m, s, kg, N, J).
 * Right-handed planar coordinate system: +x right, +y up.
 */

export const SCHEMA_VERSION = 1;

export type PhysicsModel =
  | 'rigid-1d'
  | 'rigid-2d'
  | 'sticky-1d'
  | 'cradle'
  | 'recoil'
  | 'spring'
  | 'compliant-wall';

export type BodyKind = 'cart' | 'puck' | 'clay' | 'cradle-ball';

export type BodyMaterial =
  | 'ivory-enamel'
  | 'satin-brass'
  | 'ceramic'
  | 'sakura-clay'
  | 'polished-steel'
  | 'teal-anodized';

export type OutlinePattern = 'solid' | 'dashed' | 'dotted' | 'double';

export type RestitutionRule = 'min' | 'max' | 'average';

export type StickyMode = 'off' | 'head-on' | 'guided-carriage';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Body {
  id: string;
  label: string;
  kind: BodyKind;
  mass: number;          // kg, > 0
  radius: number;        // m, radius for disks or half-length for 1D carts
  position: Vec2;        // m
  velocity: Vec2;        // m/s
  restitution: number;   // [0, 1]
  material: BodyMaterial;
  pattern: OutlinePattern;
  locked: boolean;
  /** Optional composite metadata retained after a sticky merge for replay */
  mergedFrom?: {
    id: string;
    label: string;
    mass: number;
    radius: number;
    offset: Vec2;
    material: BodyMaterial;
    pattern: OutlinePattern;
  }[];
  /** Optional current acceleration vector (m/s^2) for overlay display */
  acceleration?: Vec2;
  /** True once body has been stopped by floor friction or contact latch */
  atRest?: boolean;
}

export interface Wall {
  id: string;
  label: string;
  /** Start and end points of finite segment (m). If infinite is true, x1,y1 is anchor and (x2-x1,y2-y1) is tangent. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  infinite: boolean;
  restitution: number; // [0, 1]
  locked?: boolean;
}

export interface SpringElement {
  bodyAId: string;
  bodyBId: string;
  k: number;              // N/m
  restLength: number;     // m
  initialCompression: number; // m (>= 0)
  mode: 'release' | 'attached';
  disengaged: boolean;
  /** Exact disengagement time when in release mode */
  releaseTime?: number;
  /** Peak force experienced during expansion (N) */
  peakForce?: number;
  /** Reference initial relative displacement (m) for closed-form isolated integration */
  closedForm?: {
    active: boolean;
    t0: number;
    u0: number;      // initial compression x(0) > 0 or signed stretch
    vRel0: number;   // initial d(xB - xA)/dt
    rCm0: number;    // initial COM position of pair
    vCm0: number;    // initial COM velocity of pair
    mA: number;
    mB: number;
    rA: number;
    rB: number;
    omega: number;
    mu: number;
  };
}

export interface CradleConfig {
  ballCount: number;        // e.g. 5
  ballMass: number;         // kg (identical balls)
  ballRadius: number;       // m
  linkLength: number;       // m (small-angle suspension length L)
  gravity: number;          // m/s^2
  stiffnessK: number;       // N/m^(3/2) Hertzian contact stiffness
  dampingC: number;         // N s^(1)/m^(3/2) compression-only damping (>= 0)
  releaseAnglesDeg: number[]; // per-ball initial release angles (<= 10 deg)
  substepDt: number;        // s (fine integrator timestep)
  maxCompression: number;   // m (recorded during run)
  liftedCount?: number;
}

export interface RecoilConfig {
  leftBodyId: string;
  rightBodyId: string;
  impulseJ: number;         // N s (signed internal impulse magnitude along +x)
  reservoirEnergy: number;  // J (available stored energy)
  energyUsed: number;       // J
  externallyHeld: boolean;  // true if launcher exchanges impulse with fixed support
  fired: boolean;
  fireTime: number;         // s (when latch releases)
}

export interface CompliantWallConfig {
  bodyId: string;
  wallX: number;            // m (vertical wall face x coordinate, body approaches from left)
  wallSide: 'right' | 'left';
  stiffnessK: number;       // N/m
  dampingC: number;         // N s/m (>= 0)
  substepDt: number;        // s
  inContact: boolean;
  contactStartTime?: number;
  maxCompression: number;   // m
  peakForce: number;        // N
  integratedImpulse: number;// N s (trapezoid integral of F(t) dt)
  completedDuration?: number; // s
}

export interface PrePostSnapshot {
  velocities: Record<string, Vec2>;
  positions: Record<string, Vec2>;
  systemMomentum: Vec2;
  systemKinetic: number;
  comPosition: Vec2 | null;
  comVelocity: Vec2 | null;
}

export interface CollisionEvent {
  id: string;
  time: number;             // s (exact event time for rigid, end time for compliant summary)
  kind: 'body-body' | 'body-wall' | 'sticky-merge' | 'recoil-release' | 'spring-release' | 'compliant-wall' | 'cradle-contact';
  participants: string[];   // body/wall IDs
  participantLabels: string[];
  contactPoint: Vec2;       // m
  normal: Vec2;             // unit normal pointing from A to B (or wall outward toward body)
  restitution: number;
  /** Scalar normal impulse magnitude j applied (-j*n on A, +j*n on B) */
  impulseMagnitude: number;
  impulseVectorA: Vec2;     // N s on first participant
  impulseVectorB: Vec2;     // N s on second participant (equal & opposite)
  relativeNormalSpeedIn: number;  // m/s
  relativeNormalSpeedOut: number; // m/s
  kineticChange: number;    // J (negative for lossy, positive for recoil)
  dissipatedEnergy: number; // J (>= 0)
  externalImpulse: Vec2;    // N s added to bodies-only system
  /** Pure rigid impact has modelledDuration = 0 and peakForce = null (never invented!) */
  modelledDuration: number; // s
  peakForce: number | null; // N (ONLY populated for compliant/spring models)
  maxCompression: number | null; // m (ONLY populated for compliant models)
  solverMode: 'analytic-pair' | 'contact-island' | 'sticky-merge' | 'internal-impulse' | 'spring-release' | 'compliant-verlet';
  islandSize?: number;
  islandIterations?: number;
  islandResidual?: number;
  note?: string;
  pre: PrePostSnapshot;
  post: PrePostSnapshot;
  /** For sticky merges, track original bodies so replay can show before-merge state */
  mergedBodyId?: string;
  preMergeBodies?: Body[];
  postMergeBody?: Body;
}

export interface ForceSample {
  time: number;             // s
  forces: Record<string, number>; // e.g. 'wall': 63.25 or '0-1': 3.1623
  compressions?: Record<string, number>; // m
  kineticEnergy: number;    // J
  potentialEnergy: number;  // J (spring / Hertz contact / cradle gravity)
  dissipatedEnergy: number; // J
  totalMechanical: number;  // J
}

export interface EnergyBaseline {
  kinetic: number;
  springPotential: number;
  contactPotential: number;
  gravityPotential: number;
  reservoir: number;
  dissipated: number;
  externalWork: number;
  totalInitial: number;
  momentumInitial: Vec2;
  baselineTime: number;
  reason: string;
}

export interface SceneState {
  schemaVersion: number;
  id: string;
  title: string;
  model: PhysicsModel;
  gravity: number;                // m/s^2
  floorFrictionMu: number;        // dimensionless >= 0
  defaultRestitutionRule: RestitutionRule;
  pairRestitutionOverrides: Record<string, number>; // key: sorted "idA|idB"
  stickyMode: StickyMode;
  systemIncludesWalls: boolean;
  time: number;                   // s
  bodies: Body[];
  walls: Wall[];
  spring: SpringElement | null;
  cradle: CradleConfig | null;
  recoil: RecoilConfig | null;
  compliantWall: CompliantWallConfig | null;
  /** Accumulated ledgers */
  dissipatedEnergy: number;       // J (>= 0)
  externalWork: number;           // J (e.g. recoil internal reservoir supply or work against friction/walls)
  externalImpulse: Vec2;          // N s accumulated on bodies-only system
  /** Diagnostic flags */
  pausedDiagnostic?: string | null;
  lastSolverMode?: 'analytic-pair' | 'contact-island' | 'compliant-verlet' | 'spring-analytic' | 'spring-verlet' | null;
  peakCollisionsInStep?: number;
  /** Optional baseline for conservation checks; reset on declared manual edits */
  baseline?: EnergyBaseline;
  /** Optional QA extended-range mode (allows ±100 m/s, 1e-4..1e6 kg) */
  qaExtendedMode?: boolean;
  /** True when friction is active so UI discloses approximate subdivided impact timing */
  frictionTimingDisclosed?: boolean;
  /** Optional deterministic seed for reproducible scenario variants */
  seed?: number;
  /** Optional edit marker note */
  editNote?: string;
}

export interface SystemMetrics {
  bodyCount: number;
  totalMass: number;
  momentum: Vec2;           // kg m/s
  momentumMagnitude: number;// kg m/s
  kineticEnergy: number;    // J
  springPotential: number;  // J
  contactPotential: number; // J
  gravityPotential: number; // J
  reservoirRemaining: number; // J
  dissipatedEnergy: number; // J
  externalWork: number;     // J
  externalImpulse: Vec2;    // N s
  /** null when system is empty (never zero!) */
  comPosition: Vec2 | null;
  /** null when system is empty (never zero!) */
  comVelocity: Vec2 | null;
  /** Unweighted arithmetic mean position for contrast in Exp 09 */
  arithmeticMeanPosition: Vec2 | null;
  /** Decomposition K = K_cm + K_rel */
  kineticCom: number;
  kineticRelative: number;
  /** Total accounted energy: K + U + E_diss - W_ext */
  totalAccountedEnergy: number;
  energyDrift: number;
  perBody: Record<string, {
    momentum: Vec2;
    kinetic: number;
    speed: number;
    angleDeg: number | null; // null when speed == 0 (never invent an angle for zero vector!)
  }>;
}

export interface ObserverFrame {
  mode: 'lab' | 'com' | 'custom';
  velocity: Vec2;   // m/s (constant observer velocity for Galilean transform)
  t0: number;       // s (reference origin time)
  /** Fixed V_com frozen at t0 when mode === 'com' and system is non-isolated */
  label: string;
  isInertial: boolean;
}

export interface ValidationIssue {
  code: string;
  field: string;
  message: string;
  suggestion: string;
  severity: 'error' | 'warning';
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export interface StepResult {
  state: SceneState;
  events: CollisionEvent[];
  forceSamples: ForceSample[];
  pausedReason?: string;
}

export function pairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;
}

export function cloneBody(b: Body): Body {
  return {
    ...b,
    position: { x: b.position.x, y: b.position.y },
    velocity: { x: b.velocity.x, y: b.velocity.y },
    acceleration: b.acceleration ? { x: b.acceleration.x, y: b.acceleration.y } : undefined,
    mergedFrom: b.mergedFrom
      ? b.mergedFrom.map((m) => ({
          ...m,
          offset: { x: m.offset.x, y: m.offset.y },
        }))
      : undefined,
  };
}

export function cloneSceneState(s: SceneState): SceneState {
  return {
    ...s,
    bodies: s.bodies.map(cloneBody),
    walls: s.walls.map((w) => ({ ...w })),
    pairRestitutionOverrides: { ...s.pairRestitutionOverrides },
    spring: s.spring
      ? {
          ...s.spring,
          closedForm: s.spring.closedForm ? { ...s.spring.closedForm } : undefined,
        }
      : null,
    cradle: s.cradle
      ? {
          ...s.cradle,
          releaseAnglesDeg: [...s.cradle.releaseAnglesDeg],
        }
      : null,
    recoil: s.recoil ? { ...s.recoil } : null,
    compliantWall: s.compliantWall ? { ...s.compliantWall } : null,
    externalImpulse: { x: s.externalImpulse.x, y: s.externalImpulse.y },
    baseline: s.baseline
      ? {
          ...s.baseline,
          momentumInitial: { x: s.baseline.momentumInitial.x, y: s.baseline.momentumInitial.y },
        }
      : undefined,
  };
}
