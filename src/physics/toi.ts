import { Body, Vec2, Wall } from './types.ts';

export interface TOIResult {
  t: number;            // Time of impact in [0, maxDt]
  normal: Vec2;         // Unit normal pointing from A -> B (or wall outward toward body)
  contactPoint: Vec2;   // World position of contact at time t
  grazing: boolean;     // True if tangent/near-grazing with negligible approach
}

const EPS_DIST = 1e-12;
const EPS_SPEED = 1e-14;

/**
 * Analytic TOI for two 1D carts aligned along the x-axis.
 * Cart radius represents half-length.
 */
export function toiCartCart(a: Body, b: Body, maxDt: number): TOIResult | null {
  const left = a.position.x <= b.position.x ? a : b;
  const right = left === a ? b : a;
  const gap = right.position.x - left.position.x - (left.radius + right.radius);
  const approachSpeed = left.velocity.x - right.velocity.x; // > 0 means approaching

  // Separating or stationary relative velocity -> no collision
  if (approachSpeed <= EPS_SPEED) return null;

  // Already touching and approaching
  if (gap <= EPS_DIST && gap >= -1e-6) {
    const contactX = left.position.x + left.radius;
    const normalX = left === a ? 1 : -1;
    return {
      t: 0,
      normal: { x: normalX, y: 0 },
      contactPoint: { x: contactX, y: a.position.y },
      grazing: false,
    };
  }

  if (gap < -1e-6) {
    // Slightly overlapping from numerical drift while approaching: treat as immediate impact
    const contactX = 0.5 * (left.position.x + left.radius + right.position.x - right.radius);
    const normalX = left === a ? 1 : -1;
    return {
      t: 0,
      normal: { x: normalX, y: 0 },
      contactPoint: { x: contactX, y: a.position.y },
      grazing: false,
    };
  }

  const t = gap / approachSpeed;
  if (t > maxDt + 1e-14) return null;
  const clampedT = Math.min(Math.max(0, t), maxDt);
  const contactX = left.position.x + left.velocity.x * clampedT + left.radius;
  const normalX = left === a ? 1 : -1;
  return {
    t: clampedT,
    normal: { x: normalX, y: 0 },
    contactPoint: { x: contactX, y: a.position.y },
    grazing: false,
  };
}

/**
 * Analytic TOI for two constant-velocity planar disks.
 * Solves dot(r + w*t, r + w*t) = R^2 using Citardauq stable root selection.
 * Handles near-tangency, zero relative speed, initial touch, and separating motion.
 */
export function toiDiskDisk(a: Body, b: Body, maxDt: number): TOIResult | null {
  const rx = b.position.x - a.position.x;
  const ry = b.position.y - a.position.y;
  const wx = b.velocity.x - a.velocity.x;
  const wy = b.velocity.y - a.velocity.y;
  const R = a.radius + b.radius;

  const aa = wx * wx + wy * wy;
  const halfB = rx * wx + ry * wy; // r · w
  const c = rx * rx + ry * ry - R * R;

  // Zero relative speed
  if (aa <= EPS_SPEED * EPS_SPEED) return null;

  // Separating or stationary normal relative velocity (r · w >= 0 means distance is non-decreasing)
  if (halfB >= 0) return null;

  // Initial touching (or tiny numerical overlap) while approaching
  if (c <= EPS_DIST * Math.max(1, R * R)) {
    const dist = Math.hypot(rx, ry);
    if (dist < 1e-15) return null;
    const nx = rx / dist;
    const ny = ry / dist;
    const g = wx * nx + wy * ny;
    if (g >= -EPS_SPEED) return null;
    return {
      t: 0,
      normal: { x: nx, y: ny },
      contactPoint: {
        x: a.position.x + nx * a.radius,
        y: a.position.y + ny * a.radius,
      },
      grazing: false,
    };
  }

  // Discriminant of a*t^2 + 2*halfB*t + c = 0 is 4*(halfB^2 - a*c)
  const disc = halfB * halfB - aa * c;
  // True miss (never reaches separation <= R)
  if (disc < -1e-12 * aa * R * R) return null;

  // Exact tangency / grazing check
  const grazing = disc <= 1e-14 * Math.max(1, halfB * halfB);
  const sqrtDisc = disc > 0 ? Math.sqrt(disc) : 0;

  // Citardauq formula avoids catastrophic cancellation when c is small and halfB < 0
  const denom = -halfB + sqrtDisc;
  if (denom <= 0) return null;
  const t = c / denom;

  if (t < 0 || t > maxDt + 1e-14) return null;
  const clampedT = Math.min(Math.max(0, t), maxDt);

  const ax = a.position.x + a.velocity.x * clampedT;
  const ay = a.position.y + a.velocity.y * clampedT;
  const bx = b.position.x + b.velocity.x * clampedT;
  const by = b.position.y + b.velocity.y * clampedT;
  const nxRaw = bx - ax;
  const nyRaw = by - ay;
  const dist = Math.hypot(nxRaw, nyRaw);
  if (dist < 1e-15) return null;
  const nx = nxRaw / dist;
  const ny = nyRaw / dist;

  // Confirm approach at impact point
  const g = wx * nx + wy * ny;
  if (g >= -1e-13) return null;

  return {
    t: clampedT,
    normal: { x: nx, y: ny },
    contactPoint: { x: ax + nx * a.radius, y: ay + ny * a.radius },
    grazing,
  };
}

/**
 * Analytic TOI for a disk (or 1D cart) against a stationary infinite wall line or finite wall segment.
 * For finite segments, checks BOTH the face AND both endpoint caps.
 */
export function toiDiskWall(body: Body, wall: Wall, maxDt: number): TOIResult | null {
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-18) {
    return toiDiskPoint(body, wall.x1, wall.y1, maxDt);
  }
  const len = Math.sqrt(lenSq);
  const tx = dx / len;
  const ty = dy / len;
  // Unit normal perpendicular to segment
  let nx = -ty;
  let ny = tx;

  const px = body.position.x - wall.x1;
  const py = body.position.y - wall.y1;
  let signedDist = px * nx + py * ny;

  // Flip normal so it always points from wall toward the body's current side
  if (signedDist < 0) {
    nx = -nx;
    ny = -ny;
    signedDist = -signedDist;
  }

  let best: TOIResult | null = null;

  // 1) Face contact test
  const vn = body.velocity.x * nx + body.velocity.y * ny; // < 0 means approaching wall
  if (vn < -EPS_SPEED) {
    const gap = signedDist - body.radius;
    let tFace: number | null = null;
    if (gap <= EPS_DIST && gap >= -1e-5) {
      tFace = 0;
    } else if (gap > EPS_DIST) {
      tFace = gap / -vn;
    } else if (gap < -1e-5 && gap > -body.radius) {
      tFace = 0;
    }
    if (tFace !== null && tFace >= 0 && tFace <= maxDt + 1e-14) {
      const clampedT = Math.min(Math.max(0, tFace), maxDt);
      const cx = body.position.x + body.velocity.x * clampedT;
      const cy = body.position.y + body.velocity.y * clampedT;
      const proj = (cx - wall.x1) * tx + (cy - wall.y1) * ty;
      if (wall.infinite || (proj >= -1e-12 && proj <= len + 1e-12)) {
        const contactX = wall.x1 + proj * tx;
        const contactY = wall.y1 + proj * ty;
        best = {
          t: clampedT,
          // Normal pointing from body -> wall? We standardize wall normal outward from wall toward body: (nx, ny)
          normal: { x: nx, y: ny },
          contactPoint: { x: contactX, y: contactY },
          grazing: false,
        };
      }
    }
  }

  // 2) Endpoint cap tests for finite wall segments
  if (!wall.infinite) {
    const cap1 = toiDiskPoint(body, wall.x1, wall.y1, best ? best.t : maxDt);
    if (cap1 && (!best || cap1.t < best.t - 1e-15)) {
      best = cap1;
    }
    const cap2 = toiDiskPoint(body, wall.x2, wall.y2, best ? best.t : maxDt);
    if (cap2 && (!best || cap2.t < best.t - 1e-15)) {
      best = cap2;
    }
  }

  return best;
}

/** Analytic TOI for a moving disk hitting a stationary point (wall endpoint cap) */
function toiDiskPoint(body: Body, px: number, py: number, maxDt: number): TOIResult | null {
  const rx = body.position.x - px;
  const ry = body.position.y - py;
  const wx = body.velocity.x;
  const wy = body.velocity.y;
  const R = body.radius;

  const aa = wx * wx + wy * wy;
  if (aa <= EPS_SPEED * EPS_SPEED) return null;

  const halfB = rx * wx + ry * wy;
  if (halfB >= 0) return null; // separating

  const c = rx * rx + ry * ry - R * R;
  if (c <= EPS_DIST * Math.max(1, R * R)) {
    const dist = Math.hypot(rx, ry);
    if (dist < 1e-15) return null;
    const nx = rx / dist;
    const ny = ry / dist;
    if (wx * nx + wy * ny >= -EPS_SPEED) return null;
    return {
      t: 0,
      normal: { x: nx, y: ny },
      contactPoint: { x: px, y: py },
      grazing: false,
    };
  }

  const disc = halfB * halfB - aa * c;
  if (disc < -1e-12 * aa * R * R) return null;
  const grazing = disc <= 1e-14 * Math.max(1, halfB * halfB);
  const sqrtDisc = disc > 0 ? Math.sqrt(disc) : 0;
  const denom = -halfB + sqrtDisc;
  if (denom <= 0) return null;
  const t = c / denom;
  if (t < 0 || t > maxDt + 1e-14) return null;
  const clampedT = Math.min(Math.max(0, t), maxDt);
  const cx = body.position.x + wx * clampedT;
  const cy = body.position.y + wy * clampedT;
  const dist = Math.hypot(cx - px, cy - py);
  if (dist < 1e-15) return null;
  const nx = (cx - px) / dist;
  const ny = (cy - py) / dist;
  if (wx * nx + wy * ny >= -1e-13) return null;

  return {
    t: clampedT,
    normal: { x: nx, y: ny },
    contactPoint: { x: px, y: py },
    grazing,
  };
}
