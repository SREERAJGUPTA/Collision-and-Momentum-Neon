import {
  Body,
  SCHEMA_VERSION,
  SceneState,
  ValidationIssue,
  ValidationResult,
  Wall,
} from './types.ts';

export const CLASSROOM_LIMITS = {
  minMass: 0.1,
  maxMass: 10,
  minRadius: 0.05,
  maxRadius: 0.5,
  maxSpeed: 20,
  minRestitution: 0,
  maxRestitution: 1,
  maxCradleAngleDeg: 10,
  maxBodies: 60,
  maxCoordAbs: 500,
};

export const QA_LIMITS = {
  minMass: 1e-4,
  maxMass: 1e6,
  minRadius: 0.005,
  maxRadius: 5,
  maxSpeed: 1000,
  minRestitution: 0,
  maxRestitution: 1,
  maxCradleAngleDeg: 10,
  maxBodies: 100,
  maxCoordAbs: 10000,
};

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Distance from point P to wall segment (or infinite line) */
export function pointToWallDistance(px: number, py: number, w: Wall): number {
  const dx = w.x2 - w.x1;
  const dy = w.y2 - w.y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-18) return Math.hypot(px - w.x1, py - w.y1);
  if (w.infinite) {
    const len = Math.sqrt(lenSq);
    return Math.abs((px - w.x1) * (-dy / len) + (py - w.y1) * (dx / len));
  }
  const t = Math.max(0, Math.min(1, ((px - w.x1) * dx + (py - w.y1) * dy) / lenSq));
  return Math.hypot(px - (w.x1 + t * dx), py - (w.y1 + t * dy));
}

export function validateBody(
  body: Body,
  index: number,
  qaExtended = false,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const lim = qaExtended ? QA_LIMITS : CLASSROOM_LIMITS;
  const prefix = `bodies[${index}] (${body.label || body.id})`;

  if (!body.id || typeof body.id !== 'string') {
    issues.push({
      code: 'INVALID_BODY_ID',
      field: `${prefix}.id`,
      message: 'Body is missing a valid stable ID.',
      suggestion: 'Provide a unique non-empty string identifier.',
      severity: 'error',
    });
  }
  if (!isFiniteNum(body.mass) || body.mass <= 0) {
    issues.push({
      code: 'INVALID_MASS',
      field: `${prefix}.mass`,
      message: `${prefix} has non-positive or non-finite mass (${body.mass}). Mass must be > 0 kg.`,
      suggestion: `Set mass between ${lim.minMass} kg and ${lim.maxMass} kg.`,
      severity: 'error',
    });
  } else if (body.mass < lim.minMass || body.mass > lim.maxMass) {
    issues.push({
      code: 'MASS_OUT_OF_RANGE',
      field: `${prefix}.mass`,
      message: `${prefix} mass (${body.mass} kg) is outside the ${qaExtended ? 'QA' : 'classroom'} range [${lim.minMass}, ${lim.maxMass}] kg.`,
      suggestion: qaExtended
        ? 'Use a mass within [1e-4, 1e6] kg.'
        : 'Use a classroom mass in [0.1, 10] kg or enable QA extended mode.',
      severity: 'error',
    });
  }

  if (!isFiniteNum(body.radius) || body.radius <= 0) {
    issues.push({
      code: 'INVALID_RADIUS',
      field: `${prefix}.radius`,
      message: `${prefix} radius/half-length (${body.radius}) must be positive.`,
      suggestion: `Set radius between ${lim.minRadius} m and ${lim.maxRadius} m.`,
      severity: 'error',
    });
  } else if (body.radius < lim.minRadius || body.radius > lim.maxRadius) {
    issues.push({
      code: 'RADIUS_OUT_OF_RANGE',
      field: `${prefix}.radius`,
      message: `${prefix} radius/half-length (${body.radius} m) is outside [${lim.minRadius}, ${lim.maxRadius}] m.`,
      suggestion: 'Choose a radius inside the permitted range.',
      severity: 'error',
    });
  }

  if (
    !body.position ||
    !isFiniteNum(body.position.x) ||
    !isFiniteNum(body.position.y) ||
    Math.abs(body.position.x) > lim.maxCoordAbs ||
    Math.abs(body.position.y) > lim.maxCoordAbs
  ) {
    issues.push({
      code: 'INVALID_POSITION',
      field: `${prefix}.position`,
      message: `${prefix} position is non-finite or exceeds ±${lim.maxCoordAbs} m.`,
      suggestion: 'Place bodies within the finite coordinate envelope.',
      severity: 'error',
    });
  }

  if (
    !body.velocity ||
    !isFiniteNum(body.velocity.x) ||
    !isFiniteNum(body.velocity.y)
  ) {
    issues.push({
      code: 'INVALID_VELOCITY',
      field: `${prefix}.velocity`,
      message: `${prefix} velocity contains non-finite values.`,
      suggestion: 'Enter finite signed velocity components in m/s.',
      severity: 'error',
    });
  } else {
    const speed = Math.hypot(body.velocity.x, body.velocity.y);
    if (speed > lim.maxSpeed) {
      issues.push({
        code: 'SPEED_OUT_OF_RANGE',
        field: `${prefix}.velocity`,
        message: `${prefix} speed (${speed.toFixed(2)} m/s) exceeds the ${lim.maxSpeed} m/s limit.`,
        suggestion: `Keep speed ≤ ${lim.maxSpeed} m/s (or enable QA extended mode for high-speed tunnelling tests).`,
        severity: 'error',
      });
    }
  }

  if (
    !isFiniteNum(body.restitution) ||
    body.restitution < lim.minRestitution ||
    body.restitution > lim.maxRestitution
  ) {
    issues.push({
      code: 'INVALID_RESTITUTION',
      field: `${prefix}.restitution`,
      message: `${prefix} restitution e = ${body.restitution} must lie in [0, 1]. Values above 1 require extra internal energy.`,
      suggestion: 'Set e between 0 (inelastic) and 1 (elastic), or use the Recoil launcher for internal energy supply.',
      severity: 'error',
    });
  }

  return issues;
}

export function validateSceneState(
  scene: unknown,
  options?: { allowOverlap?: boolean; qaExtended?: boolean; checkStickyAlignment?: boolean },
): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (!scene || typeof scene !== 'object') {
    return {
      valid: false,
      issues: [
        {
          code: 'INVALID_JSON',
          field: 'root',
          message: 'Scene payload is not a valid JSON object.',
          suggestion: 'Import a valid Sakura Atelier scene JSON (schemaVersion: 1).',
          severity: 'error',
        },
      ],
    };
  }

  const s = scene as Partial<SceneState>;
  if (s.schemaVersion !== SCHEMA_VERSION) {
    issues.push({
      code: 'SCHEMA_VERSION_MISMATCH',
      field: 'schemaVersion',
      message: `Unsupported schemaVersion (${String(s.schemaVersion)}). Expected ${SCHEMA_VERSION}.`,
      suggestion: `Export scenes from version ${SCHEMA_VERSION} of Collision & Momentum Studio.`,
      severity: 'error',
    });
  }

  const validModels = ['rigid-1d', 'rigid-2d', 'sticky-1d', 'cradle', 'recoil', 'spring', 'compliant-wall'];
  if (!s.model || !validModels.includes(s.model)) {
    issues.push({
      code: 'INVALID_MODEL',
      field: 'model',
      message: `Unknown physics model "${String(s.model)}".`,
      suggestion: `Use one of: ${validModels.join(', ')}.`,
      severity: 'error',
    });
  }

  const qaExtended = options?.qaExtended ?? Boolean(s.qaExtendedMode);
  const lim = qaExtended ? QA_LIMITS : CLASSROOM_LIMITS;

  if (!Array.isArray(s.bodies)) {
    issues.push({
      code: 'INVALID_BODIES',
      field: 'bodies',
      message: 'Scene bodies must be an array.',
      suggestion: 'Provide an array of body objects (may be empty for a blank sandbox).',
      severity: 'error',
    });
    return { valid: false, issues };
  }

  if (s.bodies.length > lim.maxBodies) {
    issues.push({
      code: 'TOO_MANY_BODIES',
      field: 'bodies',
      message: `Scene has ${s.bodies.length} bodies, exceeding maximum ${lim.maxBodies}.`,
      suggestion: `Keep at most ${lim.maxBodies} bodies for smooth simulation performance.`,
      severity: 'error',
    });
  }

  const seenIds = new Set<string>();
  for (let i = 0; i < s.bodies.length; i++) {
    const b = s.bodies[i];
    if (!b || typeof b !== 'object') {
      issues.push({
        code: 'INVALID_BODY_OBJECT',
        field: `bodies[${i}]`,
        message: 'Body entry is not an object.',
        suggestion: 'Remove malformed entries from bodies[].',
        severity: 'error',
      });
      continue;
    }
    if (seenIds.has(b.id)) {
      issues.push({
        code: 'DUPLICATE_BODY_ID',
        field: `bodies[${i}].id`,
        message: `Duplicate body ID "${b.id}".`,
        suggestion: 'Ensure every body has a unique ID.',
        severity: 'error',
      });
    }
    seenIds.add(b.id);
    issues.push(...validateBody(b, i, qaExtended));

    if ((s.model === 'rigid-1d' || s.model === 'sticky-1d' || s.model === 'recoil' || s.model === 'spring') && isFiniteNum(b.velocity?.y) && Math.abs(b.velocity.y) > 1e-12) {
      issues.push({
        code: 'RAIL_VERTICAL_VELOCITY',
        field: `bodies[${i}].velocity.y`,
        message: `1D rail carts cannot acquire vertical velocity (vy = ${b.velocity.y} m/s).`,
        suggestion: 'Set vy = 0 on the 1D air track, or switch to the 2D Billiards model.',
        severity: 'error',
      });
    }
  }

  if (s.pairRestitutionOverrides && typeof s.pairRestitutionOverrides === 'object') {
    for (const [k, e] of Object.entries(s.pairRestitutionOverrides)) {
      if (!isFiniteNum(e) || e < 0 || e > 1) {
        issues.push({
          code: 'INVALID_PAIR_RESTITUTION',
          field: `pairRestitutionOverrides[${k}]`,
          message: `Pair restitution override for ${k} (${e}) must be in [0, 1].`,
          suggestion: 'Use a restitution between 0 and 1.',
          severity: 'error',
        });
      }
    }
  }

  if (s.floorFrictionMu !== undefined && (!isFiniteNum(s.floorFrictionMu) || s.floorFrictionMu < 0 || s.floorFrictionMu > 5)) {
    issues.push({
      code: 'INVALID_FRICTION',
      field: 'floorFrictionMu',
      message: `Floor friction coefficient μ (${s.floorFrictionMu}) must be in [0, 5].`,
      suggestion: 'Set μ = 0 for an ideal frictionless track or 0.05–0.8 for realistic drag.',
      severity: 'error',
    });
  }

  if (Array.isArray(s.walls)) {
    for (let i = 0; i < s.walls.length; i++) {
      const w = s.walls[i];
      if (!isFiniteNum(w.x1) || !isFiniteNum(w.y1) || !isFiniteNum(w.x2) || !isFiniteNum(w.y2)) {
        issues.push({
          code: 'INVALID_WALL_COORDS',
          field: `walls[${i}]`,
          message: `Wall ${w.label || w.id} has non-finite endpoint coordinates.`,
          suggestion: 'Provide finite x1, y1, x2, y2 coordinates in metres.',
          severity: 'error',
        });
      }
      if (!isFiniteNum(w.restitution) || w.restitution < 0 || w.restitution > 1) {
        issues.push({
          code: 'INVALID_WALL_RESTITUTION',
          field: `walls[${i}].restitution`,
          message: `Wall ${w.label || w.id} restitution (${w.restitution}) must lie in [0, 1].`,
          suggestion: 'Set wall restitution between 0 and 1.',
          severity: 'error',
        });
      }
    }
  }

  // Overlap check (except compliant/cradle/spring where initial contact/compression is handled explicitly)
  if (!options?.allowOverlap && s.model !== 'cradle' && s.model !== 'compliant-wall' && s.model !== 'spring' && s.bodies.length >= 2) {
    const overlapTol = 1e-6;
    for (let i = 0; i < s.bodies.length; i++) {
      const a = s.bodies[i];
      if (!a?.position || !isFiniteNum(a.position.x) || !isFiniteNum(a.position.y) || !isFiniteNum(a.radius)) continue;
      for (let j = i + 1; j < s.bodies.length; j++) {
        const b = s.bodies[j];
        if (!b?.position || !isFiniteNum(b.position.x) || !isFiniteNum(b.position.y) || !isFiniteNum(b.radius)) continue;
        const is1D = s.model === 'rigid-1d' || s.model === 'sticky-1d' || s.model === 'recoil';
        const dist = is1D
          ? Math.abs(b.position.x - a.position.x)
          : Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y);
        const minSep = a.radius + b.radius;
        if (dist < minSep - overlapTol) {
          issues.push({
            code: 'OVERLAPPING_BODIES',
            field: `bodies[${i},${j}]`,
            message: `Bodies ${a.label} and ${b.label} overlap by ${(minSep - dist).toFixed(4)} m at the start state.`,
            suggestion: 'Separate them until centre distance ≥ sum of radii/half-lengths.',
            severity: 'error',
          });
        }
      }
    }
  }

  // Cradle small-angle constraint check
  if (s.model === 'cradle' && s.cradle) {
    if (!isFiniteNum(s.cradle.stiffnessK) || s.cradle.stiffnessK <= 0) {
      issues.push({
        code: 'INVALID_CRADLE_K',
        field: 'cradle.stiffnessK',
        message: 'Cradle Hertzian stiffness k must be positive.',
        suggestion: 'Use a positive stiffness such as 100000 N/m^(3/2).',
        severity: 'error',
      });
    }
    if (!isFiniteNum(s.cradle.linkLength) || s.cradle.linkLength <= 0) {
      issues.push({
        code: 'INVALID_CRADLE_L',
        field: 'cradle.linkLength',
        message: 'Cradle suspension length L must be positive.',
        suggestion: 'Set link length L between 0.2 m and 2.0 m.',
        severity: 'error',
      });
    }
    for (let i = 0; i < (s.cradle.releaseAnglesDeg || []).length; i++) {
      const ang = s.cradle.releaseAnglesDeg[i];
      if (!isFiniteNum(ang) || Math.abs(ang) > CLASSROOM_LIMITS.maxCradleAngleDeg + 1e-9) {
        issues.push({
          code: 'CRADLE_ANGLE_LIMIT',
          field: `cradle.releaseAnglesDeg[${i}]`,
          message: `Release angle ${ang}° exceeds the ±${CLASSROOM_LIMITS.maxCradleAngleDeg}° small-angle cradle model limit.`,
          suggestion: 'Use a release angle ≤ 10° so the small-angle approximation remains accurate.',
          severity: 'error',
        });
      }
    }
  }

  // Recoil reservoir check
  if (s.model === 'recoil' && s.recoil) {
    const left = s.bodies.find((b) => b.id === s.recoil!.leftBodyId);
    const right = s.bodies.find((b) => b.id === s.recoil!.rightBodyId);
    if (left && right && isFiniteNum(left.mass) && isFiniteNum(right.mass) && left.mass > 0 && right.mass > 0) {
      const mu = (left.mass * right.mass) / (left.mass + right.mass);
      const requiredDeltaK = (s.recoil.impulseJ * s.recoil.impulseJ) / (2 * mu);
      if (!s.recoil.fired && requiredDeltaK > s.recoil.reservoirEnergy + 1e-12) {
        const maxJ = Math.sqrt(2 * mu * Math.max(0, s.recoil.reservoirEnergy));
        issues.push({
          code: 'RECOIL_EXCEEDS_RESERVOIR',
          field: 'recoil.impulseJ',
          message: `Requested impulse J = ${s.recoil.impulseJ.toFixed(3)} N·s requires ΔK = ${requiredDeltaK.toFixed(3)} J, exceeding the stored reservoir of ${s.recoil.reservoirEnergy.toFixed(3)} J.`,
          suggestion: `Reduce |J| to at most ${maxJ.toFixed(3)} N·s or increase the internal energy reservoir.`,
          severity: 'error',
        });
      }
    }
  }

  // Spring checks
  if (s.model === 'spring' && s.spring) {
    if (!isFiniteNum(s.spring.k) || s.spring.k <= 0) {
      issues.push({
        code: 'INVALID_SPRING_K',
        field: 'spring.k',
        message: 'Spring constant k must be positive (N/m).',
        suggestion: 'Set k between 10 N/m and 2000 N/m.',
        severity: 'error',
      });
    }
    if (!isFiniteNum(s.spring.initialCompression) || s.spring.initialCompression < 0 || s.spring.initialCompression >= s.spring.restLength) {
      issues.push({
        code: 'INVALID_SPRING_COMPRESSION',
        field: 'spring.initialCompression',
        message: 'Spring compression must be ≥ 0 and strictly smaller than rest length.',
        suggestion: 'Choose an initial compression smaller than the spring rest length.',
        severity: 'error',
      });
    }
  }

  // Sticky off-axis free merge rejection
  if (options?.checkStickyAlignment && s.stickyMode === 'head-on' && s.model === 'rigid-2d' && s.bodies.length >= 2) {
    issues.push({
      code: 'OFF_AXIS_STICKY_REJECTED',
      field: 'stickyMode',
      message: 'Free off-axis sticky merge requires angular momentum conservation, which this non-rotating translational engine excludes.',
      suggestion: 'Switch to head-on 1D sticky mode or explicitly enable the non-rotating guided-carriage constraint.',
      severity: 'error',
    });
  }

  // Compliant wall stability guardrail
  if (s.model === 'compliant-wall' && s.compliantWall) {
    const cw = s.compliantWall;
    const body = s.bodies.find((b) => b.id === cw.bodyId);
    if (!isFiniteNum(cw.stiffnessK) || cw.stiffnessK <= 0) {
      issues.push({
        code: 'INVALID_COMPLIANT_K',
        field: 'compliantWall.stiffnessK',
        message: 'Compliant wall stiffness k must be positive.',
        suggestion: 'Use a positive stiffness such as 1000 N/m.',
        severity: 'error',
      });
    }
    if (body && isFiniteNum(body.mass) && body.mass > 0 && isFiniteNum(cw.stiffnessK) && cw.stiffnessK > 0) {
      const halfPeriod = Math.PI * Math.sqrt(body.mass / cw.stiffnessK);
      if (cw.substepDt > halfPeriod / 20) {
        issues.push({
          code: 'COMPLIANT_TIMESTEP_TOO_COARSE',
          field: 'compliantWall.substepDt',
          message: `Substep dt = ${cw.substepDt} s is too coarse relative to contact duration ${halfPeriod.toFixed(4)} s.`,
          suggestion: `Keep substep dt ≤ ${(halfPeriod / 100).toExponential(2)} s for accurate force resolution.`,
          severity: 'error',
        });
      }
    }
  }

  return {
    valid: issues.every((i) => i.severity !== 'error'),
    issues,
  };
}

/** Check if a proposed off-axis sticky merge should be rejected (for Exp 03) */
export function checkStickyMergeAllowed(
  a: Body,
  b: Body,
  mode: SceneState['stickyMode'],
  model: SceneState['model'],
): { allowed: boolean; reason?: string; suggestion?: string } {
  if (mode === 'off') {
    return { allowed: false, reason: 'Sticky merging is disabled (smooth contact only).' };
  }
  if (mode === 'guided-carriage') {
    return { allowed: true };
  }
  // head-on mode: verify 1D rail OR negligible perpendicular impact offset and velocity
  if (model === 'rigid-1d' || model === 'sticky-1d') {
    return { allowed: true };
  }
  const dx = b.position.x - a.position.x;
  const dy = b.position.y - a.position.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-12) return { allowed: true };
  const nx = dx / dist;
  const ny = dy / dist;
  const rvx = b.velocity.x - a.velocity.x;
  const rvy = b.velocity.y - a.velocity.y;
  const vTang = Math.abs(rvx * -ny + rvy * nx);
  const vNorm = Math.abs(rvx * nx + rvy * ny);
  if (vTang > 1e-6 * Math.max(1, vNorm)) {
    return {
      allowed: false,
      reason: 'Off-axis free sticky merge rejected: a free composite rotates to conserve angular momentum, which this translational engine does not simulate.',
      suggestion: 'Aim head-on along the line of centres, or switch sticky mode to "Non-rotating guided carriage".',
    };
  }
  return { allowed: true };
}
