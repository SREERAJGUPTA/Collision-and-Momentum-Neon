import React, {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { HeaderBar } from './components/HeaderBar.tsx';
import { LabIndexModal } from './components/LabIndexModal.tsx';
import { MeasurementDock } from './components/MeasurementDock.tsx';
import { AccessibleObjectListModal, ObjectInspector } from './components/ObjectInspector.tsx';
import { PartsRail } from './components/PartsRail.tsx';
import { ReplayBar } from './components/ReplayBar.tsx';
import { INVESTIGATION_MAP } from './experiments/investigations.ts';
import {
  Body,
  Vec2,
  cloneSceneState,
  computeSystemMetrics,
  resolveObserverFrame,
} from './physics/engine.ts';
import { screenToWorld, worldToScreen, zoomCameraAtScreenPoint } from './renderer/camera.ts';
import { ShellAssets, loadShellAssets, renderStudioCanvas } from './renderer/canvasRenderer.ts';
import {
  createInitialStudioState,
  fitCameraToScene,
  getActiveBranch,
  studioReducer,
} from './store/studioStore.ts';
import { exportLabelledPngFromCanvas } from './utils/export.ts';

type DragMode =
  | null
  | { kind: 'pan'; startScreen: Vec2; startCam: { centerX: number; centerY: number; scalePxPerM: number } }
  | { kind: 'body'; bodyId: string; grabOffset: Vec2; origScene: ReturnType<typeof cloneSceneState> }
  | { kind: 'velocity'; bodyId: string; origScene: ReturnType<typeof cloneSceneState> };

export const App: React.FC = () => {
  const [state, dispatch] = useReducer(studioReducer, undefined, createInitialStudioState);
  const [showLabIndex, setShowLabIndex] = useState(false);
  const [showObjectList, setShowObjectList] = useState(false);
  const [predictionDismissed, setPredictionDismissed] = useState<Record<string, boolean>>({});
  const [placementGhost, setPlacementGhost] = useState<{ kind: 'cart' | 'puck' | 'clay' | 'wall'; pos: Vec2; legal: boolean; wallStart?: Vec2 | null } | null>(null);
  const [wallDraftStart, setWallDraftStart] = useState<Vec2 | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 900, height: 520 });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const dragRef = useRef<DragMode>(null);
  const spaceDownRef = useRef(false);
  const trailsRef = useRef<Record<string, Vec2[]>>({});
  const comTrailRef = useRef<Vec2[]>([]);
  const shellAssetsRef = useRef<ShellAssets>({ loaded: false });
  const perfStatsRef = useRef({ frames: 0, lastFrameMs: 0, frameTimes: [] as number[], lastRafTime: 0 });
  const seatAnimRef = useRef<{ bodyId: string; from: Vec2; to: Vec2; start: number } | null>(null);

  // Sync root theme & reduced-motion data attributes
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.setAttribute('data-reduced-motion', state.reducedMotion ? 'true' : 'false');
  }, [state.theme, state.reducedMotion]);

  // Load ImageGen visual shells once from local ./assets/shells/
  useEffect(() => {
    shellAssetsRef.current = loadShellAssets();
  }, []);

  // Reset trails when switching investigation or jumping to t = 0
  useEffect(() => {
    if (state.liveState.time <= 1e-6) {
      trailsRef.current = {};
      comTrailRef.current = [];
    }
  }, [state.activeInvestigationId, state.liveState.time, state.activeBranchId]);

  // Track canvas stage size via ResizeObserver
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 10 && height > 10) {
          setCanvasSize({ width: Math.floor(width), height: Math.floor(height) });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Auto-hide toast after 4.5 s
  useEffect(() => {
    if (!state.toast) return;
    const t = setTimeout(() => dispatch({ type: 'CLEAR_TOAST' }), 4500);
    return () => clearTimeout(t);
  }, [state.toast]);

  // Clear wall draft if placement tool changes
  useEffect(() => {
    if (state.activePlacementTool !== 'wall') setWallDraftStart(null);
    if (state.activePlacementTool === 'none') setPlacementGhost(null);
  }, [state.activePlacementTool]);

  const inv = INVESTIGATION_MAP[state.activeInvestigationId];

  const observerFrame = useMemo(
    () =>
      resolveObserverFrame(
        state.liveState,
        state.observerMode,
        state.customObserverVel,
        state.frozenComVel,
        state.observerT0,
      ),
    [state.liveState, state.observerMode, state.customObserverVel, state.frozenComVel, state.observerT0],
  );

  // Single unified requestAnimationFrame scheduler: physics step + render + perf stats
  useEffect(() => {
    let rafId = 0;
    const loop = (now: number) => {
      const perf = perfStatsRef.current;
      const prev = perf.lastRafTime || now;
      perf.lastRafTime = now;
      const rawDt = Math.max(0, (now - prev) / 1000);
      // Clamp wall-clock catch-up after backgrounding (max 50 ms)
      const clampedDt = Math.min(rawDt, 0.05);

      const cur = stateRef.current;
      if (cur.playing) {
        dispatch({ type: 'SIM_TICK', dt: clampedDt });
        // Record lightweight trails
        for (const b of cur.liveState.bodies) {
          if (!trailsRef.current[b.id]) trailsRef.current[b.id] = [];
          const arr = trailsRef.current[b.id];
          const last = arr[arr.length - 1];
          if (!last || Math.hypot(b.position.x - last.x, b.position.y - last.y) > 0.04) {
            arr.push({ x: b.position.x, y: b.position.y });
            if (arr.length > 60) arr.shift();
          }
        }
        const m = computeSystemMetrics(cur.liveState);
        if (m.comPosition) {
          const lastC = comTrailRef.current[comTrailRef.current.length - 1];
          if (!lastC || Math.hypot(m.comPosition.x - lastC.x, m.comPosition.y - lastC.y) > 0.03) {
            comTrailRef.current.push(m.comPosition);
            if (comTrailRef.current.length > 80) comTrailRef.current.shift();
          }
        }
      }

      // Render high-DPI canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvasSize.width;
        const h = canvasSize.height;
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          // Apply 120 ms gentle seating ease if active and reduced motion is off
          let renderState = cur.liveState;
          if (seatAnimRef.current && !cur.reducedMotion) {
            const sa = seatAnimRef.current;
            const p = Math.min(1, (now - sa.start) / 120);
            const eased = 1 - Math.pow(1 - p, 3);
            renderState = cloneSceneState(cur.liveState);
            const target = renderState.bodies.find((b) => b.id === sa.bodyId);
            if (target) {
              target.position.x = sa.from.x + (sa.to.x - sa.from.x) * eased;
              target.position.y = sa.from.y + (sa.to.y - sa.from.y) * eased;
            }
            if (p >= 1) seatAnimRef.current = null;
          }

          const activeB = getActiveBranch(cur);
          const obs = resolveObserverFrame(
            renderState,
            cur.observerMode,
            cur.customObserverVel,
            cur.frozenComVel,
            cur.observerT0,
          );
          const curInv = INVESTIGATION_MAP[cur.activeInvestigationId];
          renderStudioCanvas(ctx, {
            state: renderState,
            camera: cur.camera,
            overlays: cur.overlays,
            observerFrame: obs,
            selectedBodyIds: cur.selectedBodyIds,
            theme: cur.theme,
            viewMode: curInv?.viewMode ?? 'top',
            recentEvents: activeB.events,
            trails: trailsRef.current,
            comTrail: comTrailRef.current,
            shellAssets: shellAssetsRef.current,
            launcherMode: cur.launcherMode,
            placementGhost,
            width: w,
            height: h,
            motionBlur: cur.showTrailBlur && cur.playing && !cur.reducedMotion,
          });
        }
      }

      const frameMs = performance.now() - now;
      perf.lastFrameMs = frameMs;
      perf.frames += 1;
      perf.frameTimes.push(rawDt * 1000);
      if (perf.frameTimes.length > 180) perf.frameTimes.shift();

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [canvasSize, placementGhost]);

  // Expose read-only diagnostic hook for automated browser QA & performance verification
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__sakuraStudio = {
      getSnapshot: () => {
        const cur = stateRef.current;
        const b = getActiveBranch(cur);
        const perf = perfStatsRef.current;
        const avgMs = perf.frameTimes.length > 0
          ? perf.frameTimes.reduce((s, x) => s + x, 0) / perf.frameTimes.length
          : 16.7;
        return {
          investigationId: cur.activeInvestigationId,
          depth: cur.depth,
          model: cur.liveState.model,
          time: cur.liveState.time,
          playing: cur.playing,
          bodyCount: cur.liveState.bodies.length,
          eventCount: b.events.length,
          branchCount: cur.branches.length,
          activeBranchLabel: b.label,
          bodies: cur.liveState.bodies.map((body) => ({
            id: body.id,
            label: body.label,
            x: body.position.x,
            y: body.position.y,
            vx: body.velocity.x,
            vy: body.velocity.y,
            e: body.restitution,
            m: body.mass,
          })),
          camera: cur.camera,
          metrics: computeSystemMetrics(cur.liveState),
          peakCollisionsInStep: cur.liveState.peakCollisionsInStep ?? 0,
          fpsEstimate: Math.min(144, avgMs > 0 ? 1000 / avgMs : 60),
          lastFrameMs: perf.lastFrameMs,
        };
      },
    };
  }, []);

  // Global keyboard shortcuts (Escape cancel, Space play/pause, Ctrl+Z/Y, Delete, Arrow nudge)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        if (dragRef.current && (dragRef.current.kind === 'body' || dragRef.current.kind === 'velocity')) {
          const orig = dragRef.current.origScene;
          dragRef.current = null;
          dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: orig, note: 'Cancelled drag', recordUndo: false });
          dispatch({ type: 'SHOW_TOAST', message: 'Drag cancelled — prior coordinates restored.', severity: 'info' });
          return;
        }
        if (stateRef.current.activePlacementTool !== 'none') {
          dispatch({ type: 'SET_PLACEMENT_TOOL', tool: 'none' });
          return;
        }
        if (stateRef.current.immersive) {
          dispatch({ type: 'SET_IMMERSIVE', immersive: false });
          return;
        }
        if (showLabIndex) {
          setShowLabIndex(false);
          return;
        }
        if (stateRef.current.inspectedBodyId) {
          dispatch({ type: 'INSPECT_BODY', bodyId: null });
          return;
        }
      }

      if (isInput) return;

      if (e.code === 'Space') {
        spaceDownRef.current = true;
        if (!e.repeat) {
          e.preventDefault();
          dispatch({ type: 'SET_PLAYING', playing: !stateRef.current.playing });
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? 'REDO' : 'UNDO' });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        dispatch({ type: 'REDO' });
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (stateRef.current.selectedBodyIds.length > 0) {
          dispatch({ type: 'DELETE_SELECTED' });
        }
      } else if (e.key === 'Enter' && stateRef.current.selectedBodyIds.length === 1) {
        dispatch({ type: 'INSPECT_BODY', bodyId: stateRef.current.selectedBodyIds[0] });
      } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && stateRef.current.selectedBodyIds.length === 1) {
        e.preventDefault();
        const cur = stateRef.current;
        const id = cur.selectedBodyIds[0];
        const next = cloneSceneState(cur.liveState);
        const body = next.bodies.find((b) => b.id === id);
        if (!body || body.locked) return;
        const step = e.shiftKey ? 0.5 : 0.1;
        if (e.key === 'ArrowLeft') body.position.x -= step;
        if (e.key === 'ArrowRight') body.position.x += step;
        if (e.key === 'ArrowUp' && next.model === 'rigid-2d') body.position.y += step;
        if (e.key === 'ArrowDown' && next.model === 'rigid-2d') body.position.y -= step;
        dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `Moved ${body.label}` });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDownRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [showLabIndex]);

  const snap = useCallback((v: number) => (stateRef.current.overlays.gridSnap ? Math.round(v * 10) / 10 : v), []);

  const isLegalPlacement = useCallback((pos: Vec2, radius: number, ignoreId?: string): boolean => {
    const s = stateRef.current.liveState;
    const is1D = s.model === 'rigid-1d' || s.model === 'sticky-1d' || s.model === 'recoil' || s.model === 'spring';
    for (const b of s.bodies) {
      if (b.id === ignoreId) continue;
      const dist = is1D
        ? Math.abs(b.position.x - pos.x)
        : Math.hypot(b.position.x - pos.x, b.position.y - pos.y);
      if (dist < b.radius + radius - 1e-4) return false;
    }
    return true;
  }, []);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>): Vec2 => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const sp = getLocalPoint(e);
    const cur = stateRef.current;
    const world = screenToWorld(sp, cur.camera, canvasSize.width, canvasSize.height);
    const is1D = cur.liveState.model === 'rigid-1d' || cur.liveState.model === 'sticky-1d' || cur.liveState.model === 'recoil' || cur.liveState.model === 'spring';

    // Handle active placement tool (tray stays OPEN so learners can place 6+ bodies rapidly!)
    if (cur.activePlacementTool !== 'none') {
      if (cur.activePlacementTool === 'wall') {
        if (!wallDraftStart) {
          setWallDraftStart({ x: snap(world.x), y: snap(world.y) });
        } else {
          dispatch({
            type: 'ADD_WALL',
            wall: {
              id: `w-${Date.now().toString(36)}`,
              label: `Wall ${cur.liveState.walls.length + 1}`,
              x1: wallDraftStart.x,
              y1: wallDraftStart.y,
              x2: snap(world.x),
              y2: snap(world.y),
              infinite: false,
              restitution: 0.9,
              locked: false,
            },
          });
          setWallDraftStart(null);
        }
        return;
      }

      const kind = cur.activePlacementTool;
      const radius = kind === 'cart' ? 0.22 : 0.2;
      const pos: Vec2 = { x: snap(world.x), y: is1D ? 0 : snap(world.y) };
      if (!isLegalPlacement(pos, radius)) {
        dispatch({ type: 'SHOW_TOAST', message: 'Cannot place overlapping bodies. Choose an open spot.', severity: 'warning' });
        return;
      }
      const idx = cur.liveState.bodies.length;
      const label = idx < 26 ? String.fromCharCode(65 + idx) : `${idx + 1}`;
      const newBody: Body = {
        id: `b-${Date.now().toString(36)}-${idx}`,
        label,
        kind,
        mass: 1.5,
        radius,
        position: pos,
        velocity: { x: 0, y: 0 },
        restitution: 1,
        material: kind === 'clay' ? 'sakura-clay' : kind === 'cart' ? 'ivory-enamel' : 'ceramic',
        pattern: (['solid', 'dashed', 'dotted', 'double'] as const)[idx % 4],
        locked: false,
      };
      dispatch({ type: 'ADD_BODY', body: newBody });
      return;
    }

    canvas.setPointerCapture?.(e.pointerId);

    // Space-drag pans immediately
    if (spaceDownRef.current || e.button === 1) {
      dragRef.current = { kind: 'pan', startScreen: sp, startCam: { ...cur.camera } };
      return;
    }

    // Check selected body's velocity handle first
    if (!cur.playing) {
      for (const selId of cur.selectedBodyIds) {
        const b = cur.liveState.bodies.find((x) => x.id === selId);
        if (!b || b.locked || cur.teacher.lockedVariable === 'velocity') continue;
        const bSp = worldToScreen(b.position, cur.camera, canvasSize.width, canvasSize.height);
        const sign = cur.launcherMode ? -1 : 1;
        const hx = bSp.x + sign * b.velocity.x * 28;
        const hy = bSp.y - sign * b.velocity.y * 28;
        if (Math.hypot(sp.x - hx, sp.y - hy) <= 15) {
          dragRef.current = { kind: 'velocity', bodyId: b.id, origScene: cloneSceneState(cur.liveState) };
          return;
        }
      }
    }

    // Check body hit test
    const hitBody = [...cur.liveState.bodies].reverse().find((b) => {
      const bSp = worldToScreen(b.position, cur.camera, canvasSize.width, canvasSize.height);
      const rPx = Math.max(16, b.radius * cur.camera.scalePxPerM);
      if (b.kind === 'cart') {
        const halfH = Math.max(18, rPx * 0.48);
        return Math.abs(sp.x - bSp.x) <= rPx && Math.abs(sp.y - bSp.y) <= halfH;
      }
      return Math.hypot(sp.x - bSp.x, sp.y - bSp.y) <= rPx;
    });

    if (hitBody) {
      dispatch({ type: 'SELECT_BODY', bodyId: hitBody.id, additive: e.shiftKey });
      if (!hitBody.locked && cur.liveState.model !== 'cradle' && cur.liveState.model !== 'compliant-wall') {
        if (cur.playing) dispatch({ type: 'SET_PLAYING', playing: false });
        dragRef.current = {
          kind: 'body',
          bodyId: hitBody.id,
          grabOffset: { x: hitBody.position.x - world.x, y: hitBody.position.y - world.y },
          origScene: cloneSceneState(cur.liveState),
        };
      }
      return;
    }

    // Empty space: deselect and pan camera (infinite workbench!)
    dispatch({ type: 'SELECT_BODY', bodyId: null });
    dragRef.current = { kind: 'pan', startScreen: sp, startCam: { ...cur.camera } };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sp = getLocalPoint(e);
    const cur = stateRef.current;
    const world = screenToWorld(sp, cur.camera, canvasSize.width, canvasSize.height);
    const is1D = cur.liveState.model === 'rigid-1d' || cur.liveState.model === 'sticky-1d' || cur.liveState.model === 'recoil' || cur.liveState.model === 'spring';

    if (cur.activePlacementTool !== 'none') {
      const r = cur.activePlacementTool === 'cart' ? 0.22 : 0.2;
      const pos = { x: snap(world.x), y: is1D ? 0 : snap(world.y) };
      setPlacementGhost({
        kind: cur.activePlacementTool,
        pos,
        legal: cur.activePlacementTool === 'wall' ? true : isLegalPlacement(pos, r),
        wallStart: wallDraftStart,
      });
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;

    if (drag.kind === 'pan') {
      const dx = (sp.x - drag.startScreen.x) / drag.startCam.scalePxPerM;
      const dy = (sp.y - drag.startScreen.y) / drag.startCam.scalePxPerM;
      dispatch({
        type: 'SET_CAMERA',
        camera: {
          centerX: drag.startCam.centerX - dx,
          centerY: drag.startCam.centerY + dy,
          scalePxPerM: drag.startCam.scalePxPerM,
        },
      });
    } else if (drag.kind === 'body') {
      const next = cloneSceneState(cur.liveState);
      const b = next.bodies.find((x) => x.id === drag.bodyId);
      if (!b) return;
      const targetPos = {
        x: snap(world.x + drag.grabOffset.x),
        y: is1D ? 0 : snap(world.y + drag.grabOffset.y),
      };
      if (isLegalPlacement(targetPos, b.radius, b.id)) {
        b.position = targetPos;
        dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `Dragged ${b.label}`, recordUndo: false });
      }
    } else if (drag.kind === 'velocity') {
      const next = cloneSceneState(cur.liveState);
      const b = next.bodies.find((x) => x.id === drag.bodyId);
      if (!b) return;
      const bSp = worldToScreen(b.position, cur.camera, canvasSize.width, canvasSize.height);
      const sign = cur.launcherMode ? -1 : 1;
      const vx = Math.max(-20, Math.min(20, (sign * (sp.x - bSp.x)) / 28));
      const vy = is1D ? 0 : Math.max(-20, Math.min(20, (-sign * (sp.y - bSp.y)) / 28));
      b.velocity = { x: Math.round(vx * 10) / 10, y: Math.round(vy * 10) / 10 };
      dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `Set v_${b.label}`, recordUndo: false });
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.kind === 'body') {
      const b = stateRef.current.liveState.bodies.find((x) => x.id === drag.bodyId);
      if (b) {
        seatAnimRef.current = { bodyId: b.id, from: { x: b.position.x, y: b.position.y + 0.02 }, to: { ...b.position }, start: performance.now() };
      }
    }
    dragRef.current = null;
  };

  const handlePointerCancel = () => {
    const drag = dragRef.current;
    if (drag && (drag.kind === 'body' || drag.kind === 'velocity')) {
      dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: drag.origScene, note: 'Pointer cancelled', recordUndo: false });
    }
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    dispatch({
      type: 'SET_CAMERA',
      camera: zoomCameraAtScreenPoint(stateRef.current.camera, pt, factor, canvasSize.width, canvasSize.height),
    });
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sp = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const hitBody = [...state.liveState.bodies].reverse().find((b) => {
      const bSp = worldToScreen(b.position, state.camera, canvasSize.width, canvasSize.height);
      const rPx = Math.max(16, b.radius * state.camera.scalePxPerM);
      return Math.hypot(sp.x - bSp.x, sp.y - bSp.y) <= rPx;
    });
    if (hitBody) dispatch({ type: 'INSPECT_BODY', bodyId: hitBody.id });
  };

  const handleFitAll = () => {
    dispatch({ type: 'SET_CAMERA', camera: fitCameraToScene(state.liveState, canvasSize.width, canvasSize.height) });
  };

  const handleResetOfflineCache = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
      dispatch({ type: 'SHOW_TOAST', message: 'Offline cache refreshed. Saved scenes kept.', severity: 'info' });
    } catch {
      dispatch({ type: 'SHOW_TOAST', message: 'Could not refresh offline cache in this context.', severity: 'warning' });
    }
  };

  const inspectedBody = state.inspectedBodyId
    ? state.liveState.bodies.find((b) => b.id === state.inspectedBodyId) ?? null
    : null;

  const predAnswer = state.predictionSubmitted[state.activeInvestigationId];
  const showPredBanner = inv && state.depth === 'explore' && !state.immersive && !predictionDismissed[inv.id];

  return (
    <div className={`studio-shell ${state.immersive ? 'immersive' : ''}`} data-testid="studio-shell">
      {/* Subtle decorative petals outside window (removed in reduced motion & greyscale) */}
      {!state.reducedMotion && state.theme === 'standard' && (
        <div className="petal-layer" aria-hidden="true">
          <div className="petal" />
          <div className="petal" />
          <div className="petal" />
        </div>
      )}

      {!state.immersive && (
        <HeaderBar
          state={state}
          dispatch={dispatch}
          onOpenLabIndex={() => setShowLabIndex(true)}
          onResetOfflineCache={handleResetOfflineCache}
        />
      )}

      <main className={`workspace-body ${state.immersive ? 'immersive-body' : !state.dockOpen ? 'no-dock' : ''}`}>
        {!state.immersive && (
          <PartsRail
            state={state}
            dispatch={dispatch}
            onOpenObjectList={() => setShowObjectList(true)}
          />
        )}

        <section
          ref={stageRef}
          className="stage-container"
          aria-label={`Interactive simulation bench: ${state.liveState.title}`}
        >
          <canvas
            ref={canvasRef}
            className={`stage-canvas ${state.activePlacementTool !== 'none' ? 'placing' : ''}`}
            data-testid="sim-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onLostPointerCapture={handlePointerCancel}
            onWheel={handleWheel}
            onDoubleClick={handleDoubleClick}
          />

          {/* Top Floating Prediction Prompt & Presets */}
          {!state.immersive && (
            <div className="stage-top-overlay">
              {showPredBanner ? (
                <div className="prediction-banner" data-testid="prediction-banner">
                  <div className="prediction-banner-head">
                    <span className="prediction-eyebrow">Predict · Lab {inv.number}</span>
                    <button
                      type="button"
                      className="btn btn-compact"
                      style={{ minHeight: 24, minWidth: 24, padding: '0 6px', fontSize: 12 }}
                      onClick={() => setPredictionDismissed({ ...predictionDismissed, [inv.id]: true })}
                      aria-label="Minimize prediction prompt"
                    >
                      ×
                    </button>
                  </div>
                  <p className="prediction-question">{inv.predictionQuestion}</p>
                  <div className="prediction-options">
                    {inv.predictionOptions.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className={`pred-chip ${predAnswer === idx ? 'selected' : ''}`}
                        onClick={() => dispatch({ type: 'SUBMIT_PREDICTION', investigationId: inv.id, optionIndex: idx })}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {predAnswer !== undefined && !state.teacher.hideSolutions && (
                    <div style={{ marginTop: 6, fontSize: 12, color: predAnswer === inv.predictionAnswerIndex ? 'var(--teal)' : 'var(--navy)' }}>
                      <strong>{predAnswer === inv.predictionAnswerIndex ? 'Nice prediction! ' : 'Try running Play to check: '}</strong>
                      {inv.predictionExplanation}
                    </div>
                  )}
                  {inv.presets.length > 1 && (
                    <div className="preset-strip">
                      {inv.presets.slice(0, 4).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="btn btn-compact"
                          style={{ minHeight: 28, fontSize: 11, padding: '0 7px' }}
                          onClick={() =>
                            dispatch({
                              type: 'LOAD_INVESTIGATION',
                              investigationId: inv.id,
                              scene: p.build(),
                              label: p.label,
                              preserveDepth: true,
                            })
                          }
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="model-badge">{inv?.modelLabel ?? state.liveState.model}</div>
              )}

              <div className="stage-pill-group">
                {inv && (
                  <span className={`badge ${inv.syllabusTag === 'JEE 2026 Core' ? 'badge-teal' : 'badge-gold'}`}>
                    {inv.syllabusTag}
                  </span>
                )}
                {state.activePlacementTool !== 'none' && (
                  <span className="badge badge-sakura">
                    Placing {state.activePlacementTool} — tap canvas (Esc to stop)
                  </span>
                )}
                {state.liveState.lastSolverMode === 'contact-island' && (
                  <span className="badge badge-gold">Island Solver</span>
                )}
              </div>
            </div>
          )}

          {/* Deliberate Object Inspector (opens only on double-click / Enter / Inspect button) */}
          {inspectedBody && !state.immersive && (
            <ObjectInspector
              body={inspectedBody}
              state={state}
              dispatch={dispatch}
              onClose={() => dispatch({ type: 'INSPECT_BODY', bodyId: null })}
            />
          )}

          {/* Camera Zoom & Fit Bar */}
          <div className="camera-bar">
            <button
              type="button"
              className="btn btn-compact"
              onClick={handleFitAll}
              title="Fit all bodies in view"
              data-testid="btn-fit-all"
            >
              Fit All
            </button>
            <button
              type="button"
              className="btn btn-compact"
              onClick={() =>
                dispatch({
                  type: 'SET_CAMERA',
                  camera: zoomCameraAtScreenPoint(state.camera, { x: canvasSize.width / 2, y: canvasSize.height / 2 }, 1.25, canvasSize.width, canvasSize.height),
                })
              }
              aria-label="Zoom in"
            >
              +
            </button>
            <button
              type="button"
              className="btn btn-compact"
              onClick={() =>
                dispatch({
                  type: 'SET_CAMERA',
                  camera: zoomCameraAtScreenPoint(state.camera, { x: canvasSize.width / 2, y: canvasSize.height / 2 }, 0.8, canvasSize.width, canvasSize.height),
                })
              }
              aria-label="Zoom out"
            >
              −
            </button>
          </div>
        </section>

        {!state.immersive && state.dockOpen && (
          <MeasurementDock
            state={state}
            dispatch={dispatch}
            onExportPng={() => {
              if (canvasRef.current) {
                exportLabelledPngFromCanvas(canvasRef.current, state.liveState, observerFrame);
              }
            }}
          />
        )}
      </main>

      {!state.immersive && <ReplayBar state={state} dispatch={dispatch} />}

      {state.immersive && (
        <button
          type="button"
          className="btn immersive-exit-pill"
          data-testid="btn-exit-immersive"
          onClick={() => dispatch({ type: 'SET_IMMERSIVE', immersive: false })}
        >
          Exit Immersive (Esc)
        </button>
      )}

      {showLabIndex && (
        <LabIndexModal
          activeInvestigationId={state.activeInvestigationId}
          dispatch={dispatch}
          onClose={() => setShowLabIndex(false)}
        />
      )}

      {showObjectList && (
        <AccessibleObjectListModal
          state={state}
          dispatch={dispatch}
          onClose={() => setShowObjectList(false)}
        />
      )}

      {state.toast && (
        <div className={`toast-banner ${state.toast.severity}`} role="status" data-testid="toast-banner">
          <span>{state.toast.message}</span>
          <button
            type="button"
            className="btn btn-compact"
            style={{ background: 'transparent', color: '#FFF9F0', borderColor: 'rgba(255,255,255,0.4)', minHeight: 28, minWidth: 28, padding: 0 }}
            onClick={() => dispatch({ type: 'CLEAR_TOAST' })}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      {/* Polite on-demand live region (never spams every frame!) */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {state.announcement}
      </div>
    </div>
  );
};

export default App;
