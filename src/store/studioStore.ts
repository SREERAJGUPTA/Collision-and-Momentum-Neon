import {
  Body,
  CollisionEvent,
  ObserverFrame,
  SceneState,
  Vec2,
  Wall,
  cloneSceneState,
  computeSystemMetrics,
  createEnergyBaseline,
  stepSimulation,
  validateSceneState,
} from '../physics/engine.ts';
import {
  TrialBranch,
  createBranch,
  forkBranchAt,
  reconstructStateAt,
  recordStepIntoBranch,
} from './history.ts';
import { INVESTIGATION_MAP, buildBlankSandbox } from '../experiments/investigations.ts';

/**
 * Deterministic Studio Store (Pages 2, 4, 8, 19).
 *
 * Enforces:
 *  - Single validated command path for every scene edit.
 *  - Undo/Redo strictly separate from timeline playback scrubbing.
 *  - Camera changes NEVER push physics edits.
 *  - Explore/Measure/Explain switches preserve live state, time, signed velocities & history.
 *  - Versioned localStorage persistence (`sakura-cms-v1`) retained across offline SW updates.
 */

export type DepthLevel = 'explore' | 'measure' | 'explain';
export type VisualTheme = 'standard' | 'high-contrast' | 'greyscale';
export type DockTab = 'readouts' | 'events' | 'graphs' | 'notebook' | 'learn';
export type UnitDisplay = 'SI' | 'cm-g';

export interface CameraState {
  centerX: number;
  centerY: number;
  scalePxPerM: number;
}

export interface OverlayFlags {
  velocity: boolean;
  momentum: boolean;
  acceleration: boolean;
  com: boolean;
  arithmeticMean: boolean;
  trails: boolean;
  normal: boolean;
  impulse: boolean;
  externalForce: boolean;
  ghostContact: boolean;
  gridSnap: boolean;
}

export interface PinnedTrial {
  id: string;
  label: string;
  savedAt: number;
  investigationId: string;
  scene: SceneState;
  summary: {
    duration: number;
    eventCount: number;
    finalPx: number;
    finalPy: number;
    finalK: number;
    dissipated: number;
  };
}

export interface TeacherConfig {
  hideSolutions: boolean;
  lockedVariable: 'none' | 'mass' | 'velocity' | 'restitution';
}

export interface StudioState {
  activeInvestigationId: string;
  depth: DepthLevel;
  dockTab: DockTab;
  dockOpen: boolean;
  immersive: boolean;
  theme: VisualTheme;
  reducedMotion: boolean;
  units: UnitDisplay;
  playbackRate: number; // 0.05..4
  playing: boolean;
  scrubTime: number;
  discontinuitySide: 'before' | 'after';
  liveState: SceneState;
  branches: TrialBranch[];
  activeBranchId: string;
  compareBranchId: string | null;
  /** Undo/Redo stacks contain editing snapshots only (separate from playback timeline!) */
  undoStack: SceneState[];
  redoStack: SceneState[];
  selectedBodyIds: string[];
  inspectedBodyId: string | null;
  selectedWallId: string | null;
  activePlacementTool: 'none' | 'cart' | 'puck' | 'clay' | 'wall';
  camera: CameraState;
  overlays: OverlayFlags;
  observerMode: ObserverFrame['mode'];
  customObserverVel: Vec2;
  frozenComVel: Vec2 | null;
  observerT0: number;
  teacher: TeacherConfig;
  pinnedTrials: PinnedTrial[];
  savedChallengeResults: Record<string, boolean>;
  predictionSubmitted: Record<string, number>;
  toast: { message: string; severity: 'info' | 'warning' | 'error'; id: number } | null;
  announcement: string;
  launcherMode: boolean;
  graphTab: 'momentum' | 'energy' | 'com' | 'force' | 'sweep';
  showTrailBlur: boolean;
}

const STORAGE_KEY = 'sakura-cms-v1';
let toastSeq = 0;
let branchSeq = 1;

function loadPersisted(): Partial<Pick<StudioState, 'pinnedTrials' | 'savedChallengeResults' | 'theme' | 'reducedMotion'>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return {
      pinnedTrials: Array.isArray(parsed.pinnedTrials) ? parsed.pinnedTrials : [],
      savedChallengeResults: parsed.savedChallengeResults && typeof parsed.savedChallengeResults === 'object' ? parsed.savedChallengeResults : {},
      theme: parsed.theme === 'high-contrast' || parsed.theme === 'greyscale' ? parsed.theme : 'standard',
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return {};
  }
}

export function persistStudioState(state: StudioState): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        pinnedTrials: state.pinnedTrials.slice(0, 24),
        savedChallengeResults: state.savedChallengeResults,
        theme: state.theme,
        reducedMotion: state.reducedMotion,
      }),
    );
  } catch {
    // quota or private browsing
  }
}

export function createInitialStudioState(): StudioState {
  const openingInv = INVESTIGATION_MAP['exp-01'];
  const openingScene = openingInv.buildOpening();
  const rootBranch = createBranch('branch-1', 'Trial 1 (e = 1)', openingScene);
  const persisted = loadPersisted();

  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    activeInvestigationId: openingInv.id,
    depth: 'explore',
    dockTab: 'readouts',
    dockOpen: false,
    immersive: false,
    theme: persisted.theme ?? 'standard',
    reducedMotion: persisted.reducedMotion ?? prefersReduced,
    units: 'SI',
    playbackRate: 1,
    playing: false,
    scrubTime: 0,
    discontinuitySide: 'after',
    liveState: cloneSceneState(openingScene),
    branches: [rootBranch],
    activeBranchId: rootBranch.id,
    compareBranchId: null,
    undoStack: [],
    redoStack: [],
    selectedBodyIds: [],
    inspectedBodyId: null,
    selectedWallId: null,
    activePlacementTool: 'none',
    camera: { ...openingInv.defaultCamera },
    overlays: {
      ...openingInv.defaultOverlays,
      acceleration: false,
      externalForce: false,
      gridSnap: false,
    },
    observerMode: 'lab',
    customObserverVel: { x: 0, y: 0 },
    frozenComVel: null,
    observerT0: 0,
    teacher: { hideSolutions: false, lockedVariable: 'none' },
    pinnedTrials: persisted.pinnedTrials ?? [],
    savedChallengeResults: persisted.savedChallengeResults ?? {},
    predictionSubmitted: {},
    toast: null,
    announcement: '',
    launcherMode: false,
    graphTab: openingInv.defaultGraphTab,
    showTrailBlur: false,
  };
}

export function getActiveBranch(state: StudioState): TrialBranch {
  return state.branches.find((b) => b.id === state.activeBranchId) ?? state.branches[0];
}

export function fitCameraToScene(scene: SceneState, widthPx: number, heightPx: number): CameraState {
  if (scene.bodies.length === 0 && scene.walls.length === 0) {
    return { centerX: 0, centerY: 0, scalePxPerM: 160 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const b of scene.bodies) {
    minX = Math.min(minX, b.position.x - b.radius);
    maxX = Math.max(maxX, b.position.x + b.radius);
    minY = Math.min(minY, b.position.y - b.radius);
    maxY = Math.max(maxY, b.position.y + b.radius);
  }
  for (const w of scene.walls) {
    if (!w.infinite) {
      minX = Math.min(minX, w.x1, w.x2);
      maxX = Math.max(maxX, w.x1, w.x2);
      minY = Math.min(minY, w.y1, w.y2);
      maxY = Math.max(maxY, w.y1, w.y2);
    }
  }
  if (!Number.isFinite(minX)) return { centerX: 0, centerY: 0, scalePxPerM: 160 };
  const spanX = Math.max(1.2, (maxX - minX) * 1.45);
  const spanY = Math.max(0.8, (maxY - minY) * 1.65);
  const scale = Math.max(24, Math.min(900, Math.min((widthPx - 120) / spanX, (heightPx - 140) / spanY)));
  return {
    centerX: 0.5 * (minX + maxX),
    centerY: 0.5 * (minY + maxY),
    scalePxPerM: scale,
  };
}

export type StudioAction =
  | { type: 'LOAD_INVESTIGATION'; investigationId: string; scene?: SceneState; label?: string; preserveDepth?: boolean }
  | { type: 'LOAD_BLANK_SANDBOX' }
  | { type: 'SET_DEPTH'; depth: DepthLevel }
  | { type: 'SET_DOCK_TAB'; tab: DockTab }
  | { type: 'SET_DOCK_OPEN'; open: boolean }
  | { type: 'SET_IMMERSIVE'; immersive: boolean }
  | { type: 'SET_THEME'; theme: VisualTheme }
  | { type: 'SET_REDUCED_MOTION'; reduced: boolean }
  | { type: 'SET_UNITS'; units: UnitDisplay }
  | { type: 'SET_PLAYING'; playing: boolean }
  | { type: 'SET_PLAYBACK_RATE'; rate: number }
  | { type: 'SIM_TICK'; dt: number }
  | { type: 'STEP_ONCE'; dt: number }
  | { type: 'SCRUB_TO'; time: number; side?: 'before' | 'after' }
  | { type: 'SET_DISCONTINUITY_SIDE'; side: 'before' | 'after' }
  | { type: 'JUMP_START' }
  | { type: 'JUMP_EVENT'; direction: 'prev' | 'next' }
  | { type: 'RESET_TRIAL' }
  | { type: 'SELECT_BODY'; bodyId: string | null; additive?: boolean }
  | { type: 'INSPECT_BODY'; bodyId: string | null }
  | { type: 'SET_PLACEMENT_TOOL'; tool: StudioState['activePlacementTool'] }
  | { type: 'APPLY_SCENE_EDIT'; nextScene: SceneState; note: string; recordUndo?: boolean }
  | { type: 'ADD_BODY'; body: Body }
  | { type: 'ADD_WALL'; wall: Wall }
  | { type: 'DELETE_SELECTED' }
  | { type: 'DUPLICATE_SELECTED' }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'SET_CAMERA'; camera: CameraState }
  | { type: 'TOGGLE_OVERLAY'; key: keyof OverlayFlags }
  | { type: 'SET_OBSERVER_FRAME'; mode: ObserverFrame['mode']; customVelocity?: Vec2 }
  | { type: 'SET_TEACHER'; patch: Partial<TeacherConfig> }
  | { type: 'SET_LAUNCHER_MODE'; enabled: boolean }
  | { type: 'SET_GRAPH_TAB'; tab: StudioState['graphTab'] }
  | { type: 'TOGGLE_TRAIL_BLUR' }
  | { type: 'SELECT_BRANCH'; branchId: string }
  | { type: 'SET_COMPARE_BRANCH'; branchId: string | null }
  | { type: 'PIN_CURRENT_TRIAL'; label?: string }
  | { type: 'DELETE_PINNED_TRIAL'; id: string }
  | { type: 'LOAD_PINNED_TRIAL'; id: string }
  | { type: 'SUBMIT_PREDICTION'; investigationId: string; optionIndex: number }
  | { type: 'MARK_CHALLENGE'; challengeId: string; passed: boolean }
  | { type: 'IMPORT_SCENE_JSON'; rawJson: string }
  | { type: 'CLEAR_TOAST' }
  | { type: 'SHOW_TOAST'; message: string; severity: 'info' | 'warning' | 'error' }
  | { type: 'ANNOUNCE'; message: string };

function withToast(state: StudioState, message: string, severity: 'info' | 'warning' | 'error'): StudioState {
  toastSeq += 1;
  return { ...state, toast: { message, severity, id: toastSeq } };
}

function commitEdit(
  state: StudioState,
  nextSceneRaw: SceneState,
  note: string,
  recordUndo = true,
): StudioState {
  const nextScene = cloneSceneState(nextSceneRaw);
  const validation = validateSceneState(nextScene, {
    allowOverlap: nextScene.model === 'cradle' || nextScene.model === 'spring' || nextScene.model === 'compliant-wall',
  });
  if (!validation.valid) {
    const first = validation.issues[0];
    return withToast(state, `${first.message} ${first.suggestion}`, 'error');
  }

  const activeBranch = getActiveBranch(state);
  const inPast = state.scrubTime > activeBranch.initialSnapshot.time + 1e-6 || activeBranch.events.length > 0;
  const undoStack = recordUndo
    ? [...state.undoStack.slice(-49), cloneSceneState(state.liveState)]
    : state.undoStack;
  const redoStack = recordUndo ? [] : state.redoStack;

  // If editing mid-run or in the past, pause and fork a labelled branch (preserving original for Compare!)
  if (inPast) {
    branchSeq += 1;
    const newId = `branch-${branchSeq}`;
    const label = `Branch ${branchSeq} (${note})`;
    const forked = forkBranchAt(activeBranch, newId, state.scrubTime, nextScene, label, note);
    const branches = [...state.branches.slice(-7), forked];
    return withToast(
      {
        ...state,
        playing: false,
        liveState: cloneSceneState(forked.latestState),
        branches,
        activeBranchId: forked.id,
        compareBranchId: state.compareBranchId ?? activeBranch.id,
        undoStack,
        redoStack,
        frozenComVel: computeSystemMetrics(forked.latestState).comVelocity,
        observerT0: forked.latestState.time,
      },
      `Forked ${label} — original trial kept for comparison.`,
      'info',
    );
  }

  // At t = 0 setup: update active branch cleanly with fresh baseline
  nextScene.baseline = createEnergyBaseline(nextScene, note);
  nextScene.dissipatedEnergy = 0;
  nextScene.externalWork = 0;
  nextScene.externalImpulse = { x: 0, y: 0 };
  const fresh = createBranch(activeBranch.id, activeBranch.label, nextScene);
  return {
    ...state,
    playing: false,
    liveState: cloneSceneState(nextScene),
    branches: state.branches.map((b) => (b.id === fresh.id ? fresh : b)),
    undoStack,
    redoStack,
    frozenComVel: computeSystemMetrics(nextScene).comVelocity,
    observerT0: nextScene.time,
  };
}

export function studioReducer(state: StudioState, action: StudioAction): StudioState {
  switch (action.type) {
    case 'LOAD_INVESTIGATION': {
      const inv = INVESTIGATION_MAP[action.investigationId];
      if (!inv) return state;
      const scene = cloneSceneState(action.scene ?? inv.buildOpening());
      branchSeq += 1;
      const root = createBranch(`branch-${branchSeq}`, action.label ?? 'Trial 1', scene);
      return {
        ...state,
        activeInvestigationId: inv.id,
        playing: false,
        scrubTime: scene.time,
        discontinuitySide: 'after',
        liveState: cloneSceneState(scene),
        branches: [root],
        activeBranchId: root.id,
        compareBranchId: null,
        undoStack: [],
        redoStack: [],
        selectedBodyIds: [],
        inspectedBodyId: null,
        selectedWallId: null,
        activePlacementTool: 'none',
        camera: { ...inv.defaultCamera },
        overlays: {
          ...inv.defaultOverlays,
          acceleration: false,
          externalForce: false,
          gridSnap: state.overlays.gridSnap,
        },
        observerMode: 'lab',
        frozenComVel: computeSystemMetrics(scene).comVelocity,
        observerT0: scene.time,
        graphTab: inv.defaultGraphTab,
        dockOpen: action.preserveDepth ? state.dockOpen : state.depth !== 'explore',
        toast: null,
      };
    }

    case 'LOAD_BLANK_SANDBOX': {
      const scene = buildBlankSandbox();
      branchSeq += 1;
      const root = createBranch(`branch-${branchSeq}`, 'Blank Trial', scene);
      return {
        ...state,
        activeInvestigationId: 'blank-sandbox',
        playing: false,
        scrubTime: 0,
        liveState: cloneSceneState(scene),
        branches: [root],
        activeBranchId: root.id,
        compareBranchId: null,
        undoStack: [],
        redoStack: [],
        selectedBodyIds: [],
        inspectedBodyId: null,
        camera: { centerX: 0, centerY: 0, scalePxPerM: 160 },
        toast: null,
      };
    }

    case 'SET_DEPTH':
      // Preserves bodies, clock, signed velocities, camera & ALL replay history!
      return {
        ...state,
        depth: action.depth,
        dockOpen: action.depth === 'explore' ? state.dockOpen : true,
        dockTab: action.depth === 'explain' ? 'learn' : state.dockTab === 'learn' ? 'readouts' : state.dockTab,
      };

    case 'SET_DOCK_TAB':
      return { ...state, dockTab: action.tab, dockOpen: true };

    case 'SET_DOCK_OPEN':
      return { ...state, dockOpen: action.open };

    case 'SET_IMMERSIVE':
      return { ...state, immersive: action.immersive };

    case 'SET_THEME': {
      const next = { ...state, theme: action.theme };
      persistStudioState(next);
      return next;
    }

    case 'SET_REDUCED_MOTION': {
      const next = { ...state, reducedMotion: action.reduced };
      persistStudioState(next);
      return next;
    }

    case 'SET_UNITS':
      return { ...state, units: action.units };

    case 'SET_PLAYING': {
      if (action.playing) {
        const active = getActiveBranch(state);
        // If resuming from an earlier scrubbed point, truncate nothing — create a fresh branch OR resume if at latest end
        if (Math.abs(state.scrubTime - active.duration) > 1e-4 && active.duration > active.initialSnapshot.time) {
          // If playing through already-recorded history, just play forward in replay without overwriting history
          return { ...state, playing: true };
        }
        return {
          ...state,
          playing: true,
          frozenComVel: state.frozenComVel ?? computeSystemMetrics(state.liveState).comVelocity,
        };
      }
      return { ...state, playing: false };
    }

    case 'SET_PLAYBACK_RATE':
      return { ...state, playbackRate: Math.max(0.05, Math.min(4, action.rate)) };

    case 'SIM_TICK': {
      if (!state.playing) return state;
      const active = getActiveBranch(state);
      const scaledDt = action.dt * state.playbackRate;

      // If scrub cursor is earlier than recorded end, replay through recorded history cleanly
      if (state.scrubTime < active.duration - 1e-6) {
        const nextT = Math.min(active.duration, state.scrubTime + scaledDt);
        const reconstructed = reconstructStateAt(active, nextT, 'after');
        return {
          ...state,
          scrubTime: nextT,
          liveState: reconstructed,
          discontinuitySide: 'after',
        };
      }

      const stepRes = stepSimulation(active.latestState, scaledDt);
      const updatedBranch = recordStepIntoBranch(
        active,
        stepRes.state,
        stepRes.events,
        stepRes.forceSamples,
      );
      const branches = state.branches.map((b) => (b.id === updatedBranch.id ? updatedBranch : b));
      const base: StudioState = {
        ...state,
        branches,
        liveState: cloneSceneState(stepRes.state),
        scrubTime: stepRes.state.time,
        discontinuitySide: 'after',
        playing: stepRes.pausedReason ? false : state.playing,
      };
      if (stepRes.pausedReason) {
        return withToast(base, stepRes.pausedReason, 'warning');
      }
      if (stepRes.events.length > 0) {
        const last: CollisionEvent = stepRes.events[stepRes.events.length - 1];
        base.announcement = `${last.participantLabels.join(' and ')} ${last.kind} at ${last.time.toFixed(3)} seconds. Impulse ${last.impulseMagnitude.toFixed(2)} newton seconds.`;
      }
      return base;
    }

    case 'STEP_ONCE': {
      const active = getActiveBranch(state);
      const stepRes = stepSimulation(state.liveState, action.dt);
      const updatedBranch = recordStepIntoBranch(active, stepRes.state, stepRes.events, stepRes.forceSamples);
      return {
        ...state,
        playing: false,
        branches: state.branches.map((b) => (b.id === updatedBranch.id ? updatedBranch : b)),
        liveState: cloneSceneState(stepRes.state),
        scrubTime: stepRes.state.time,
        discontinuitySide: 'after',
      };
    }

    case 'SCRUB_TO': {
      const active = getActiveBranch(state);
      const side = action.side ?? state.discontinuitySide;
      const t = Math.max(active.initialSnapshot.time, Math.min(action.time, active.duration));
      const st = reconstructStateAt(active, t, side);
      return {
        ...state,
        playing: false,
        scrubTime: t,
        discontinuitySide: side,
        liveState: st,
      };
    }

    case 'SET_DISCONTINUITY_SIDE': {
      const active = getActiveBranch(state);
      const st = reconstructStateAt(active, state.scrubTime, action.side);
      return {
        ...state,
        playing: false,
        discontinuitySide: action.side,
        liveState: st,
      };
    }

    case 'JUMP_START': {
      const active = getActiveBranch(state);
      const init = cloneSceneState(active.initialSnapshot);
      return {
        ...state,
        playing: false,
        scrubTime: init.time,
        discontinuitySide: 'before',
        liveState: init,
      };
    }

    case 'JUMP_EVENT': {
      const active = getActiveBranch(state);
      if (active.events.length === 0) return state;
      const sorted = [...active.events].sort((a, b) => a.time - b.time);
      let target: CollisionEvent | undefined;
      if (action.direction === 'prev') {
        target = [...sorted].reverse().find((ev) => ev.time < state.scrubTime - 1e-4) ?? sorted[0];
      } else {
        target = sorted.find((ev) => ev.time > state.scrubTime + 1e-4) ?? sorted[sorted.length - 1];
      }
      if (!target) return state;
      const st = reconstructStateAt(active, target.time, state.discontinuitySide);
      return {
        ...state,
        playing: false,
        scrubTime: target.time,
        liveState: st,
      };
    }

    case 'RESET_TRIAL': {
      const active = getActiveBranch(state);
      const init = cloneSceneState(active.initialSnapshot);
      const fresh = createBranch(active.id, active.label, init);
      return {
        ...state,
        playing: false,
        scrubTime: init.time,
        discontinuitySide: 'after',
        liveState: cloneSceneState(init),
        branches: state.branches.map((b) => (b.id === fresh.id ? fresh : b)),
        frozenComVel: computeSystemMetrics(init).comVelocity,
        observerT0: init.time,
        toast: null,
      };
    }

    case 'SELECT_BODY': {
      if (action.bodyId === null) {
        return { ...state, selectedBodyIds: [], selectedWallId: null };
      }
      if (action.additive) {
        const exists = state.selectedBodyIds.includes(action.bodyId);
        return {
          ...state,
          selectedBodyIds: exists
            ? state.selectedBodyIds.filter((id) => id !== action.bodyId)
            : [...state.selectedBodyIds, action.bodyId],
          selectedWallId: null,
        };
      }
      return { ...state, selectedBodyIds: [action.bodyId], selectedWallId: null };
    }

    case 'INSPECT_BODY':
      return {
        ...state,
        inspectedBodyId: action.bodyId,
        selectedBodyIds: action.bodyId ? [action.bodyId] : state.selectedBodyIds,
      };

    case 'SET_PLACEMENT_TOOL':
      return { ...state, activePlacementTool: action.tool };

    case 'APPLY_SCENE_EDIT':
      return commitEdit(state, action.nextScene, action.note, action.recordUndo ?? true);

    case 'ADD_BODY': {
      const next = cloneSceneState(state.liveState);
      next.bodies.push(action.body);
      return commitEdit(state, next, `Added ${action.body.label}`, true);
    }

    case 'ADD_WALL': {
      const next = cloneSceneState(state.liveState);
      next.walls.push(action.wall);
      return commitEdit(state, next, `Added ${action.wall.label}`, true);
    }

    case 'DELETE_SELECTED': {
      if (state.selectedBodyIds.length === 0) return state;
      const next = cloneSceneState(state.liveState);
      next.bodies = next.bodies.filter((b) => !state.selectedBodyIds.includes(b.id));
      const updated = commitEdit(state, next, 'Deleted selected bodies', true);
      return { ...updated, selectedBodyIds: [], inspectedBodyId: null };
    }

    case 'DUPLICATE_SELECTED': {
      if (state.selectedBodyIds.length === 0) return state;
      const next = cloneSceneState(state.liveState);
      const newIds: string[] = [];
      for (const id of state.selectedBodyIds) {
        const orig = next.bodies.find((b) => b.id === id);
        if (!orig) continue;
        const copyId = `${orig.id}-c${Date.now().toString(36).slice(-3)}`;
        const label = String.fromCharCode(65 + (next.bodies.length % 26));
        const offsetX = orig.radius * 2.4;
        next.bodies.push({
          ...orig,
          id: copyId,
          label,
          position: { x: orig.position.x + offsetX, y: orig.position.y },
          velocity: { ...orig.velocity },
          locked: false,
        });
        newIds.push(copyId);
      }
      const updated = commitEdit(state, next, 'Duplicated selection', true);
      return { ...updated, selectedBodyIds: newIds };
    }

    case 'UNDO': {
      if (state.undoStack.length === 0) return state;
      const prev = state.undoStack[state.undoStack.length - 1];
      const undoStack = state.undoStack.slice(0, -1);
      const redoStack = [...state.redoStack.slice(-49), cloneSceneState(state.liveState)];
      const active = getActiveBranch(state);
      const fresh = createBranch(active.id, active.label, prev);
      return {
        ...state,
        playing: false,
        liveState: cloneSceneState(prev),
        scrubTime: prev.time,
        branches: state.branches.map((b) => (b.id === fresh.id ? fresh : b)),
        undoStack,
        redoStack,
      };
    }

    case 'REDO': {
      if (state.redoStack.length === 0) return state;
      const next = state.redoStack[state.redoStack.length - 1];
      const redoStack = state.redoStack.slice(0, -1);
      const undoStack = [...state.undoStack.slice(-49), cloneSceneState(state.liveState)];
      const active = getActiveBranch(state);
      const fresh = createBranch(active.id, active.label, next);
      return {
        ...state,
        playing: false,
        liveState: cloneSceneState(next),
        scrubTime: next.time,
        branches: state.branches.map((b) => (b.id === fresh.id ? fresh : b)),
        undoStack,
        redoStack,
      };
    }

    case 'SET_CAMERA':
      // Camera changes NEVER generate a physics edit!
      return { ...state, camera: action.camera };

    case 'TOGGLE_OVERLAY':
      return {
        ...state,
        overlays: { ...state.overlays, [action.key]: !state.overlays[action.key] },
      };

    case 'SET_OBSERVER_FRAME': {
      const m = computeSystemMetrics(state.liveState);
      return {
        ...state,
        observerMode: action.mode,
        customObserverVel: action.customVelocity ?? state.customObserverVel,
        frozenComVel: m.comVelocity ?? { x: 0, y: 0 },
        observerT0: state.liveState.time,
      };
    }

    case 'SET_TEACHER':
      return { ...state, teacher: { ...state.teacher, ...action.patch } };

    case 'SET_LAUNCHER_MODE':
      return { ...state, launcherMode: action.enabled };

    case 'SET_GRAPH_TAB':
      return { ...state, graphTab: action.tab };

    case 'TOGGLE_TRAIL_BLUR':
      return { ...state, showTrailBlur: !state.showTrailBlur };

    case 'SELECT_BRANCH': {
      const b = state.branches.find((x) => x.id === action.branchId);
      if (!b) return state;
      return {
        ...state,
        playing: false,
        activeBranchId: b.id,
        scrubTime: b.duration,
        liveState: cloneSceneState(b.latestState),
      };
    }

    case 'SET_COMPARE_BRANCH':
      return { ...state, compareBranchId: action.branchId };

    case 'PIN_CURRENT_TRIAL': {
      const active = getActiveBranch(state);
      const m = computeSystemMetrics(state.liveState);
      const pin: PinnedTrial = {
        id: `pin-${Date.now()}`,
        label: action.label || `${state.liveState.title} · ${active.label}`,
        savedAt: Date.now(),
        investigationId: state.activeInvestigationId,
        scene: cloneSceneState(active.initialSnapshot),
        summary: {
          duration: active.duration,
          eventCount: active.events.length,
          finalPx: m.momentum.x,
          finalPy: m.momentum.y,
          finalK: m.kineticEnergy,
          dissipated: m.dissipatedEnergy,
        },
      };
      const next = withToast({ ...state, pinnedTrials: [pin, ...state.pinnedTrials].slice(0, 24) }, 'Trial pinned to Lab Notebook.', 'info');
      persistStudioState(next);
      return next;
    }

    case 'DELETE_PINNED_TRIAL': {
      const next = { ...state, pinnedTrials: state.pinnedTrials.filter((p) => p.id !== action.id) };
      persistStudioState(next);
      return next;
    }

    case 'LOAD_PINNED_TRIAL': {
      const pin = state.pinnedTrials.find((p) => p.id === action.id);
      if (!pin) return state;
      return studioReducer(state, {
        type: 'LOAD_INVESTIGATION',
        investigationId: pin.investigationId in INVESTIGATION_MAP ? pin.investigationId : 'exp-01',
        scene: pin.scene,
        label: pin.label,
        preserveDepth: true,
      });
    }

    case 'SUBMIT_PREDICTION':
      return {
        ...state,
        predictionSubmitted: { ...state.predictionSubmitted, [action.investigationId]: action.optionIndex },
      };

    case 'MARK_CHALLENGE': {
      const next = {
        ...state,
        savedChallengeResults: { ...state.savedChallengeResults, [action.challengeId]: action.passed },
      };
      persistStudioState(next);
      return next;
    }

    case 'IMPORT_SCENE_JSON': {
      let parsed: unknown;
      try {
        parsed = JSON.parse(action.rawJson);
      } catch {
        return withToast(state, 'Invalid JSON syntax. Current scene was preserved unchanged.', 'error');
      }
      const val = validateSceneState(parsed);
      if (!val.valid) {
        const summary = val.issues.map((i) => `${i.field}: ${i.message}`).slice(0, 2).join(' · ');
        return withToast(state, `Import rejected — ${summary}. Current scene preserved.`, 'error');
      }
      const scene = cloneSceneState(parsed as SceneState);
      scene.dissipatedEnergy = typeof scene.dissipatedEnergy === 'number' && Number.isFinite(scene.dissipatedEnergy) ? scene.dissipatedEnergy : 0;
      scene.externalWork = typeof scene.externalWork === 'number' && Number.isFinite(scene.externalWork) ? scene.externalWork : 0;
      scene.externalImpulse = scene.externalImpulse && Number.isFinite(scene.externalImpulse.x) && Number.isFinite(scene.externalImpulse.y) ? scene.externalImpulse : { x: 0, y: 0 };
      scene.baseline = createEnergyBaseline(scene, 'Imported JSON scene');
      branchSeq += 1;
      const root = createBranch(`branch-${branchSeq}`, `Imported: ${scene.title}`, scene);
      return withToast(
        {
          ...state,
          playing: false,
          scrubTime: scene.time,
          liveState: cloneSceneState(scene),
          branches: [root],
          activeBranchId: root.id,
          compareBranchId: null,
          undoStack: [...state.undoStack.slice(-49), cloneSceneState(state.liveState)],
          redoStack: [],
          selectedBodyIds: [],
          inspectedBodyId: null,
        },
        `Imported "${scene.title}" successfully.`,
        'info',
      );
    }

    case 'CLEAR_TOAST':
      return { ...state, toast: null };

    case 'SHOW_TOAST':
      return withToast(state, action.message, action.severity);

    case 'ANNOUNCE':
      return { ...state, announcement: action.message };

    default:
      return state;
  }
}
