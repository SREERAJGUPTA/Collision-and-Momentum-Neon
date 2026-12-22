import { CameraState } from '../store/studioStore.ts';
import { Vec2 } from '../physics/engine.ts';

/**
 * Pure orthographic right-handed camera transforms (+x right, +y up).
 * Zero perspective distortion is ever applied to the measurement plane.
 */

export function worldToScreen(
  world: Vec2,
  cam: CameraState,
  viewportW: number,
  viewportH: number,
): Vec2 {
  return {
    x: viewportW * 0.5 + (world.x - cam.centerX) * cam.scalePxPerM,
    y: viewportH * 0.5 - (world.y - cam.centerY) * cam.scalePxPerM,
  };
}

export function screenToWorld(
  screen: Vec2,
  cam: CameraState,
  viewportW: number,
  viewportH: number,
): Vec2 {
  return {
    x: cam.centerX + (screen.x - viewportW * 0.5) / cam.scalePxPerM,
    y: cam.centerY - (screen.y - viewportH * 0.5) / cam.scalePxPerM,
  };
}

export function zoomCameraAtScreenPoint(
  cam: CameraState,
  screenPt: Vec2,
  zoomFactor: number,
  viewportW: number,
  viewportH: number,
): CameraState {
  const before = screenToWorld(screenPt, cam, viewportW, viewportH);
  const newScale = Math.max(18, Math.min(1800, cam.scalePxPerM * zoomFactor));
  const newCam: CameraState = { centerX: cam.centerX, centerY: cam.centerY, scalePxPerM: newScale };
  const after = screenToWorld(screenPt, newCam, viewportW, viewportH);
  return {
    centerX: cam.centerX + (before.x - after.x),
    centerY: cam.centerY + (before.y - after.y),
    scalePxPerM: newScale,
  };
}
