import {
  CollisionEvent,
  ForceSample,
  SceneState,
  cloneSceneState,
  computeSystemMetrics,
  createEnergyBaseline,
} from '../physics/engine.ts';

/**
 * Replay History & Branching Time Machine (Page 8).
 *
 * Key guarantees:
 *  - Immutable initial snapshot + checkpoints + permanent event records.
 *  - NEVER performs reverse integration for lossy impacts.
 *  - NEVER linearly interpolates velocities across an instantaneous collision.
 *  - For rigid flight between events, reconstructs positions analytically.
 *  - At discontinuities, explicitly selects 'before' (t−) or 'after' (t+).
 *  - Bounded memory budget: retains 60 s of dense samples plus initial snapshot & all event summaries.
 */

export const MAX_DENSE_WINDOW_SECONDS = 60;
export const MAX_DENSE_SAMPLES = 4000;
export const MAX_CHECKPOINTS = 240;

export interface HistorySample {
  time: number;
  state: SceneState;
}

export interface TrialBranch {
  id: string;
  label: string;
  parentBranchId: string | null;
  forkTime: number | null;
  forkNote?: string;
  createdAt: number;
  initialSnapshot: SceneState;
  checkpoints: HistorySample[]; // Sorted by time ascending
  events: CollisionEvent[];
  forceSamples: ForceSample[];
  latestState: SceneState;
  duration: number;
  /** True once older dense samples were trimmed under the 60 s retention policy */
  denseTrimmed: boolean;
  /** Optional pinned edit markers along timeline */
  editMarkers: { time: number; note: string }[];
  /** Optional saved baseline seed */
  seed: number;
}

export function createBranch(
  id: string,
  label: string,
  initial: SceneState,
  parentBranchId: string | null = null,
  forkTime: number | null = null,
  forkNote?: string,
): TrialBranch {
  const snap = cloneSceneState(initial);
  if (!snap.baseline) {
    snap.baseline = createEnergyBaseline(snap, label);
  }
  return {
    id,
    label,
    parentBranchId,
    forkTime,
    forkNote,
    createdAt: Date.now(),
    initialSnapshot: cloneSceneState(snap),
    checkpoints: [{ time: snap.time, state: cloneSceneState(snap) }],
    events: [],
    forceSamples: [],
    latestState: cloneSceneState(snap),
    duration: snap.time,
    denseTrimmed: false,
    editMarkers: forkTime !== null && forkNote ? [{ time: forkTime, note: forkNote }] : [],
    seed: snap.seed ?? 2026,
  };
}

/** Append a simulation step result to a branch while enforcing the bounded 60 s retention budget */
export function recordStepIntoBranch(
  branch: TrialBranch,
  nextState: SceneState,
  newEvents: CollisionEvent[],
  newForceSamples: ForceSample[],
): TrialBranch {
  const updated: TrialBranch = {
    ...branch,
    latestState: cloneSceneState(nextState),
    duration: Math.max(branch.duration, nextState.time),
    events: newEvents.length > 0 ? [...branch.events, ...newEvents] : branch.events,
    forceSamples: newForceSamples.length > 0 ? [...branch.forceSamples, ...newForceSamples] : branch.forceSamples,
    checkpoints: [...branch.checkpoints],
  };

  // Record checkpoint right after events or periodically (~0.1 s or every compliant sample)
  const lastCp = updated.checkpoints[updated.checkpoints.length - 1];
  const shouldStoreCp =
    newEvents.length > 0 ||
    !lastCp ||
    nextState.time - lastCp.time >= (nextState.model === 'cradle' || nextState.model === 'compliant-wall' ? 0.015 : 0.08);

  if (shouldStoreCp) {
    updated.checkpoints.push({ time: nextState.time, state: cloneSceneState(nextState) });
  }

  // Enforce bounded retention window (keep initial snapshot + 60 s dense tail + event summaries)
  const cutoff = nextState.time - MAX_DENSE_WINDOW_SECONDS;
  if (cutoff > updated.initialSnapshot.time && updated.checkpoints.length > MAX_CHECKPOINTS) {
    updated.checkpoints = updated.checkpoints.filter(
      (cp, idx) => idx === 0 || cp.time >= cutoff,
    );
    updated.denseTrimmed = true;
  }
  if (updated.checkpoints.length > MAX_CHECKPOINTS) {
    // Thin every second interior checkpoint while preserving ends & newest 80
    const keep: HistorySample[] = [updated.checkpoints[0]];
    const tailStart = Math.max(1, updated.checkpoints.length - 80);
    for (let i = 1; i < tailStart; i += 2) {
      keep.push(updated.checkpoints[i]);
    }
    for (let i = tailStart; i < updated.checkpoints.length; i++) {
      keep.push(updated.checkpoints[i]);
    }
    updated.checkpoints = keep;
    updated.denseTrimmed = true;
  }
  if (updated.forceSamples.length > MAX_DENSE_SAMPLES) {
    const keepSamples: ForceSample[] = [];
    const tailStart = updated.forceSamples.length - 1000;
    for (let i = 0; i < tailStart; i += 2) {
      keepSamples.push(updated.forceSamples[i]);
    }
    for (let i = tailStart; i < updated.forceSamples.length; i++) {
      keepSamples.push(updated.forceSamples[i]);
    }
    updated.forceSamples = keepSamples;
    updated.denseTrimmed = true;
  }

  return updated;
}

/**
 * Reconstruct exact physical state at time `t` on discontinuity side `'before' | 'after'`.
 *
 * - For rigid free-flight intervals, advances analytically from the latest checkpoint <= t.
 * - If `t` sits on a recorded collision event, returns the exact event `pre` or `post` snapshot
 *   (NEVER interpolates velocity through an instantaneous collision!).
 */
export function reconstructStateAt(
  branch: TrialBranch,
  targetTime: number,
  side: 'before' | 'after' = 'after',
): SceneState {
  const tStart = branch.initialSnapshot.time;
  const t = Math.max(tStart, Math.min(targetTime, branch.duration));

  // Check if t lands right on an event discontinuity
  const discTol = 1e-6;
  const eventAtT = branch.events.find((ev) => Math.abs(ev.time - t) <= discTol);
  if (eventAtT && (eventAtT.modelledDuration === 0 || eventAtT.kind === 'recoil-release')) {
    // Reconstruct from nearest checkpoint at or before event
    const snap = findCheckpointBefore(branch.checkpoints, eventAtT.time - 1e-9) ?? branch.initialSnapshot;
    const out = cloneSceneState(snap);
    out.time = eventAtT.time;

    // Handle sticky merge discontinuity cleanly
    if (eventAtT.kind === 'sticky-merge' && eventAtT.preMergeBodies && eventAtT.postMergeBody) {
      if (side === 'before') {
        out.bodies = eventAtT.preMergeBodies.map((b) => ({
          ...b,
          position: { ...b.position },
          velocity: { ...b.velocity },
        }));
      } else {
        out.bodies = out.bodies.filter((b) => !eventAtT.participants.includes(b.id));
        if (!out.bodies.some((b) => b.id === eventAtT.postMergeBody!.id)) {
          out.bodies.push({
            ...eventAtT.postMergeBody,
            position: { ...eventAtT.postMergeBody.position },
            velocity: { ...eventAtT.postMergeBody.velocity },
          });
        }
      }
      return out;
    }

    const src = side === 'before' ? eventAtT.pre : eventAtT.post;
    for (const b of out.bodies) {
      if (src.positions[b.id]) b.position = { ...src.positions[b.id] };
      if (src.velocities[b.id]) b.velocity = { ...src.velocities[b.id] };
    }
    return out;
  }

  // Binary search for latest checkpoint <= t
  const cp = findCheckpointBefore(branch.checkpoints, t) ?? branch.initialSnapshot;
  const dt = t - cp.time;
  const out = cloneSceneState(cp);
  if (dt <= 1e-12) return out;

  // Check whether any event happened in (cp.time, t]
  const crossedEvent = branch.events.find((ev) => ev.time > cp.time + 1e-9 && ev.time <= t + 1e-9);
  if (!crossedEvent && (out.model === 'rigid-1d' || out.model === 'rigid-2d' || out.model === 'sticky-1d' || out.model === 'recoil') && out.floorFrictionMu === 0) {
    // Analytic constant-velocity reconstruction
    for (const b of out.bodies) {
      b.position.x += b.velocity.x * dt;
      if (out.model === 'rigid-2d') {
        b.position.y += b.velocity.y * dt;
      }
    }
    out.time = t;
    return out;
  }

  // Otherwise return nearest checkpoint (never interpolate across an impact or lossy step)
  return out;
}

function findCheckpointBefore(checkpoints: HistorySample[], t: number): SceneState | null {
  if (checkpoints.length === 0) return null;
  let lo = 0;
  let hi = checkpoints.length - 1;
  let best = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (checkpoints[mid].time <= t + 1e-12) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return checkpoints[best].state;
}

/**
 * Fork a new labelled branch from an edited state at time `t`.
 * Preserves original branch for side-by-side comparison and declares a fresh conservation baseline.
 */
export function forkBranchAt(
  parentBranch: TrialBranch,
  newId: string,
  forkTime: number,
  editedState: SceneState,
  label: string,
  note: string,
): TrialBranch {
  const clean = cloneSceneState(editedState);
  clean.time = forkTime;
  clean.dissipatedEnergy = 0;
  clean.externalWork = 0;
  clean.externalImpulse = { x: 0, y: 0 };
  clean.pausedDiagnostic = null;
  clean.editNote = note;
  clean.baseline = createEnergyBaseline(clean, `Branched from "${parentBranch.label}" at t=${forkTime.toFixed(3)} s: ${note}`);
  return createBranch(newId, label, clean, parentBranch.id, forkTime, note);
}

/** Extract synchronized time-series rows from a branch for live graphs & CSV export */
export function buildBranchTimeSeries(branch: TrialBranch): {
  time: number;
  px: number;
  py: number;
  K: number;
  E_diss: number;
  comX: number | null;
  comY: number | null;
  vcmX: number | null;
  vcmY: number | null;
  isDiscontinuity?: 'pre' | 'post';
}[] {
  const rows: {
    time: number;
    px: number;
    py: number;
    K: number;
    E_diss: number;
    comX: number | null;
    comY: number | null;
    vcmX: number | null;
    vcmY: number | null;
    isDiscontinuity?: 'pre' | 'post';
  }[] = [];

  const cpSet = branch.checkpoints;
  let evIdx = 0;
  const evs = [...branch.events].sort((a, b) => a.time - b.time);

  for (const cp of cpSet) {
    while (evIdx < evs.length && evs[evIdx].time <= cp.time + 1e-9) {
      const ev = evs[evIdx];
      if (ev.modelledDuration === 0) {
        rows.push({
          time: ev.time,
          px: ev.pre.systemMomentum.x,
          py: ev.pre.systemMomentum.y,
          K: ev.pre.systemKinetic,
          E_diss: Math.max(0, (rows[rows.length - 1]?.E_diss ?? 0)),
          comX: ev.pre.comPosition?.x ?? null,
          comY: ev.pre.comPosition?.y ?? null,
          vcmX: ev.pre.comVelocity?.x ?? null,
          vcmY: ev.pre.comVelocity?.y ?? null,
          isDiscontinuity: 'pre',
        });
        rows.push({
          time: ev.time,
          px: ev.post.systemMomentum.x,
          py: ev.post.systemMomentum.y,
          K: ev.post.systemKinetic,
          E_diss: (rows[rows.length - 1]?.E_diss ?? 0) + ev.dissipatedEnergy,
          comX: ev.post.comPosition?.x ?? null,
          comY: ev.post.comPosition?.y ?? null,
          vcmX: ev.post.comVelocity?.x ?? null,
          vcmY: ev.post.comVelocity?.y ?? null,
          isDiscontinuity: 'post',
        });
      }
      evIdx += 1;
    }
    const m = computeSystemMetrics(cp.state);
    rows.push({
      time: cp.time,
      px: m.momentum.x,
      py: m.momentum.y,
      K: m.kineticEnergy,
      E_diss: m.dissipatedEnergy,
      comX: m.comPosition?.x ?? null,
      comY: m.comPosition?.y ?? null,
      vcmX: m.comVelocity?.x ?? null,
      vcmY: m.comVelocity?.y ?? null,
    });
  }

  return rows;
}
