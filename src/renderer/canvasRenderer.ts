import {
  Body,
  CollisionEvent,
  ObserverFrame,
  SceneState,
  Vec2,
  computeSystemMetrics,
  predictFirstContactGhost,
  transformPointToFrame,
} from '../physics/engine.ts';
import { CameraState, OverlayFlags, VisualTheme } from '../store/studioStore.ts';
import { worldToScreen } from './camera.ts';

export interface ShellAssets {
  cart?: HTMLImageElement;
  puck?: HTMLImageElement;
  clay?: HTMLImageElement;
  cradle?: HTMLImageElement;
  oakPattern?: CanvasPattern | null;
  oakImg?: HTMLImageElement;
  loaded: boolean;
}

export function loadShellAssets(onLoad?: () => void): ShellAssets {
  const assets: ShellAssets = { loaded: false };
  const specs: { key: keyof Omit<ShellAssets, 'oakPattern' | 'loaded'>; src: string }[] = [
    { key: 'cart', src: './assets/shells/cart-ivory.png' },
    { key: 'puck', src: './assets/shells/puck-ceramic.png' },
    { key: 'clay', src: './assets/shells/clay-lump.png' },
    { key: 'cradle', src: './assets/shells/cradle-sphere.png' },
    { key: 'oakImg', src: './assets/shells/oak-rail-texture.jpg' },
  ];
  let done = 0;
  for (const s of specs) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      assets[s.key] = img;
      done += 1;
      if (done === specs.length) assets.loaded = true;
      onLoad?.();
    };
    img.onerror = () => {
      done += 1;
      if (done === specs.length) assets.loaded = true;
    };
    img.src = s.src;
  }
  return assets;
}

export interface RenderOptions {
  state: SceneState;
  camera: CameraState;
  overlays: OverlayFlags;
  observerFrame: ObserverFrame;
  selectedBodyIds: string[];
  theme: VisualTheme;
  viewMode: 'side' | 'top';
  recentEvents: CollisionEvent[];
  trails: Record<string, Vec2[]>;
  comTrail: Vec2[];
  shellAssets: ShellAssets;
  activeDragVelocityBodyId?: string | null;
  launcherMode: boolean;
  placementGhost?: { kind: 'cart' | 'puck' | 'clay' | 'wall'; pos: Vec2; legal: boolean; wallStart?: Vec2 | null } | null;
  width: number;
  height: number;
  motionBlur: boolean;
}

const VECTOR_SCALES = {
  velocityPxPerMs: 28,
  momentumPxPerKgms: 18,
  impulsePxPerNs: 18,
  accelPxPerMs2: 14,
};

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 2.6,
  dash: number[] = [],
  label?: string,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(10, Math.max(6, len * 0.28));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * head * 0.65, y2 - Math.sin(ang) * head * 0.65);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(ang - 0.42) * head, y2 - Math.sin(ang - 0.42) * head);
  ctx.lineTo(x2 - Math.cos(ang + 0.42) * head, y2 - Math.sin(ang + 0.42) * head);
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    const lx = x2 + Math.cos(ang) * 8;
    const ly = y2 + Math.sin(ang) * 8;
    const metrics = ctx.measureText(label);
    ctx.fillStyle = 'rgba(255, 249, 240, 0.9)';
    ctx.fillRect(lx - metrics.width / 2 - 3, ly - 8, metrics.width + 6, 15);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, ly - 0.5);
  }
  ctx.restore();
}

function getStrokeDash(pattern: Body['pattern']): number[] {
  switch (pattern) {
    case 'dashed': return [7, 4];
    case 'dotted': return [2.5, 3.5];
    default: return [];
  }
}

function getMaterialTint(material: Body['material']): string {
  switch (material) {
    case 'satin-brass': return 'rgba(198, 167, 123, 0.20)';
    case 'teal-anodized': return 'rgba(18, 104, 98, 0.18)';
    case 'sakura-clay': return 'rgba(232, 183, 200, 0.28)';
    case 'polished-steel': return 'rgba(21, 40, 61, 0.08)';
    default: return 'rgba(255, 249, 240, 0.0)';
  }
}

export function renderStudioCanvas(
  ctx: CanvasRenderingContext2D,
  opts: RenderOptions,
): void {
  const { state, camera, overlays, observerFrame, theme, viewMode, width, height, shellAssets } = opts;
  const hc = theme === 'high-contrast';

  const colBg = hc ? '#FFFFFF' : '#F8F5EF';
  const colCream = hc ? '#FFFFFF' : '#FFF9F0';
  const colNavy = hc ? '#000000' : '#15283D';
  const colTeal = hc ? '#004D40' : '#126862';
  const colGold = hc ? '#000000' : '#C6A77B';
  const colSakura = hc ? '#99004D' : '#C4688A';

  ctx.save();
  ctx.fillStyle = colBg;
  ctx.fillRect(0, 0, width, height);

  // Subtle upper-left window daylight wash
  if (!hc) {
    const grad = ctx.createRadialGradient(width * 0.12, height * 0.06, 20, width * 0.35, height * 0.35, Math.max(width, height) * 0.85);
    grad.addColorStop(0, 'rgba(255, 253, 247, 0.85)');
    grad.addColorStop(1, 'rgba(235, 224, 207, 0.32)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // World coordinate grid (subtle, orthographic, never distorted)
  const gridStep = camera.scalePxPerM >= 130 ? 0.5 : camera.scalePxPerM >= 60 ? 1.0 : 2.0;
  const minWX = camera.centerX - width / (2 * camera.scalePxPerM);
  const maxWX = camera.centerX + width / (2 * camera.scalePxPerM);
  const minWY = camera.centerY - height / (2 * camera.scalePxPerM);
  const maxWY = camera.centerY + height / (2 * camera.scalePxPerM);

  ctx.strokeStyle = hc ? 'rgba(0,0,0,0.14)' : 'rgba(198, 167, 123, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = Math.floor(minWX / gridStep) * gridStep; gx <= maxWX; gx += gridStep) {
    const sx = worldToScreen({ x: gx, y: 0 }, camera, width, height).x;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, height);
  }
  if (viewMode === 'top' || state.model === 'rigid-2d') {
    for (let gy = Math.floor(minWY / gridStep) * gridStep; gy <= maxWY; gy += gridStep) {
      const sy = worldToScreen({ x: 0, y: gy }, camera, width, height).y;
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
  }
  ctx.stroke();

  // Origin axes hint (faint)
  const origin = worldToScreen({ x: 0, y: 0 }, camera, width, height);
  ctx.strokeStyle = hc ? 'rgba(0,0,0,0.28)' : 'rgba(21, 40, 61, 0.14)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(0, origin.y);
  ctx.lineTo(width, origin.y);
  ctx.moveTo(origin.x, 0);
  ctx.lineTo(origin.x, height);
  ctx.stroke();
  ctx.setLineDash([]);

  // ---- Apparatus Layer ----
  const is1DRail = state.model === 'rigid-1d' || state.model === 'sticky-1d' || state.model === 'recoil' || state.model === 'spring';
  if (is1DRail) {
    drawOakAirTrack(ctx, camera, width, height, shellAssets, hc, colGold, colNavy, observerFrame, state.time);
  } else if (state.model === 'cradle' && state.cradle) {
    drawCradleFrame(ctx, state, camera, width, height, hc, colGold, colNavy, colTeal);
  } else if (state.model === 'compliant-wall' && state.compliantWall) {
    drawCompliantWallApparatus(ctx, state, camera, width, height, hc, colGold, colNavy, colTeal, colSakura);
  } else if (viewMode === 'top' && state.walls.length >= 4 && !hc && shellAssets.oakImg) {
    // Subtle framed table border for arena
    const minX = Math.min(...state.walls.map((w) => Math.min(w.x1, w.x2)));
    const maxX = Math.max(...state.walls.map((w) => Math.max(w.x1, w.x2)));
    const minY = Math.min(...state.walls.map((w) => Math.min(w.y1, w.y2)));
    const maxY = Math.max(...state.walls.map((w) => Math.max(w.y1, w.y2)));
    const pTL = worldToScreen({ x: minX, y: maxY }, camera, width, height);
    const pBR = worldToScreen({ x: maxX, y: minY }, camera, width, height);
    ctx.save();
    ctx.fillStyle = colCream;
    ctx.fillRect(pTL.x, pTL.y, pBR.x - pTL.x, pBR.y - pTL.y);
    ctx.strokeStyle = colGold;
    ctx.lineWidth = 10;
    ctx.strokeRect(pTL.x - 5, pTL.y - 5, pBR.x - pTL.x + 10, pBR.y - pTL.y + 10);
    ctx.restore();
  }

  // ---- Walls ----
  for (const w of state.walls) {
    if (state.model === 'compliant-wall' && w.id === 'CW') continue; // drawn with live spring
    const p1 = transformPointToFrame({ x: w.x1, y: w.y1 }, state.time, observerFrame);
    const p2 = transformPointToFrame({ x: w.x2, y: w.y2 }, state.time, observerFrame);
    let a = worldToScreen(p1, camera, width, height);
    let b = worldToScreen(p2, camera, width, height);

    if (w.infinite) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      a = { x: a.x - (dx / len) * 2000, y: a.y - (dy / len) * 2000 };
      b = { x: b.x + (dx / len) * 2000, y: b.y + (dy / len) * 2000 };
    }

    ctx.save();
    ctx.strokeStyle = hc ? '#000000' : '#9B7D54';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = hc ? '#FFFFFF' : '#E5D3B3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    // End caps for finite walls
    if (!w.infinite) {
      ctx.fillStyle = colNavy;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- Spring Element (Exp 06) ----
  if (state.spring && !state.spring.disengaged) {
    drawSpringCoil(ctx, state, camera, width, height, observerFrame, colNavy, colTeal, colGold);
  }

  // ---- Recoil Latch (Exp 05) ----
  if (state.model === 'recoil' && state.recoil && !state.recoil.fired) {
    const L = state.bodies.find((b) => b.id === state.recoil!.leftBodyId);
    const R = state.bodies.find((b) => b.id === state.recoil!.rightBodyId);
    if (L && R) {
      const pL = worldToScreen(transformPointToFrame(L.position, state.time, observerFrame), camera, width, height);
      const pR = worldToScreen(transformPointToFrame(R.position, state.time, observerFrame), camera, width, height);
      const midX = 0.5 * (pL.x + pR.x);
      const midY = 0.5 * (pL.y + pR.y);
      ctx.save();
      ctx.fillStyle = colSakura;
      ctx.strokeStyle = colNavy;
      ctx.lineWidth = 1.6;
      ctx.fillRect(midX - 10, midY - 22, 20, 12);
      ctx.strokeRect(midX - 10, midY - 22, 20, 12);
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.fillStyle = colNavy;
      ctx.textAlign = 'center';
      ctx.fillText('LATCH', midX, midY - 28);
      ctx.restore();
    }
  }

  // ---- Ghost Predicted First Contact (Exp 02) ----
  if (overlays.ghostContact && state.model === 'rigid-2d' && state.bodies.length >= 2) {
    const ghost = predictFirstContactGhost(state, 8);
    if (ghost) {
      const gA = worldToScreen(transformPointToFrame(ghost.posA, state.time + ghost.time, observerFrame), camera, width, height);
      const gB = worldToScreen(transformPointToFrame(ghost.posB, state.time + ghost.time, observerFrame), camera, width, height);
      const bA = state.bodies.find((b) => b.id === ghost.bodyAId);
      const bB = state.bodies.find((b) => b.id === ghost.bodyBId);
      if (bA && bB) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = colTeal;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(gA.x, gA.y, bA.radius * camera.scalePxPerM, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(gB.x, gB.y, bB.radius * camera.scalePxPerM, 0, Math.PI * 2);
        ctx.stroke();

        // Line of centres (normal) & perpendicular tangent at contact point
        const cp = worldToScreen(transformPointToFrame(ghost.contactPoint, state.time + ghost.time, observerFrame), camera, width, height);
        const nx = ghost.normal.x;
        const ny = -ghost.normal.y; // screen y flipped
        const tx = -ny;
        const ty = nx;
        ctx.setLineDash([]);
        ctx.strokeStyle = colSakura;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cp.x - nx * 85, cp.y - ny * 85);
        ctx.lineTo(cp.x + nx * 85, cp.y + ny * 85);
        ctx.stroke();

        ctx.strokeStyle = colGold;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cp.x - tx * 70, cp.y - ty * 70);
        ctx.lineTo(cp.x + tx * 70, cp.y + ty * 70);
        ctx.stroke();

        ctx.globalAlpha = 0.94;
        ctx.font = '600 10.5px system-ui, sans-serif';
        const gTxt = `b = ${ghost.impactParameter.toFixed(2)} m · n = (${ghost.normal.x.toFixed(2)}, ${ghost.normal.y.toFixed(2)})`;
        const gw = ctx.measureText(gTxt).width;
        const gx = cp.x - nx * 42;
        const gy = cp.y - ny * 42 + 24;
        ctx.fillStyle = 'rgba(255, 249, 240, 0.94)';
        ctx.fillRect(gx - gw / 2 - 4, gy - 8, gw + 8, 16);
        ctx.fillStyle = colNavy;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(gTxt, gx, gy);
        ctx.restore();
      }
    }
  }

  // ---- Motion Trails ----
  if (overlays.trails) {
    for (const b of state.bodies) {
      const pts = opts.trails[b.id];
      if (!pts || pts.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = b.pattern === 'dashed' ? colGold : b.pattern === 'dotted' ? colTeal : colSakura;
      ctx.lineWidth = opts.motionBlur ? 3 : 1.7;
      ctx.globalAlpha = opts.motionBlur ? 0.42 : 0.65;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = worldToScreen(transformPointToFrame(pts[i], state.time, observerFrame), camera, width, height);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // ---- COM Trail ----
  if (overlays.com && opts.comTrail.length > 1) {
    ctx.save();
    ctx.strokeStyle = colTeal;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    for (let i = 0; i < opts.comTrail.length; i++) {
      const p = worldToScreen(transformPointToFrame(opts.comTrail[i], state.time, observerFrame), camera, width, height);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // ---- Bodies (strictly inside exact numerical collider bounds!) ----
  for (const b of state.bodies) {
    const worldP = transformPointToFrame(b.position, state.time, observerFrame);
    const sp = worldToScreen(worldP, camera, width, height);
    const rPx = b.radius * camera.scalePxPerM;

    // Off-screen culling without stopping physics
    if (sp.x + rPx < -80 || sp.x - rPx > width + 80 || sp.y + rPx < -80 || sp.y - rPx > height + 80) {
      continue;
    }

    const isSelected = opts.selectedBodyIds.includes(b.id);
    drawBody(ctx, b, sp, rPx, isSelected, shellAssets, hc, colNavy, colTeal, colGold, colCream, opts.motionBlur);

    // Vectors from body centre
    const vx = b.velocity.x - observerFrame.velocity.x;
    const vy = b.velocity.y - observerFrame.velocity.y;
    const px = b.mass * vx;
    const py = b.mass * vy;

    if (overlays.velocity && Math.hypot(vx, vy) > 1e-4) {
      const endX = sp.x + vx * VECTOR_SCALES.velocityPxPerMs;
      const endY = sp.y - vy * VECTOR_SCALES.velocityPxPerMs;
      const lbl = Math.abs(vy) < 1e-3 ? `${vx >= 0 ? '+' : ''}${vx.toFixed(2)} m/s` : `(${vx.toFixed(1)}, ${vy.toFixed(1)})`;
      drawArrow(ctx, sp.x, sp.y, endX, endY, colTeal, 2.8, [], state.bodies.length <= 10 ? lbl : undefined);
    }

    if (overlays.momentum && Math.hypot(px, py) > 1e-4) {
      const endX = sp.x + px * VECTOR_SCALES.momentumPxPerKgms;
      const endY = sp.y - py * VECTOR_SCALES.momentumPxPerKgms;
      drawArrow(ctx, sp.x, sp.y + 12, endX, endY + 12, colNavy, 2.2, [6, 3], state.bodies.length <= 8 ? `p=${Math.hypot(px, py).toFixed(2)}` : undefined);
    }

    if (overlays.acceleration && b.acceleration && Math.hypot(b.acceleration.x, b.acceleration.y) > 1e-3) {
      drawArrow(
        ctx,
        sp.x,
        sp.y - 6,
        sp.x + b.acceleration.x * VECTOR_SCALES.accelPxPerMs2,
        sp.y - 6 - b.acceleration.y * VECTOR_SCALES.accelPxPerMs2,
        colSakura,
        2.0,
        [3, 3],
      );
    }

    // Selected body velocity drag handle (or pull-back launcher!)
    if (isSelected && !b.locked) {
      const sign = opts.launcherMode ? -1 : 1;
      const hx = sp.x + sign * vx * VECTOR_SCALES.velocityPxPerMs;
      const hy = sp.y - sign * vy * VECTOR_SCALES.velocityPxPerMs;
      ctx.save();
      if (opts.launcherMode) {
        ctx.strokeStyle = colSakura;
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = colCream;
      ctx.strokeStyle = opts.launcherMode ? colSakura : colTeal;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(hx, hy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // ---- Recent Collision Markers, Normals & Impulse Arrows ----
  const visibleEvents = opts.recentEvents.filter((ev) => Math.abs(ev.time - state.time) < 0.65);
  for (const ev of visibleEvents) {
    const cp = worldToScreen(transformPointToFrame(ev.contactPoint, state.time, observerFrame), camera, width, height);
    ctx.save();
    ctx.fillStyle = colSakura;
    ctx.strokeStyle = colNavy;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cp.x, cp.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (overlays.normal) {
      drawArrow(ctx, cp.x, cp.y, cp.x + ev.normal.x * 52, cp.y - ev.normal.y * 52, colGold, 1.8, [4, 3], 'n');
    }

    if (overlays.impulse && ev.impulseMagnitude > 1e-4) {
      drawArrow(
        ctx,
        cp.x,
        cp.y - 22,
        cp.x + ev.impulseVectorB.x * VECTOR_SCALES.impulsePxPerNs,
        cp.y - 22 - ev.impulseVectorB.y * VECTOR_SCALES.impulsePxPerNs,
        colSakura,
        2.5,
        [],
        state.bodies.length <= 10 ? `J=${ev.impulseMagnitude.toFixed(2)}` : undefined,
      );
    }
    ctx.restore();
  }

  // ---- Centre of Mass & Arithmetic Mean Markers ----
  if (overlays.com || overlays.arithmeticMean) {
    const metrics = computeSystemMetrics(state, undefined, observerFrame);
    if (overlays.arithmeticMean && metrics.arithmeticMeanPosition) {
      const am = worldToScreen(metrics.arithmeticMeanPosition, camera, width, height);
      ctx.save();
      ctx.strokeStyle = colGold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(am.x - 8, am.y - 8);
      ctx.lineTo(am.x + 8, am.y + 8);
      ctx.moveTo(am.x + 8, am.y - 8);
      ctx.lineTo(am.x - 8, am.y + 8);
      ctx.stroke();
      ctx.font = '600 10px system-ui, sans-serif';
      ctx.fillStyle = colNavy;
      ctx.textAlign = 'center';
      ctx.fillText('Mean', am.x, am.y - 16);
      ctx.restore();
    }
    if (overlays.com && metrics.comPosition) {
      const cm = worldToScreen(metrics.comPosition, camera, width, height);
      ctx.save();
      ctx.fillStyle = colCream;
      ctx.strokeStyle = colTeal;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cm.x, cm.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = colTeal;
      ctx.beginPath();
      ctx.moveTo(cm.x, cm.y);
      ctx.arc(cm.x, cm.y, 9, 0, Math.PI / 2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cm.x, cm.y);
      ctx.arc(cm.x, cm.y, 9, Math.PI, (3 * Math.PI) / 2);
      ctx.closePath();
      ctx.fill();
      ctx.font = '700 10.5px system-ui, sans-serif';
      ctx.fillStyle = colNavy;
      ctx.textAlign = 'center';
      ctx.fillText('COM', cm.x, cm.y + 21);
      ctx.restore();
    }
  }

  // ---- Placement Preview Ghost ----
  if (opts.placementGhost) {
    const g = opts.placementGhost;
    const sp = worldToScreen(g.pos, camera, width, height);
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = g.legal ? colTeal : '#9B2C2C';
    ctx.fillStyle = g.legal ? 'rgba(18, 104, 98, 0.14)' : 'rgba(155, 44, 44, 0.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    if (g.kind === 'wall') {
      if (g.wallStart) {
        const s0 = worldToScreen(g.wallStart, camera, width, height);
        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (g.kind === 'cart') {
      const rPx = 0.22 * camera.scalePxPerM;
      ctx.fillRect(sp.x - rPx, sp.y - rPx * 0.48, rPx * 2, rPx * 0.96);
      ctx.strokeRect(sp.x - rPx, sp.y - rPx * 0.48, rPx * 2, rPx * 0.96);
    } else {
      const rPx = 0.2 * camera.scalePxPerM;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- Magnified Hertz Compression Inset for Newton's Cradle ----
  if (state.model === 'cradle' && state.cradle) {
    drawCradleInset(ctx, state, width, colCream, colNavy, colGold, colSakura, colTeal);
  }

  // ---- Explicit Shared Vector Scale Legend & Orientation Compass ----
  drawScaleLegend(ctx, width, height, camera, overlays, colCream, colNavy, colTeal, colGold, colSakura);

  ctx.restore();
}

function drawOakAirTrack(
  ctx: CanvasRenderingContext2D,
  camera: CameraState,
  width: number,
  height: number,
  assets: ShellAssets,
  hc: boolean,
  colGold: string,
  colNavy: string,
  observerFrame: ObserverFrame,
  time: number,
): void {
  const trackY = worldToScreen({ x: 0, y: 0 }, camera, width, height).y;
  const railH = Math.max(18, Math.min(34, 0.14 * camera.scalePxPerM));
  const railTop = trackY + Math.max(16, 0.13 * camera.scalePxPerM);

  ctx.save();
  // Satin steel air track beam
  const steelGrad = ctx.createLinearGradient(0, railTop, 0, railTop + railH);
  if (hc) {
    steelGrad.addColorStop(0, '#FFFFFF');
    steelGrad.addColorStop(1, '#E0E0E0');
  } else {
    steelGrad.addColorStop(0, '#EAE7DF');
    steelGrad.addColorStop(0.45, '#D2CFC6');
    steelGrad.addColorStop(1, '#B3AFA5');
  }
  ctx.fillStyle = steelGrad;
  ctx.fillRect(0, railTop, width, railH);
  ctx.strokeStyle = colNavy;
  ctx.lineWidth = hc ? 2 : 1;
  ctx.beginPath();
  ctx.moveTo(0, railTop);
  ctx.lineTo(width, railTop);
  ctx.stroke();

  // Pale oak base plinth
  const plinthH = 26;
  if (!hc && assets.oakImg) {
    if (!assets.oakPattern) {
      assets.oakPattern = ctx.createPattern(assets.oakImg, 'repeat');
    }
    ctx.fillStyle = assets.oakPattern ?? '#EDE4D4';
  } else {
    ctx.fillStyle = hc ? '#FFFFFF' : '#EDE4D4';
  }
  ctx.fillRect(0, railTop + railH, width, plinthH);
  ctx.strokeStyle = colGold;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, railTop + railH);
  ctx.lineTo(width, railTop + railH);
  ctx.moveTo(0, railTop + railH + plinthH);
  ctx.lineTo(width, railTop + railH + plinthH);
  ctx.stroke();

  // Precision metric ruler ticks below track (shifts cleanly in moving observer frames!)
  const shiftX = observerFrame.velocity.x * (time - observerFrame.t0);
  const minWX = camera.centerX - width / (2 * camera.scalePxPerM) + shiftX;
  const maxWX = camera.centerX + width / (2 * camera.scalePxPerM) + shiftX;
  const step = camera.scalePxPerM >= 220 ? 0.25 : camera.scalePxPerM >= 95 ? 0.5 : 1.0;

  ctx.strokeStyle = colNavy;
  ctx.fillStyle = colNavy;
  ctx.font = '600 10.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';

  for (let wx = Math.floor(minWX / step) * step; wx <= maxWX; wx += step) {
    const sx = worldToScreen({ x: wx - shiftX, y: 0 }, camera, width, height).x;
    const isMajor = Math.abs(wx - Math.round(wx)) < 1e-6;
    ctx.lineWidth = isMajor ? 1.5 : 0.9;
    ctx.beginPath();
    ctx.moveTo(sx, railTop + railH);
    ctx.lineTo(sx, railTop + railH + (isMajor ? 11 : 6));
    ctx.stroke();
    if (isMajor || step <= 0.5) {
      ctx.fillText(`${wx.toFixed(isMajor ? 0 : 1)} m`, sx, railTop + railH + 22);
    }
  }
  ctx.restore();
}

function drawCradleFrame(
  ctx: CanvasRenderingContext2D,
  state: SceneState,
  camera: CameraState,
  width: number,
  height: number,
  hc: boolean,
  colGold: string,
  colNavy: string,
  colTeal: string,
): void {
  const cfg = state.cradle!;
  const pivotY = cfg.linkLength;
  const n = state.bodies.length;
  const leftX = -(n * cfg.ballRadius + 0.08);
  const rightX = n * cfg.ballRadius + 0.08;
  const pTL = worldToScreen({ x: leftX, y: pivotY }, camera, width, height);
  const pTR = worldToScreen({ x: rightX, y: pivotY }, camera, width, height);
  const pBase = worldToScreen({ x: leftX, y: -cfg.ballRadius - 0.06 }, camera, width, height);

  ctx.save();
  // Machined brass/oak cradle frame
  ctx.strokeStyle = colGold;
  ctx.lineWidth = hc ? 4 : 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pTL.x, pBase.y);
  ctx.lineTo(pTL.x, pTL.y);
  ctx.lineTo(pTR.x, pTR.y);
  ctx.lineTo(pTR.x, pBase.y);
  ctx.stroke();

  // Base beam
  ctx.fillStyle = hc ? '#FFFFFF' : '#E5D3B3';
  ctx.strokeStyle = colNavy;
  ctx.lineWidth = 1.5;
  ctx.fillRect(pTL.x - 12, pBase.y, pTR.x - pTL.x + 24, 14);
  ctx.strokeRect(pTL.x - 12, pBase.y, pTR.x - pTL.x + 24, 14);

  // Suspension links & subtle small-angle arc guides
  for (let i = 0; i < n; i++) {
    const b = state.bodies[i];
    const xEq = (i - (n - 1) / 2) * (2 * cfg.ballRadius);
    const piv = worldToScreen({ x: xEq, y: pivotY }, camera, width, height);
    const ball = worldToScreen(b.position, camera, width, height);

    ctx.strokeStyle = hc ? '#000000' : 'rgba(21, 40, 61, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(piv.x, piv.y);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();

    ctx.fillStyle = colNavy;
    ctx.beginPath();
    ctx.arc(piv.x, piv.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Model label on crossbar
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = colTeal;
  ctx.textAlign = 'center';
  ctx.fillText('Small-angle Hertzian model (θ ≤ 10°)', 0.5 * (pTL.x + pTR.x), pTL.y - 12);
  ctx.restore();
}

function drawCradleInset(
  ctx: CanvasRenderingContext2D,
  state: SceneState,
  width: number,
  colCream: string,
  colNavy: string,
  colGold: string,
  colSakura: string,
  colTeal: string,
): void {
  if (!state.cradle) return;
  const maxComp = state.cradle.maxCompression;
  const w = 192;
  const h = 92;
  const x = width - w - 14;
  const y = 62;
  ctx.save();
  ctx.fillStyle = colCream;
  ctx.strokeStyle = colGold;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = colNavy;
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillText('MAGNIFIED HERTZ OVERLAP', x + 10, y + 16);
  const cx = x + w / 2;
  const cy = y + 44;
  const sep = Math.max(0, 2 - Math.min(0.6, maxComp * 8000));
  ctx.strokeStyle = colTeal;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx - 15 + (2 - sep) * 5, cy, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = colSakura;
  ctx.beginPath();
  ctx.arc(cx + 15 - (2 - sep) * 5, cy, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = colNavy;
  ctx.font = '600 10.5px system-ui, sans-serif';
  ctx.fillText(`δ_max = ${(maxComp * 1000).toFixed(4)} mm`, x + 12, y + 79);
  ctx.restore();
}

function drawSpringCoil(
  ctx: CanvasRenderingContext2D,
  state: SceneState,
  camera: CameraState,
  width: number,
  height: number,
  observerFrame: ObserverFrame,
  colNavy: string,
  colTeal: string,
  colGold: string,
): void {
  const sp = state.spring!;
  const a = state.bodies.find((b) => b.id === sp.bodyAId);
  const b = state.bodies.find((x) => x.id === sp.bodyBId);
  if (!a || !b) return;
  const left = a.position.x <= b.position.x ? a : b;
  const right = left === a ? b : a;
  const pL = worldToScreen(transformPointToFrame({ x: left.position.x + left.radius, y: left.position.y }, state.time, observerFrame), camera, width, height);
  const pR = worldToScreen(transformPointToFrame({ x: right.position.x - right.radius, y: right.position.y }, state.time, observerFrame), camera, width, height);

  const len = pR.x - pL.x;
  const coils = 9;
  const amp = 11;

  ctx.save();
  ctx.strokeStyle = colTeal;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pL.x, pL.y);
  for (let i = 1; i <= coils * 2 - 1; i++) {
    const t = i / (coils * 2);
    const px = pL.x + len * t;
    const py = pL.y + (i % 2 === 1 ? -amp : amp);
    ctx.lineTo(px, py);
  }
  ctx.lineTo(pR.x, pR.y);
  ctx.stroke();

  // Compression label
  const gap = Math.abs(right.position.x - left.position.x) - (left.radius + right.radius);
  const comp = sp.restLength - gap;
  ctx.font = '600 10.5px system-ui, sans-serif';
  ctx.fillStyle = colNavy;
  ctx.textAlign = 'center';
  ctx.fillText(`x = ${(comp * 100).toFixed(2)} cm · k = ${sp.k} N/m`, 0.5 * (pL.x + pR.x), pL.y - 22);
  ctx.strokeStyle = colGold;
  ctx.lineWidth = 1;
  ctx.strokeRect(pL.x - 2, pL.y - 14, 4, 28);
  ctx.strokeRect(pR.x - 2, pR.y - 14, 4, 28);
  ctx.restore();
}

function drawCompliantWallApparatus(
  ctx: CanvasRenderingContext2D,
  state: SceneState,
  camera: CameraState,
  width: number,
  height: number,
  hc: boolean,
  colGold: string,
  colNavy: string,
  colTeal: string,
  colSakura: string,
): void {
  const cw = state.compliantWall!;
  const body = state.bodies.find((b) => b.id === cw.bodyId);
  const wx = worldToScreen({ x: cw.wallX, y: 0 }, camera, width, height).x;
  const wy = worldToScreen({ x: cw.wallX, y: 0 }, camera, width, height).y;

  const delta = body ? Math.max(0, body.position.x + body.radius - cw.wallX) : 0;
  const compPx = delta * camera.scalePxPerM;

  ctx.save();
  // Fixed backing wall
  ctx.fillStyle = hc ? '#000000' : '#9B7D54';
  ctx.fillRect(wx + 24, wy - 95, 16, 190);
  // Compression spring behind bumper plate
  const plateX = wx - compPx;
  ctx.strokeStyle = delta > 0 ? colSakura : colTeal;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(wx + 24, wy);
  const coils = 5;
  for (let i = 1; i <= coils * 2 - 1; i++) {
    const t = i / (coils * 2);
    ctx.lineTo(wx + 24 - (wx + 24 - plateX) * t, wy + (i % 2 === 1 ? -14 : 14));
  }
  ctx.lineTo(plateX, wy);
  ctx.stroke();

  // Moving contact plate
  ctx.fillStyle = colGold;
  ctx.strokeStyle = colNavy;
  ctx.lineWidth = 1.6;
  ctx.fillRect(plateX - 4, wy - 44, 8, 88);
  ctx.strokeRect(plateX - 4, wy - 44, 8, 88);

  if (delta > 0) {
    ctx.fillStyle = colSakura;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(`δ = ${(delta * 1000).toFixed(2)} mm · F = ${(cw.stiffnessK * delta).toFixed(1)} N`, plateX - 110, wy - 56);
  }
  ctx.restore();
}

function drawBody(
  ctx: CanvasRenderingContext2D,
  b: Body,
  sp: Vec2,
  rPx: number,
  isSelected: boolean,
  assets: ShellAssets,
  hc: boolean,
  colNavy: string,
  colTeal: string,
  colGold: string,
  colCream: string,
  motionBlur: boolean,
): void {
  ctx.save();
  // Soft contact shadow (subtle, never distorts collider)
  if (!hc) {
    ctx.fillStyle = 'rgba(21, 40, 61, 0.14)';
    ctx.beginPath();
    if (b.kind === 'cart') {
      ctx.ellipse(sp.x, sp.y + rPx * 0.44, rPx * 0.94, Math.max(4, rPx * 0.12), 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(sp.x + 2, sp.y + 4, rPx * 0.98, rPx * 0.98, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // Optional slight motion blur ghost during playback only
  if (motionBlur && Math.hypot(b.velocity.x, b.velocity.y) > 0.5) {
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = colGold;
    const gx = sp.x - b.velocity.x * 2.2;
    const gy = sp.y + b.velocity.y * 2.2;
    ctx.beginPath();
    ctx.arc(gx, gy, Math.min(rPx, 24), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draw ImageGen visual shell strictly inside exact numerical collider bounds!
  if (b.kind === 'cart') {
    const halfW = rPx;
    const halfH = Math.max(15, rPx * 0.42);
    if (!hc && assets.cart) {
      ctx.drawImage(assets.cart, sp.x - halfW, sp.y - halfH, halfW * 2, halfH * 2);
      const tint = getMaterialTint(b.material);
      if (tint) {
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.roundRect(sp.x - halfW + 2, sp.y - halfH + 2, halfW * 2 - 4, halfH * 2 - 4, 6);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = colCream;
      ctx.beginPath();
      ctx.roundRect(sp.x - halfW, sp.y - halfH, halfW * 2, halfH * 2, 6);
      ctx.fill();
    }
    // Crisp collider outline with accessibility pattern
    ctx.strokeStyle = isSelected ? colTeal : colNavy;
    ctx.lineWidth = isSelected ? 3 : hc ? 2.5 : 1.5;
    ctx.setLineDash(getStrokeDash(b.pattern));
    ctx.beginPath();
    ctx.roundRect(sp.x - halfW, sp.y - halfH, halfW * 2, halfH * 2, 6);
    ctx.stroke();
    ctx.setLineDash([]);
    if (b.pattern === 'double') {
      ctx.lineWidth = 1.1;
      ctx.strokeRect(sp.x - halfW + 4, sp.y - halfH + 4, halfW * 2 - 8, halfH * 2 - 8);
    }
  } else {
    // Circular disk / puck / clay / cradle ball
    const shellImg =
      b.kind === 'clay' ? assets.clay : b.kind === 'cradle-ball' ? assets.cradle : assets.puck;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, rPx, 0, Math.PI * 2);
    ctx.clip();
    if (!hc && shellImg) {
      ctx.drawImage(shellImg, sp.x - rPx, sp.y - rPx, rPx * 2, rPx * 2);
      const tint = getMaterialTint(b.material);
      if (tint) {
        ctx.fillStyle = tint;
        ctx.fillRect(sp.x - rPx, sp.y - rPx, rPx * 2, rPx * 2);
      }
    } else {
      ctx.fillStyle = b.kind === 'clay' ? '#E8B7C8' : colCream;
      ctx.fillRect(sp.x - rPx, sp.y - rPx, rPx * 2, rPx * 2);
    }
    ctx.restore();

    // Exact numerical collider perimeter
    ctx.strokeStyle = isSelected ? colTeal : colNavy;
    ctx.lineWidth = isSelected ? 3.2 : hc ? 2.6 : 1.6;
    ctx.setLineDash(getStrokeDash(b.pattern));
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, rPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (b.pattern === 'double') {
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(4, rPx - 4), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Selection halo
  if (isSelected) {
    ctx.strokeStyle = colTeal;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, Math.max(rPx + 6, 20), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Label badge (A, B, C...) & mass readout
  if (rPx >= 11) {
    const badgeR = Math.min(13, Math.max(8, rPx * 0.36));
    ctx.fillStyle = colCream;
    ctx.strokeStyle = colNavy;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, badgeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = colNavy;
    ctx.font = `700 ${Math.max(9, Math.min(12, badgeR * 1.15))}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, sp.x, sp.y + 0.5);
  }

  if (rPx >= 18) {
    const yOff = b.kind === 'cart' ? -Math.max(15, rPx * 0.42) - 10 : -rPx - 9;
    ctx.fillStyle = colNavy;
    ctx.font = '600 10.5px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${b.mass.toFixed(b.mass < 1 ? 2 : 1)} kg`, sp.x, sp.y + yOff);
  }

  ctx.restore();
}

function drawScaleLegend(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: CameraState,
  overlays: OverlayFlags,
  colCream: string,
  colNavy: string,
  colTeal: string,
  colGold: string,
  colSakura: string,
): void {
  const barMeters = camera.scalePxPerM >= 350 ? 0.2 : camera.scalePxPerM >= 110 ? 1.0 : 2.0;
  const barPx = barMeters * camera.scalePxPerM;
  const x = 14;
  const y = height - 48;

  ctx.save();
  // Remove redundant ctx.fillStyle/strokeStyle/lineWidth before scale legend (moved inside guard)
  const chips: { text: string; color: string }[] = [];
  if (overlays.velocity) chips.push({ text: `→ v ${VECTOR_SCALES.velocityPxPerMs} px/(m/s)`, color: colTeal });
  if (overlays.momentum) chips.push({ text: `⇢ p ${VECTOR_SCALES.momentumPxPerKgms} px`, color: colNavy });
  if (overlays.impulse) chips.push({ text: `→ J ${VECTOR_SCALES.impulsePxPerNs} px`, color: colSakura });

  ctx.save();
  ctx.font = '600 10px system-ui, sans-serif';
  const chipWidths = chips.map((c) => ctx.measureText(c.text).width + 14);
  const totalChipsW = chipWidths.reduce((s, w) => s + w, 0);
  const boxW = Math.min(width - 170, Math.max(110, 28 + barPx + totalChipsW));

  if (y > 60 && boxW > 90) {
    ctx.fillStyle = 'rgba(255, 249, 240, 0.94)';
    ctx.strokeStyle = colGold;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, 34, 6);
    ctx.fill();
    ctx.stroke();

    // Scale bar
    ctx.strokeStyle = colNavy;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 22);
    ctx.lineTo(x + 10 + barPx, y + 22);
    ctx.moveTo(x + 10, y + 17);
    ctx.lineTo(x + 10, y + 27);
    ctx.moveTo(x + 10 + barPx, y + 17);
    ctx.lineTo(x + 10 + barPx, y + 27);
    ctx.stroke();
    ctx.fillStyle = colNavy;
    ctx.textAlign = 'center';
    ctx.fillText(`${barMeters} m`, x + 10 + barPx / 2, y + 12);

    // Vector scale notes (clipped safely inside boxW)
    ctx.textAlign = 'left';
    let tx = x + 22 + barPx;
    for (let i = 0; i < chips.length; i++) {
      if (tx + chipWidths[i] > x + boxW - 4) break;
      ctx.fillStyle = chips[i].color;
      ctx.fillText(chips[i].text, tx, y + 20);
      tx += chipWidths[i];
    }
  }

  // Silence unused colCream warning gracefully
  void colCream;
  ctx.restore();
}
