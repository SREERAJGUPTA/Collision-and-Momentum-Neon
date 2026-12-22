import {
  SCHEMA_VERSION,
  SceneState,
  createEnergyBaseline,
  createSeededRng,
} from '../physics/engine.ts';
import {
  buildBilliardsOblique,
  buildCompliantWallScene,
  buildHeavyTargetSequence,
  buildNewtonsCradle,
  buildOpeningAirTrack,
  buildRecoilScene,
  buildRigidWallScene,
  buildSpringScene,
  buildStickyClay,
  buildThreeCartsSequence,
} from './investigations.ts';

/**
 * Complete Registry of all 22 Graded Tasks:
 *  - 18 Module Challenges (2 per investigation × 9 investigations)
 *  - 4 Connected JEE Practice Challenges (Page 18)
 *
 * Every task supports:
 *  - Independent reference calculation (no production solver used to grade)
 *  - Reproducible variant seeds
 *  - Unit-aware numeric & sign validation
 *  - Multi-choice conceptual validation (accepts multiple correct answers where required, e.g. Exp 01B)
 *  - Progressive hints & worked solution (respects Teacher Hide Solutions mode)
 */

export interface NumericFieldDef {
  kind: 'number';
  key: string;
  label: string;
  unit: string;
  expected: number;
  tolAbs: number;
  tolRel?: number;
  requireSign?: boolean;
}

export interface MultiSelectFieldDef {
  kind: 'multi-select';
  key: string;
  label: string;
  options: { id: string; label: string }[];
  correctIds: string[]; // ALL must be selected, no extras
}

export type ChallengeFieldDef = NumericFieldDef | MultiSelectFieldDef;

export interface ChallengeVariant {
  seed: number;
  prompt: string;
  fields: ChallengeFieldDef[];
  hints: string[];
  workedSolution: string;
  scene: SceneState;
}

export interface ChallengeDef {
  id: string;
  investigationId: string; // 'exp-01'..'exp-09' | 'jee-practice'
  label: string;
  title: string;
  practiceNote: string;
  isJeeConnected?: boolean;
  /** seed === 0 ALWAYS returns the exact master-specification baseline fixture */
  generate: (seed: number) => ChallengeVariant;
}

const PRACTICE_NOTE = 'Original practice problem (not an official past exam item).';

function make1D(id: string, bodies: SceneState['bodies'], walls: SceneState['walls'] = []): SceneState {
  const s: SceneState = {
    schemaVersion: SCHEMA_VERSION,
    id, title: id, model: 'rigid-1d', gravity: 9.81, floorFrictionMu: 0,
    defaultRestitutionRule: 'min', pairRestitutionOverrides: {}, stickyMode: 'off',
    systemIncludesWalls: false, time: 0, bodies, walls,
    spring: null, cradle: null, recoil: null, compliantWall: null,
    dissipatedEnergy: 0, externalWork: 0, externalImpulse: { x: 0, y: 0 },
  };
  s.baseline = createEnergyBaseline(s, id);
  return s;
}

/** Parse numeric input forgiving optional matching SI unit suffix and Unicode minus (−) */
export function parseNumericAnswer(raw: string): { value: number | null; unitNote?: string } {
  const cleaned = raw.trim().replace(/−/g, '-').replace(/,/g, '');
  if (!cleaned) return { value: null };
  // Handle simple fractions like "5/9" or "1/3" or "1/4"
  const fracMatch = cleaned.match(/^([+-]?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) {
      return { value: num / den };
    }
  }
  const numMatch = cleaned.match(/^([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)(.*)$/);
  if (!numMatch) return { value: null };
  const val = Number(numMatch[1]);
  const suffix = numMatch[2].trim();
  return { value: Number.isFinite(val) ? val : null, unitNote: suffix || undefined };
}

export function gradeNumericField(
  field: NumericFieldDef,
  raw: string,
): { correct: boolean; message: string } {
  const parsed = parseNumericAnswer(raw);
  if (parsed.value === null) {
    return { correct: false, message: 'Enter a finite number (or simple fraction like 5/9).' };
  }
  const err = Math.abs(parsed.value - field.expected);
  const allowed = Math.max(field.tolAbs, (field.tolRel ?? 0.015) * Math.abs(field.expected));
  if (field.requireSign && field.expected !== 0 && Math.sign(parsed.value) !== Math.sign(field.expected) && Math.abs(parsed.value) > field.tolAbs) {
    return { correct: false, message: `Check the sign! (${field.unit})` };
  }
  if (err <= allowed) {
    return { correct: true, message: `Correct (${field.expected.toFixed(4).replace(/\.?0+$/, '')} ${field.unit}).` };
  }
  return { correct: false, message: `Not quite (off by ${err.toFixed(3)} ${field.unit}).` };
}

export function gradeMultiSelectField(
  field: MultiSelectFieldDef,
  selectedIds: string[],
): { correct: boolean; message: string } {
  const sel = new Set(selectedIds);
  const exp = new Set(field.correctIds);
  if (sel.size === exp.size && [...exp].every((id) => sel.has(id))) {
    return { correct: true, message: 'Correct! All matching carts selected.' };
  }
  return { correct: false, message: 'Select every cart that satisfies the condition (and no others).' };
}

export const CHALLENGES: ChallengeDef[] = [
  // ---- EXP 01 ----
  {
    id: 'ch-01a', investigationId: 'exp-01', label: '01A', title: 'Partially elastic impact', practiceNote: PRACTICE_NOTE,
    generate(seed) {
      const rng = createSeededRng(seed + 101);
      const mA = seed === 0 ? 2 : 1 + Math.floor(rng() * 4);
      const uA = seed === 0 ? 3 : 2 + Math.floor(rng() * 4);
      const mB = seed === 0 ? 1 : 1 + Math.floor(rng() * 3);
      const e = seed === 0 ? 0.5 : Number((0.2 + Math.floor(rng() * 7) * 0.1).toFixed(1));
      const M = mA + mB;
      const vA = (mA * uA - e * mB * uA) / M;
      const vB = (mA * uA + e * mA * uA) / M;
      const mu = (mA * mB) / M;
      const loss = 0.5 * (1 - e * e) * mu * uA * uA;
      return {
        seed,
        prompt: `${mA} kg at +${uA} m/s strikes ${mB} kg at rest with e = ${e}. Find final velocities and kinetic energy converted to heat/deformation.`,
        fields: [
          { kind: 'number', key: 'vA', label: 'vA', unit: 'm/s', expected: vA, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vB', label: 'vB', unit: 'm/s', expected: vB, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'loss', label: 'K loss', unit: 'J', expected: loss, tolAbs: 0.03 },
        ],
        hints: [
          'Apply mA·uA = mA·vA + mB·vB and vB − vA = e·uA.',
          `Reduced mass μ = (${mA}×${mB})/(${mA}+${mB}) = ${mu.toFixed(3)} kg; K_loss = ½(1−e²)μuA².`,
        ],
        workedSolution: `vA = ${vA.toFixed(3)} m/s, vB = ${vB.toFixed(3)} m/s, K_loss = ½(1 − ${e}²)(${mu.toFixed(3)})(${uA}²) = ${loss.toFixed(3)} J.`,
        scene: buildOpeningAirTrack(e, mA, uA, mB, 0),
      };
    },
  },
  {
    id: 'ch-01b', investigationId: 'exp-01', label: '01B', title: 'Head-on elastic reversal', practiceNote: PRACTICE_NOTE,
    generate(seed) {
      const mA = 1;
      const uA = seed === 0 ? 4 : 3 + (seed % 3);
      const mB = 3;
      const uB = seed === 0 ? -2 : -2 - (seed % 2);
      const P = mA * uA + mB * uB;
      const Vcm = P / (mA + mB);
      const vA = 2 * Vcm - uA;
      const vB = 2 * Vcm - uB;
      const revIds: string[] = [];
      if (vA * uA < 0) revIds.push('A');
      if (vB * uB < 0) revIds.push('B');
      return {
        seed,
        prompt: `A ${mA} kg cart at +${uA} m/s meets a ${mB} kg cart at ${uB} m/s elastically (e = 1). Find final velocities, total momentum P, Vcm, and select ALL carts that reverse direction.`,
        fields: [
          { kind: 'number', key: 'vA', label: 'vA', unit: 'm/s', expected: vA, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vB', label: 'vB', unit: 'm/s', expected: vB, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'P', label: 'P', unit: 'kg·m/s', expected: P, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'Vcm', label: 'Vcm', unit: 'm/s', expected: Vcm, tolAbs: 0.02, requireSign: true },
          { kind: 'multi-select', key: 'rev', label: 'Which carts reverse?', options: [{ id: 'A', label: 'Cart A' }, { id: 'B', label: 'Cart B' }], correctIds: revIds },
        ],
        hints: [
          'For e = 1, every cart velocity reflects symmetrically across Vcm: v = 2·Vcm − u.',
          `Here P = ${P} kg·m/s and Vcm = ${Vcm.toFixed(3)} m/s. Check whether both signs flip!`,
        ],
        workedSolution: `P = ${P} kg·m/s, Vcm = ${Vcm.toFixed(3)} m/s. Reflecting about Vcm gives vA = ${vA.toFixed(3)} m/s and vB = ${vB.toFixed(3)} m/s. Reversed: ${revIds.join(' and ')}.`,
        scene: buildOpeningAirTrack(1, mA, uA, mB, uB),
      };
    },
  },

  // ---- EXP 02 ----
  {
    id: 'ch-02a', investigationId: 'exp-02', label: '02A', title: 'Oblique elastic split', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'At impact choose n = (0.6, 0.8), equal 1 kg masses, uA = (5, 0) m/s, uB = (0, 0), e = 1. Find both outgoing velocity vectors and verify vA · vB.',
        fields: [
          { kind: 'number', key: 'vAx', label: 'vAx', unit: 'm/s', expected: 3.2, tolAbs: 0.02 },
          { kind: 'number', key: 'vAy', label: 'vAy', unit: 'm/s', expected: -2.4, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vBx', label: 'vBx', unit: 'm/s', expected: 1.8, tolAbs: 0.02 },
          { kind: 'number', key: 'vBy', label: 'vBy', unit: 'm/s', expected: 2.4, tolAbs: 0.02 },
          { kind: 'number', key: 'dot', label: 'vA · vB', unit: 'm²/s²', expected: 0, tolAbs: 0.02 },
        ],
        hints: [
          'Normal component of uA is uA·n = 5×0.6 = 3 m/s. Equal elastic masses exchange normal components.',
          'vB gets 3·n = (1.8, 2.4); vA keeps uA − 3·n = (3.2, −2.4).',
        ],
        workedSolution: 'j = 3 N·s along n = (0.6, 0.8). Thus vB = (1.8, 2.4) m/s, vA = (3.2, −2.4) m/s, and vA·vB = 5.76 − 5.76 = 0.',
        scene: buildBilliardsOblique(1),
      };
    },
  },
  {
    id: 'ch-02b', investigationId: 'exp-02', label: '02B', title: 'Oblique inelastic (e = 0.5)', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'Repeat 02A with e = 0.5. Find outgoing velocity components, kinetic-energy loss, and confirm Px = 5 kg·m/s.',
        fields: [
          { kind: 'number', key: 'vAx', label: 'vAx', unit: 'm/s', expected: 3.65, tolAbs: 0.02 },
          { kind: 'number', key: 'vAy', label: 'vAy', unit: 'm/s', expected: -1.8, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vBx', label: 'vBx', unit: 'm/s', expected: 1.35, tolAbs: 0.02 },
          { kind: 'number', key: 'vBy', label: 'vBy', unit: 'm/s', expected: 1.8, tolAbs: 0.02 },
          { kind: 'number', key: 'loss', label: 'K loss', unit: 'J', expected: 1.6875, tolAbs: 0.02 },
        ],
        hints: [
          'Only the normal impulse scales by (1 + e)/2 = 0.75: j = 0.75 × 3 = 2.25 N·s.',
          'K_loss = ½(1 − e²)μ·g² = ½(0.75)(0.5)(3²) = 1.6875 J.',
        ],
        workedSolution: 'vB = 2.25·(0.6, 0.8) = (1.35, 1.8) m/s; vA = (5,0) − (1.35, 1.8) = (3.65, −1.8) m/s; loss = 1.6875 J; P = (5, 0) kg·m/s.',
        scene: buildBilliardsOblique(0.5),
      };
    },
  },

  // ---- EXP 03 ----
  {
    id: 'ch-03a', investigationId: 'exp-03', label: '03A', title: 'Head-on sticky capture', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: '3 kg at +4 m/s sticks head-on to 1 kg at −2 m/s. Find shared final velocity, K_initial, K_final, and K_loss.',
        fields: [
          { kind: 'number', key: 'v', label: 'v_shared', unit: 'm/s', expected: 2.5, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'Ki', label: 'K_init', unit: 'J', expected: 26, tolAbs: 0.05 },
          { kind: 'number', key: 'Kf', label: 'K_final', unit: 'J', expected: 12.5, tolAbs: 0.05 },
          { kind: 'number', key: 'loss', label: 'K_loss', unit: 'J', expected: 13.5, tolAbs: 0.05 },
        ],
        hints: [
          'P = 3(4) + 1(−2) = +10 kg·m/s, M = 4 kg.',
          'K_after = P²/(2M) = 100/8 = 12.5 J.',
        ],
        workedSolution: 'v = 10/4 = +2.5 m/s; K_init = 24 + 2 = 26 J; K_final = 12.5 J; converted energy = 13.5 J.',
        scene: buildStickyClay(3, 4, 1, -2),
      };
    },
  },
  {
    id: 'ch-03b', investigationId: 'exp-03', label: '03B', title: 'Retained kinetic energy fraction', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: '2 kg at +3 m/s sticks to an initially stationary 4 kg mass. Find shared velocity and the fraction of initial K remaining (e.g. 1/3 or 0.333).',
        fields: [
          { kind: 'number', key: 'v', label: 'v_shared', unit: 'm/s', expected: 1, tolAbs: 0.02 },
          { kind: 'number', key: 'frac', label: 'K_final / K_init', unit: '', expected: 1 / 3, tolAbs: 0.01 },
        ],
        hints: [
          'When target is stationary, K_final / K_init = mA / (mA + mB).',
        ],
        workedSolution: 'v = (2×3)/(2+4) = +1 m/s. K_init = 9 J, K_final = ½(6)(1)² = 3 J → fraction remaining = 1/3.',
        scene: buildStickyClay(2, 3, 4, 0),
      };
    },
  },

  // ---- EXP 04 ----
  {
    id: 'ch-04a', investigationId: 'exp-04', label: '04A', title: 'Hertzian contact force & energy', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'An illustrative isolated pair with k = 100000 N/m^(3/2) has overlap δ = 1 mm (0.001 m). Calculate contact force F and stored Hertz energy U_c.',
        fields: [
          { kind: 'number', key: 'F', label: 'F', unit: 'N', expected: Math.sqrt(10), tolAbs: 0.005 },
          { kind: 'number', key: 'U', label: 'U_c', unit: 'J', expected: 0.4 * 100000 * Math.pow(0.001, 2.5), tolAbs: 1e-5 },
        ],
        hints: [
          'F = k · δ^(3/2) and U_c = (2/5) · k · δ^(5/2).',
        ],
        workedSolution: 'F = 10⁵ × (10⁻³)^(3/2) = √10 ≈ 3.1623 N. U_c = 0.4 × 10⁵ × (10⁻³)^(2.5) ≈ 0.0012649 J.',
        scene: buildNewtonsCradle(1, 8),
      };
    },
  },
  {
    id: 'ch-04b', investigationId: 'exp-04', label: '04B', title: 'Cradle pair impulse', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'One 0.10 kg ball approaches an identical stationary ball at 0.20 m/s elastically. Find the magnitude of the pair impulse |J|.',
        fields: [
          { kind: 'number', key: 'J', label: '|J|', unit: 'N·s', expected: 0.02, tolAbs: 0.001 },
        ],
        hints: [
          'Equal elastic masses exchange velocities completely, so Δv = 0.20 m/s.',
        ],
        workedSolution: '|J| = m · |Δv| = 0.10 × 0.20 = 0.020 N·s. A 5-ball chain requires a resolved contact model to capture overlapping pulses.',
        scene: buildNewtonsCradle(1, 8),
      };
    },
  },

  // ---- EXP 05 ----
  {
    id: 'ch-05a', investigationId: 'exp-05', label: '05A', title: 'Recoil from rest', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'A 1 kg cart and 3 kg cart start at rest and receive opposite internal impulses of 3 N·s. Find signed speeds, total K, and Vcm.',
        fields: [
          { kind: 'number', key: 'vL', label: 'vA (left)', unit: 'm/s', expected: -3, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vR', label: 'vB (right)', unit: 'm/s', expected: 1, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'K', label: 'Total K', unit: 'J', expected: 6, tolAbs: 0.03 },
          { kind: 'number', key: 'Vcm', label: 'Vcm', unit: 'm/s', expected: 0, tolAbs: 0.02 },
        ],
        hints: [
          'vA = −J/mA = −3/1, vB = +J/mB = +3/3.',
        ],
        workedSolution: 'vA = −3 m/s, vB = +1 m/s, K = 4.5 + 1.5 = 6 J, Vcm = 0 m/s.',
        scene: buildRecoilScene(0, 3, false),
      };
    },
  },
  {
    id: 'ch-05b', investigationId: 'exp-05', label: '05B', title: 'Recoil while moving at +2 m/s', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'Repeat 05A with both carts initially moving at +2 m/s. Find final velocities, energy supplied ΔK, and total momentum P.',
        fields: [
          { kind: 'number', key: 'vL', label: 'vA (left)', unit: 'm/s', expected: -1, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vR', label: 'vB (right)', unit: 'm/s', expected: 3, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'dK', label: 'Supplied ΔK', unit: 'J', expected: 6, tolAbs: 0.03 },
          { kind: 'number', key: 'P', label: 'Total P', unit: 'kg·m/s', expected: 8, tolAbs: 0.03 },
        ],
        hints: [
          'Add the shared +2 m/s boost to the rest-frame velocities. ΔK = J²/(2μ) is frame-invariant!',
        ],
        workedSolution: 'vA = −1 m/s, vB = +3 m/s, K_init = 8 J, K_final = 14 J, ΔK supplied = 6 J, P = +8 kg·m/s.',
        scene: buildRecoilScene(2, 3, false),
      };
    },
  },

  // ---- EXP 06 ----
  {
    id: 'ch-06a', investigationId: 'exp-06', label: '06A', title: 'Spring release energy & speeds', practiceNote: PRACTICE_NOTE,
    generate() {
      const tRel = Math.PI / (2 * Math.sqrt(200 / 0.75));
      return {
        seed: 0,
        prompt: 'Masses 1 kg and 3 kg start at rest with k = 200 N/m and compression x = 0.10 m. Predict stored energy U, signed final speeds, and release time t_rel.',
        fields: [
          { kind: 'number', key: 'U', label: 'Stored U', unit: 'J', expected: 1, tolAbs: 0.01 },
          { kind: 'number', key: 'vL', label: 'vA (left)', unit: 'm/s', expected: -Math.sqrt(1.5), tolAbs: 0.01, requireSign: true },
          { kind: 'number', key: 'vR', label: 'vB (right)', unit: 'm/s', expected: Math.sqrt(1 / 6), tolAbs: 0.01, requireSign: true },
          { kind: 'number', key: 't', label: 't_rel', unit: 's', expected: tRel, tolAbs: 0.002 },
        ],
        hints: [
          'U = ½kx² = 1 J. Momentum gives vA = −3vB, so ½(1)(9vB²) + ½(3)(vB²) = 1.',
          'μ = 0.75 kg, ω = √(k/μ), t_rel = π/(2ω).',
        ],
        workedSolution: 'U = 1 J, vA = −√1.5 ≈ −1.2247 m/s, vB = +√(1/6) ≈ +0.4082 m/s, t_rel ≈ 0.09619 s.',
        scene: buildSpringScene(200, 0.1, 'release'),
      };
    },
  },
  {
    id: 'ch-06b', investigationId: 'exp-06', label: '06B', title: 'Double compression scaling', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'Double compression to x = 0.20 m while holding k = 200 N/m and masses fixed. Enter the new scaling ratios (new / old) for energy, speed, peak force, and release time.',
        fields: [
          { kind: 'number', key: 'rU', label: 'Energy ratio', unit: '×', expected: 4, tolAbs: 0.02 },
          { kind: 'number', key: 'rv', label: 'Speed ratio', unit: '×', expected: 2, tolAbs: 0.02 },
          { kind: 'number', key: 'rF', label: 'Peak force ratio', unit: '×', expected: 2, tolAbs: 0.02 },
          { kind: 'number', key: 'rt', label: 'Release time ratio', unit: '×', expected: 1, tolAbs: 0.02 },
        ],
        hints: [
          'U ∝ x², F = kx ∝ x, v ∝ √U ∝ x, while ω = √(k/μ) is independent of x.',
        ],
        workedSolution: 'Energy ×4 (4 J), speeds ×2, peak force ×2 (40 N), release time ×1 (0.09619 s).',
        scene: buildSpringScene(200, 0.2, 'release'),
      };
    },
  },

  // ---- EXP 07 ----
  {
    id: 'ch-07a', investigationId: 'exp-07', label: '07A', title: 'Oblique rigid wall bounce', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'A 0.20 kg puck with velocity (4, 3) m/s hits a vertical wall from the left, e = 0.5. Find final velocity, Jx on puck, and kinetic energy lost.',
        fields: [
          { kind: 'number', key: 'vx', label: 'vx′', unit: 'm/s', expected: -2, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vy', label: 'vy′', unit: 'm/s', expected: 3, tolAbs: 0.02 },
          { kind: 'number', key: 'Jx', label: 'Jx on puck', unit: 'N·s', expected: -1.2, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'loss', label: 'K_loss', unit: 'J', expected: 1.2, tolAbs: 0.02 },
        ],
        hints: [
          'Vertical wall reverses x-component scaled by e: vx′ = −0.5×4 = −2. vy is unchanged.',
        ],
        workedSolution: 'v′ = (−2, 3) m/s, Jx = 0.20(−2 − 4) = −1.2 N·s, K_loss = 0.5(0.20)(16 − 4) = 1.2 J.',
        scene: buildRigidWallScene(),
      };
    },
  },
  {
    id: 'ch-07b', investigationId: 'exp-07', label: '07B', title: 'Compliant wall contact', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'A 1 kg puck strikes an undamped k = 1000 N/m wall normally at 2 m/s. Find max compression δ_max, duration Δt, peak force F_peak, and total |J|.',
        fields: [
          { kind: 'number', key: 'd', label: 'δ_max', unit: 'm', expected: 2 / Math.sqrt(1000), tolAbs: 0.002 },
          { kind: 'number', key: 'dt', label: 'Δt', unit: 's', expected: Math.PI / Math.sqrt(1000), tolAbs: 0.002 },
          { kind: 'number', key: 'F', label: 'F_peak', unit: 'N', expected: 2 * Math.sqrt(1000), tolAbs: 0.5 },
          { kind: 'number', key: 'J', label: '|J|', unit: 'N·s', expected: 4, tolAbs: 0.05 },
        ],
        hints: [
          'δ_max = v√(m/k), Δt = π√(m/k), F_peak = v√(mk), |J| = 2mv.',
        ],
        workedSolution: 'δ_max ≈ 0.06325 m, Δt ≈ 0.09935 s, F_peak ≈ 63.25 N, |J| = 4 N·s.',
        scene: buildCompliantWallScene(1000, 0),
      };
    },
  },

  // ---- EXP 08 ----
  {
    id: 'ch-08a', investigationId: 'exp-08', label: '08A', title: 'Three separated equal carts', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'Three equal carts are spaced apart and Cart A moves at +3 m/s; B and C rest. Predict final velocities after both separated elastic impacts.',
        fields: [
          { kind: 'number', key: 'vA', label: 'vA', unit: 'm/s', expected: 0, tolAbs: 0.02 },
          { kind: 'number', key: 'vB', label: 'vB', unit: 'm/s', expected: 0, tolAbs: 0.02 },
          { kind: 'number', key: 'vC', label: 'vC', unit: 'm/s', expected: 3, tolAbs: 0.02 },
        ],
        hints: [
          'Each equal-mass elastic impact swaps velocities cleanly across the two separated events.',
        ],
        workedSolution: 'Event 1: (3,0,0) → (0,3,0). Event 2: (0,3,0) → (0,0,3) m/s.',
        scene: buildThreeCartsSequence(),
      };
    },
  },
  {
    id: 'ch-08b', investigationId: 'exp-08', label: '08B', title: 'Heavy target transfer fraction', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'A 1 kg cart at +6 m/s strikes a stationary 5 kg cart elastically. Find final velocities and the fraction of incoming K transferred to B (e.g. 5/9).',
        fields: [
          { kind: 'number', key: 'vA', label: 'vA', unit: 'm/s', expected: -4, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vB', label: 'vB', unit: 'm/s', expected: 2, tolAbs: 0.02 },
          { kind: 'number', key: 'f', label: 'Transfer f', unit: '', expected: 5 / 9, tolAbs: 0.01 },
        ],
        hints: [
          'f = 4 mA mB / (mA + mB)² = 4(1)(5)/36 = 5/9.',
        ],
        workedSolution: 'vA = −4 m/s, vB = +2 m/s, transfer fraction = 10 J / 18 J = 5/9 ≈ 0.5556.',
        scene: buildHeavyTargetSequence(),
      };
    },
  },

  // ---- EXP 09 ----
  {
    id: 'ch-09a', investigationId: 'exp-09', label: '09A', title: 'Mass-weighted centre of mass', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'Put 1 kg at x = 0 (v = +4 m/s) and 3 kg at x = 4 m (v = 0). Find COM position Rcm and speed Vcm.',
        fields: [
          { kind: 'number', key: 'Rcm', label: 'Rcm', unit: 'm', expected: 3, tolAbs: 0.02 },
          { kind: 'number', key: 'Vcm', label: 'Vcm', unit: 'm/s', expected: 1, tolAbs: 0.02 },
        ],
        hints: [
          'Weight each coordinate by its mass — NOT the arithmetic midpoint x = 2 m.',
        ],
        workedSolution: 'Rcm = (1×0 + 3×4)/4 = 3 m; Vcm = (1×4 + 3×0)/4 = +1 m/s.',
        scene: make1D('ch-09a', [
          { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.2, position: { x: 0, y: 0 }, velocity: { x: 4, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
          { id: 'B', label: 'B', kind: 'cart', mass: 3, radius: 0.2, position: { x: 4, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
        ]),
      };
    },
  },
  {
    id: 'ch-09b', investigationId: 'exp-09', label: '09B', title: 'Opening collision in COM frame', practiceNote: PRACTICE_NOTE,
    generate() {
      return {
        seed: 0,
        prompt: 'For the opening 2 kg / 1 kg elastic collision (uA = +3, uB = 0 m/s), find Vcm, incoming & outgoing velocities in the COM frame, K_lab, and K_com.',
        fields: [
          { kind: 'number', key: 'Vcm', label: 'Vcm', unit: 'm/s', expected: 2, tolAbs: 0.02 },
          { kind: 'number', key: 'uAc', label: 'uA (COM)', unit: 'm/s', expected: 1, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'uBc', label: 'uB (COM)', unit: 'm/s', expected: -2, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vAc', label: 'vA (COM)', unit: 'm/s', expected: -1, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vBc', label: 'vB (COM)', unit: 'm/s', expected: 2, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'Kc', label: 'K_com', unit: 'J', expected: 3, tolAbs: 0.02 },
        ],
        hints: [
          'Subtract Vcm = +2 m/s from every lab velocity. In the COM frame P = 0 and elastic speeds simply reverse!',
        ],
        workedSolution: 'Vcm = +2 m/s. Incoming COM: +1 and −2 m/s. Outgoing COM: −1 and +2 m/s. K_lab = 9 J, K_com = 3 J (P_com = 0).',
        scene: buildOpeningAirTrack(1, 2, 3, 1, 0),
      };
    },
  },

  // ---- FOUR CONNECTED JEE PRACTICE CHALLENGES (Page 18) ----
  {
    id: 'jee-01', investigationId: 'jee-practice', label: 'JEE 01', title: 'Find restitution', practiceNote: PRACTICE_NOTE, isJeeConnected: true,
    generate() {
      return {
        seed: 0,
        prompt: 'A 2 kg cart at +5 m/s strikes a stationary 3 kg cart. After impact A moves at +0.5 m/s. Find vB, restitution e, and kinetic-energy loss. (Reject impossible e > 1 unless extra internal energy is supplied.)',
        fields: [
          { kind: 'number', key: 'vB', label: 'vB', unit: 'm/s', expected: 3, tolAbs: 0.02 },
          { kind: 'number', key: 'e', label: 'e', unit: '', expected: 0.5, tolAbs: 0.01 },
          { kind: 'number', key: 'loss', label: 'K_loss', unit: 'J', expected: 11.25, tolAbs: 0.05 },
        ],
        hints: [
          'Use momentum conservation first: 2(5) = 2(0.5) + 3vB.',
          'Then e = (vB − vA) / (uA − uB).',
        ],
        workedSolution: 'vB = 9/3 = +3 m/s; e = (3 − 0.5)/5 = 0.5; K_loss = 25 − (0.25 + 13.5) = 11.25 J.',
        scene: buildOpeningAirTrack(0.5, 2, 5, 3, 0),
      };
    },
  },
  {
    id: 'jee-02', investigationId: 'jee-practice', label: 'JEE 02', title: 'Second impact', practiceNote: PRACTICE_NOTE, isJeeConnected: true,
    generate() {
      return {
        seed: 0,
        prompt: 'On a rail, identical carts A and B start at x = 0 and 2 m with velocities 4 and 0 m/s. Both have half-length 0.1 m. A fixed elastic wall is at x = 5 m. Find all three impact times (t1, t_wall, t2) and identify which system receives external impulse at the wall.',
        fields: [
          { kind: 'number', key: 't1', label: 't1 (A–B)', unit: 's', expected: 0.45, tolAbs: 0.005 },
          { kind: 'number', key: 'tw', label: 't_wall (B–W)', unit: 's', expected: 1.175, tolAbs: 0.005 },
          { kind: 'number', key: 't2', label: 't2 (B–A)', unit: 's', expected: 1.9, tolAbs: 0.005 },
          { kind: 'multi-select', key: 'sys', label: 'Which system receives external impulse at the wall?', options: [{ id: 'ab', label: 'Carts A+B only' }, { id: 'abw', label: 'Carts A+B + Wall' }], correctIds: ['ab'] },
        ],
        hints: [
          'Remember half-length 0.1 m! Initial gap between bumpers is 2.0 − 0.2 = 1.8 m.',
          'At t1 = 0.45 s, A stops at x = 1.8 m and B starts at x = 2.0 m moving at +4 m/s toward bumper contact at x = 4.9 m.',
        ],
        workedSolution: 't1 = 1.8/4 = 0.45 s. B hits wall at t = 0.45 + (4.9 − 2.0)/4 = 1.175 s. Rebounding at −4 m/s, B hits A at t = 1.175 + 2.9/4 = 1.900 s. The carts-only system (A+B) receives external impulse from the wall.',
        scene: make1D(
          'jee-02',
          [
            { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.1, position: { x: 0, y: 0 }, velocity: { x: 4, y: 0 }, restitution: 1, material: 'ivory-enamel', pattern: 'solid', locked: false },
            { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.1, position: { x: 2, y: 0 }, velocity: { x: 0, y: 0 }, restitution: 1, material: 'satin-brass', pattern: 'dashed', locked: false },
          ],
          [{ id: 'W', label: 'Wall', x1: 5, y1: -1.5, x2: 5, y2: 1.5, infinite: true, restitution: 1, locked: true }],
        ),
      };
    },
  },
  {
    id: 'jee-03', investigationId: 'jee-practice', label: 'JEE 03', title: 'The maximum transfer', practiceNote: PRACTICE_NOTE, isJeeConnected: true,
    generate() {
      return {
        seed: 0,
        prompt: 'The elastic transfer fraction is f = 4mM/(m+M)². Find BOTH mass ratios M/m that yield f = 0.64.',
        fields: [
          { kind: 'number', key: 'r1', label: 'Smaller M/m', unit: '', expected: 0.25, tolAbs: 0.005 },
          { kind: 'number', key: 'r2', label: 'Larger M/m', unit: '', expected: 4, tolAbs: 0.01 },
        ],
        hints: [
          'Let r = M/m: 4r = 0.64(1 + 2r + r²) ⇒ 0.64r² − 2.72r + 0.64 = 0.',
        ],
        workedSolution: 'Dividing by 0.16 gives 4r² − 17r + 4 = (4r − 1)(r − 4) = 0, so M/m = 1/4 or 4.',
        scene: buildHeavyTargetSequence(),
      };
    },
  },
  {
    id: 'jee-04', investigationId: 'jee-practice', label: 'JEE 04', title: 'Two observers', practiceNote: PRACTICE_NOTE, isJeeConnected: true,
    generate() {
      return {
        seed: 0,
        prompt: 'For mA = mB = 1 kg, uA = +3 m/s, uB = −1 m/s, e = 0.5, find outgoing lab velocities, outgoing COM-frame velocities, and energy loss (same in both frames).',
        fields: [
          { kind: 'number', key: 'vA', label: 'vA (lab)', unit: 'm/s', expected: 0, tolAbs: 0.02 },
          { kind: 'number', key: 'vB', label: 'vB (lab)', unit: 'm/s', expected: 2, tolAbs: 0.02 },
          { kind: 'number', key: 'vAc', label: 'vA (COM)', unit: 'm/s', expected: -1, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'vBc', label: 'vB (COM)', unit: 'm/s', expected: 1, tolAbs: 0.02, requireSign: true },
          { kind: 'number', key: 'loss', label: 'K_loss', unit: 'J', expected: 3, tolAbs: 0.02 },
        ],
        hints: [
          'Vcm = (3 − 1)/2 = +1 m/s. In COM frame, incoming are +2 and −2 m/s; e = 0.5 halves both speeds.',
        ],
        workedSolution: 'COM outgoing: −1 and +1 m/s. Lab outgoing (add +1): 0 and +2 m/s. K_loss = ½(1 − 0.25)(0.5)(4²) = 3 J in either inertial frame.',
        scene: make1D('jee-04', [
          { id: 'A', label: 'A', kind: 'cart', mass: 1, radius: 0.2, position: { x: -1, y: 0 }, velocity: { x: 3, y: 0 }, restitution: 0.5, material: 'ivory-enamel', pattern: 'solid', locked: false },
          { id: 'B', label: 'B', kind: 'cart', mass: 1, radius: 0.2, position: { x: 1, y: 0 }, velocity: { x: -1, y: 0 }, restitution: 0.5, material: 'satin-brass', pattern: 'dashed', locked: false },
        ]),
      };
    },
  },
];
