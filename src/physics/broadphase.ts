import { Body } from './types.ts';

export interface SweptAABB {
  index: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Sort-and-sweep broadphase for planar swept bounding boxes over interval [0, dt].
 * Returns candidate body index pairs [i, j] with i < j that may collide.
 * For small N (<= 10), returns all pairs directly with zero sorting overhead.
 */
export function findCandidateBodyPairs(bodies: Body[], dt: number, pad = 1e-9): [number, number][] {
  const n = bodies.length;
  const pairs: [number, number][] = [];
  if (n < 2) return pairs;

  if (n <= 10) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        pairs.push([i, j]);
      }
    }
    return pairs;
  }

  const boxes: SweptAABB[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const b = bodies[i];
    const x0 = b.position.x;
    const y0 = b.position.y;
    const x1 = x0 + b.velocity.x * dt;
    const y1 = y0 + b.velocity.y * dt;
    const r = b.radius + pad;
    boxes[i] = {
      index: i,
      minX: Math.min(x0, x1) - r,
      maxX: Math.max(x0, x1) + r,
      minY: Math.min(y0, y1) - r,
      maxY: Math.max(y0, y1) + r,
    };
  }

  boxes.sort((a, b) => a.minX - b.minX);

  for (let aIdx = 0; aIdx < n; aIdx++) {
    const a = boxes[aIdx];
    for (let bIdx = aIdx + 1; bIdx < n; bIdx++) {
      const b = boxes[bIdx];
      if (b.minX > a.maxX) break;
      if (b.maxY < a.minY || b.minY > a.maxY) continue;
      const i = a.index < b.index ? a.index : b.index;
      const j = a.index < b.index ? b.index : a.index;
      pairs.push([i, j]);
    }
  }
  return pairs;
}
