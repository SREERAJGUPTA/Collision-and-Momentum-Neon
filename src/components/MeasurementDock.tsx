import React, { useMemo, useRef, useState } from 'react';
import {
  CHALLENGES,
  gradeMultiSelectField,
  gradeNumericField,
} from '../experiments/challenges.ts';
import { INVESTIGATION_MAP } from '../experiments/investigations.ts';
import {
  ObserverFrame,
  cloneSceneState,
  computeSystemMetrics,
  resolveObserverFrame,
} from '../physics/engine.ts';
import {
  StudioAction,
  StudioState,
  getActiveBranch,
} from '../store/studioStore.ts';
import {
  exportSceneJson,
  generateBranchCsv,
  generateSceneSvg,
  triggerTextDownload,
} from '../utils/export.ts';
import { LiveGraphs } from './LiveGraphs.tsx';

interface Props {
  state: StudioState;
  dispatch: React.Dispatch<StudioAction>;
  onExportPng: () => void;
}

export const MeasurementDock: React.FC<Props> = ({ state, dispatch, onExportPng }) => {
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>('ch-01a');
  const [challengeFilter, setChallengeFilter] = useState<'lab' | 'jee' | 'all'>('lab');
  const [variantSeed, setVariantSeed] = useState<number>(0);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [multiInputs, setMultiInputs] = useState<Record<string, string[]>>({});
  const [feedback, setFeedback] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [hintLevel, setHintLevel] = useState<number>(0);
  const [showSolution, setShowSolution] = useState<boolean>(false);
  const [jsonImportText, setJsonImportText] = useState<string>('');
  const [showImportBox, setShowImportBox] = useState<boolean>(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const branch = getActiveBranch(state);
  const compareBranch = state.compareBranchId
    ? state.branches.find((b) => b.id === state.compareBranchId) ?? null
    : null;
  const inv = INVESTIGATION_MAP[state.activeInvestigationId];

  const observerFrame: ObserverFrame = useMemo(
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

  const metrics = useMemo(
    () => computeSystemMetrics(state.liveState, undefined, observerFrame),
    [state.liveState, observerFrame],
  );

  const filteredChallenges = useMemo(() => {
    if (challengeFilter === 'all') return CHALLENGES;
    if (challengeFilter === 'jee') return CHALLENGES.filter((c) => c.isJeeConnected);
    const local = CHALLENGES.filter((c) => c.investigationId === state.activeInvestigationId);
    return local.length > 0 ? local : CHALLENGES.slice(0, 4);
  }, [challengeFilter, state.activeInvestigationId]);

  const activeChallenge =
    CHALLENGES.find((c) => c.id === selectedChallengeId) ?? filteredChallenges[0] ?? CHALLENGES[0];
  const activeVariant = useMemo(() => activeChallenge.generate(variantSeed), [activeChallenge, variantSeed]);

  const tabs: { id: StudioState['dockTab']; label: string }[] = [
    { id: 'readouts', label: 'Data' },
    { id: 'events', label: `Hits (${branch.events.length})` },
    { id: 'graphs', label: 'Graphs' },
    { id: 'notebook', label: 'Notes' },
    { id: 'learn', label: 'Learn' },
  ];

  const uScaleLen = state.units === 'cm-g' ? 100 : 1;
  const uScaleMass = state.units === 'cm-g' ? 1000 : 1;
  const uLen = state.units === 'cm-g' ? 'cm' : 'm';
  const uMass = state.units === 'cm-g' ? 'g' : 'kg';

  const handleCheckChallenge = () => {
    const nextFb: Record<string, { ok: boolean; msg: string }> = {};
    let allOk = true;
    for (const f of activeVariant.fields) {
      if (f.kind === 'number') {
        const res = gradeNumericField(f, inputs[f.key] ?? '');
        nextFb[f.key] = { ok: res.correct, msg: res.message };
        if (!res.correct) allOk = false;
      } else {
        const res = gradeMultiSelectField(f, multiInputs[f.key] ?? []);
        nextFb[f.key] = { ok: res.correct, msg: res.message };
        if (!res.correct) allOk = false;
      }
    }
    setFeedback(nextFb);
    dispatch({ type: 'MARK_CHALLENGE', challengeId: activeChallenge.id, passed: allOk });
  };

  return (
    <aside className="measurement-dock" aria-label="Measurement and learning panel" data-testid="measurement-dock">
      <div className="dock-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={state.dockTab === t.id}
            className={`dock-tab ${state.dockTab === t.id ? 'active' : ''}`}
            data-testid={`dock-tab-${t.id}`}
            onClick={() => dispatch({ type: 'SET_DOCK_TAB', tab: t.id })}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="dock-scroll">
        {/* ==================== READOUTS TAB ==================== */}
        {state.dockTab === 'readouts' && (
          <>
            <div className="panel-card">
              <h3 className="panel-card-title">
                <span>System Ledger</span>
                <span className="badge badge-teal">{state.liveState.model}</span>
              </h3>
              <div className="metric-grid">
                <div className="metric-box">
                  <div className="metric-label">Momentum P (x, y)</div>
                  <div className="metric-val" data-testid="readout-P">
                    ({(metrics.momentum.x * uScaleMass * uScaleLen).toFixed(2)}, {(metrics.momentum.y * uScaleMass * uScaleLen).toFixed(2)})
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--navy-muted)' }}>|P| = {(metrics.momentumMagnitude * uScaleMass * uScaleLen).toFixed(2)} {uMass}·{uLen}/s</div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">Kinetic Energy K</div>
                  <div className="metric-val" data-testid="readout-K">{metrics.kineticEnergy.toFixed(3)} J</div>
                  <div style={{ fontSize: 10, color: 'var(--navy-muted)' }}>K_cm {metrics.kineticCom.toFixed(2)} + K_rel {metrics.kineticRelative.toFixed(2)}</div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">Centre of Mass Rcm</div>
                  <div className="metric-val" data-testid="readout-Rcm">
                    {metrics.comPosition
                      ? `(${(metrics.comPosition.x * uScaleLen).toFixed(2)}, ${(metrics.comPosition.y * uScaleLen).toFixed(2)}) ${uLen}`
                      : 'undefined'}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--navy-muted)' }}>
                    Vcm = {metrics.comVelocity ? `(${(metrics.comVelocity.x * uScaleLen).toFixed(2)}, ${(metrics.comVelocity.y * uScaleLen).toFixed(2)})` : 'undefined'}
                  </div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">Converted / Stored</div>
                  <div className="metric-val">{metrics.dissipatedEnergy.toFixed(3)} J</div>
                  <div style={{ fontSize: 10, color: 'var(--navy-muted)' }}>
                    U = {(metrics.springPotential + metrics.contactPotential + metrics.gravityPotential).toFixed(3)} J
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, borderTop: '1px solid var(--border-subtle)', paddingTop: 6 }}>
                <span>Accounted: <strong>{metrics.totalAccountedEnergy.toFixed(3)} J</strong></span>
                <span className={Math.abs(metrics.energyDrift) < 0.05 ? 'badge badge-teal' : 'badge badge-gold'}>
                  drift {metrics.energyDrift.toExponential(1)} J
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--navy-muted)' }}>
                <span>External Impulse J_ext:</span>
                <span className="tabular">({metrics.externalImpulse.x.toFixed(3)}, {metrics.externalImpulse.y.toFixed(3)}) N·s</span>
              </div>
              {state.liveState.frictionTimingDisclosed && (
                <div className="badge badge-gold" style={{ alignSelf: 'flex-start' }}>
                  Floor friction active · subdivided TOI timing
                </div>
              )}
              <button
                type="button"
                className="btn btn-compact"
                onClick={() =>
                  dispatch({
                    type: 'ANNOUNCE',
                    message: `At t=${state.liveState.time.toFixed(2)} s, total momentum P=(${metrics.momentum.x.toFixed(2)}, ${metrics.momentum.y.toFixed(2)}) kg m/s, kinetic energy K=${metrics.kineticEnergy.toFixed(2)} J, dissipated ${metrics.dissipatedEnergy.toFixed(2)} J.`,
                  })
                }
              >
                Announce Settled Reading
              </button>
            </div>

            {/* Observer Frame Switcher */}
            <div className="panel-card">
              <h3 className="panel-card-title">Observer Frame</h3>
              <div className="depth-switcher" style={{ width: '100%' }}>
                {(['lab', 'com', 'custom'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`depth-btn ${state.observerMode === m ? 'active' : ''}`}
                    style={{ flex: 1, minHeight: 32, fontSize: 11.5 }}
                    data-testid={`frame-${m}`}
                    onClick={() => dispatch({ type: 'SET_OBSERVER_FRAME', mode: m })}
                  >
                    {m === 'lab' ? 'Lab' : m === 'com' ? 'COM' : 'Custom'}
                  </button>
                ))}
              </div>
              {state.observerMode === 'custom' && (
                <div className="field-row">
                  <div className="field-group">
                    <label htmlFor="obs-vx">V_frame,x (m/s)</label>
                    <input
                      id="obs-vx"
                      type="number"
                      step="0.5"
                      value={state.customObserverVel.x}
                      onChange={(e) =>
                        dispatch({
                          type: 'SET_OBSERVER_FRAME',
                          mode: 'custom',
                          customVelocity: { x: Number(e.target.value) || 0, y: state.customObserverVel.y },
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="obs-vy">V_frame,y (m/s)</label>
                    <input
                      id="obs-vy"
                      type="number"
                      step="0.5"
                      value={state.customObserverVel.y}
                      onChange={(e) =>
                        dispatch({
                          type: 'SET_OBSERVER_FRAME',
                          mode: 'custom',
                          customVelocity: { x: state.customObserverVel.x, y: Number(e.target.value) || 0 },
                        })
                      }
                    />
                  </div>
                </div>
              )}
              <div style={{ fontSize: 11, color: 'var(--navy-muted)' }}>
                {observerFrame.label} · V_frame = ({observerFrame.velocity.x.toFixed(2)}, {observerFrame.velocity.y.toFixed(2)}) m/s
              </div>
            </div>

            {/* Experiment-Specific Quick Controls */}
            <div className="panel-card">
              <h3 className="panel-card-title">Model Controls</h3>
              {(state.liveState.model === 'rigid-1d' || state.liveState.model === 'rigid-2d') && state.liveState.bodies.length >= 2 && (
                <>
                  <div className="field-group">
                    <label htmlFor="global-e-slider">
                      Restitution e = {(state.liveState.bodies[0]?.restitution ?? 1).toFixed(2)}
                    </label>
                    <input
                      id="global-e-slider"
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      disabled={state.teacher.lockedVariable === 'restitution'}
                      data-testid="dock-restitution-slider"
                      value={state.liveState.bodies[0]?.restitution ?? 1}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        const next = cloneSceneState(state.liveState);
                        for (const b of next.bodies) b.restitution = val;
                        next.pairRestitutionOverrides = {};
                        dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `e=${val.toFixed(2)}` });
                      }}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="fric-slider">
                      Floor Friction μ = {state.liveState.floorFrictionMu.toFixed(2)}
                    </label>
                    <input
                      id="fric-slider"
                      type="range"
                      min="0"
                      max="0.6"
                      step="0.05"
                      value={state.liveState.floorFrictionMu}
                      onChange={(e) => {
                        const next = cloneSceneState(state.liveState);
                        next.floorFrictionMu = Number(e.target.value);
                        dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `μ=${next.floorFrictionMu.toFixed(2)}` });
                      }}
                    />
                  </div>
                </>
              )}

              {state.liveState.model === 'spring' && state.liveState.spring && (
                <>
                  <div className="field-row">
                    <div className="field-group">
                      <label htmlFor="sp-k">k (N/m)</label>
                      <input
                        id="sp-k"
                        type="number"
                        min="10"
                        max="2000"
                        step="20"
                        value={state.liveState.spring.k}
                        onChange={(e) => {
                          const next = cloneSceneState(state.liveState);
                          if (next.spring) next.spring.k = Math.max(10, Number(e.target.value) || 200);
                          dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `k=${next.spring?.k}` });
                        }}
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor="sp-mode">Mode</label>
                      <select
                        id="sp-mode"
                        value={state.liveState.spring.mode}
                        onChange={(e) => {
                          const next = cloneSceneState(state.liveState);
                          if (next.spring) next.spring.mode = e.target.value as 'release' | 'attached';
                          dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `spring ${next.spring?.mode}` });
                        }}
                      >
                        <option value="release">Release</option>
                        <option value="attached">Attached SHM</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {state.liveState.model === 'recoil' && state.liveState.recoil && (
                <>
                  <div className="field-group">
                    <label htmlFor="rc-j">Internal Impulse J = {state.liveState.recoil.impulseJ.toFixed(1)} N·s</label>
                    <input
                      id="rc-j"
                      type="range"
                      min="0.5"
                      max="4"
                      step="0.5"
                      value={state.liveState.recoil.impulseJ}
                      onChange={(e) => {
                        const next = cloneSceneState(state.liveState);
                        if (next.recoil) next.recoil.impulseJ = Number(e.target.value);
                        dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `J=${next.recoil?.impulseJ}` });
                      }}
                    />
                  </div>
                  <label style={{ display: 'flex', gap: 7, fontSize: 12, alignItems: 'center' }}>
                    <input
                      type="checkbox"
                      checked={state.liveState.recoil.externallyHeld}
                      onChange={(e) => {
                        const next = cloneSceneState(state.liveState);
                        if (next.recoil) next.recoil.externallyHeld = e.target.checked;
                        dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: e.target.checked ? 'Held support' : 'Free pair' });
                      }}
                    />
                    Externally held launcher (support impulse)
                  </label>
                </>
              )}

              {state.liveState.model === 'compliant-wall' && state.liveState.compliantWall && (
                <div className="field-row">
                  <div className="field-group">
                    <label htmlFor="cw-k">Wall k (N/m)</label>
                    <input
                      id="cw-k"
                      type="number"
                      min="100"
                      max="10000"
                      step="100"
                      value={state.liveState.compliantWall.stiffnessK}
                      onChange={(e) => {
                        const next = cloneSceneState(state.liveState);
                        if (next.compliantWall) next.compliantWall.stiffnessK = Math.max(100, Number(e.target.value) || 1000);
                        dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `wall k=${next.compliantWall?.stiffnessK}` });
                      }}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="cw-c">Damping c (N·s/m)</label>
                    <input
                      id="cw-c"
                      type="number"
                      min="0"
                      max="100"
                      step="2"
                      value={state.liveState.compliantWall.dampingC}
                      onChange={(e) => {
                        const next = cloneSceneState(state.liveState);
                        if (next.compliantWall) next.compliantWall.dampingC = Math.max(0, Number(e.target.value) || 0);
                        dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `wall c=${next.compliantWall?.dampingC}` });
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Signed body velocities table */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--navy-muted)' }}>
                  Bodies ({observerFrame.mode.toUpperCase()} frame)
                </div>
                {state.liveState.bodies.slice(0, 8).map((b) => {
                  const vx = b.velocity.x - observerFrame.velocity.x;
                  const vy = b.velocity.y - observerFrame.velocity.y;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => dispatch({ type: 'INSPECT_BODY', bodyId: b.id })}
                      data-testid={`body-row-${b.id}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '5px 8px',
                        borderRadius: 5,
                        border: `1px solid ${state.selectedBodyIds.includes(b.id) ? 'var(--teal)' : 'var(--border-subtle)'}`,
                        background: 'var(--bg-ivory)',
                        cursor: 'pointer',
                        fontSize: 12,
                      }}
                    >
                      <span><strong>{b.label}</strong> ({b.mass} kg)</span>
                      <span className="tabular">
                        v = ({vx >= 0 ? '+' : ''}{vx.toFixed(2)}, {vy.toFixed(2)}) m/s
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ==================== EVENTS TAB ==================== */}
        {state.dockTab === 'events' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {branch.events.length === 0 ? (
              <div className="panel-card" style={{ fontSize: 12.5, color: 'var(--navy-muted)' }}>
                No collision events recorded yet. Press <strong>Play</strong> to observe an impact and inspect exact pre/post event cards.
              </div>
            ) : (
              branch.events.map((ev) => (
                <div
                  key={ev.id}
                  className={`event-card ${Math.abs(ev.time - state.scrubTime) < 0.015 ? 'active' : ''}`}
                  data-testid="event-card"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{ev.participantLabels.join(' ↔ ')} · {ev.kind}</strong>
                    <span className="tabular badge badge-gold">t = {ev.time.toFixed(4)} s</span>
                  </div>
                  <div className="tabular">
                    J on {ev.participantLabels[0]}: <strong>({ev.impulseVectorA.x.toFixed(3)}, {ev.impulseVectorA.y.toFixed(3)}) N·s</strong>
                    <br />
                    J on {ev.participantLabels[1]}: <strong>({ev.impulseVectorB.x.toFixed(3)}, {ev.impulseVectorB.y.toFixed(3)}) N·s</strong>
                  </div>
                  <div className="tabular" style={{ color: 'var(--navy-muted)' }}>
                    e = {ev.restitution.toFixed(2)} · ΔK = {ev.kineticChange.toFixed(4)} J · Solver: {ev.solverMode}
                  </div>
                  {ev.peakForce === null ? (
                    <div className="impulse-glyph" data-testid="rigid-impulse-glyph">
                      ▮ Impulse area marker · Zero modelled duration (no peak force)
                    </div>
                  ) : (
                    <div className="badge badge-teal" data-testid="compliant-force-badge">
                      Δt = {ev.modelledDuration.toFixed(5)} s · F_peak = {ev.peakForce.toFixed(2)} N · δ_max = {((ev.maxCompression ?? 0) * 1000).toFixed(3)} mm
                    </div>
                  )}
                  {ev.note && <div style={{ fontSize: 11, color: 'var(--navy-muted)' }}>{ev.note}</div>}
                  <div style={{ display: 'flex', gap: 6, marginTop: 3 }}>
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => dispatch({ type: 'SCRUB_TO', time: ev.time, side: 'before' })}
                    >
                      Inspect t−
                    </button>
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => dispatch({ type: 'SCRUB_TO', time: ev.time, side: 'after' })}
                    >
                      Inspect t+
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ==================== GRAPHS TAB ==================== */}
        {state.dockTab === 'graphs' && (
          <LiveGraphs state={state} branch={branch} compareBranch={compareBranch} dispatch={dispatch} />
        )}

        {/* ==================== NOTEBOOK TAB ==================== */}
        {state.dockTab === 'notebook' && (
          <>
            <div className="panel-card">
              <h3 className="panel-card-title">Export &amp; Snapshot</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-compact btn-primary"
                  data-testid="btn-export-csv"
                  onClick={() => {
                    const csv = generateBranchCsv(branch, observerFrame);
                    triggerTextDownload(`sakura-cms-${state.liveState.id}.csv`, csv, 'text/csv;charset=utf-8');
                    dispatch({ type: 'SHOW_TOAST', message: 'CSV exported with exact t− and t+ event rows.', severity: 'info' });
                  }}
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  data-testid="btn-export-svg"
                  onClick={() => {
                    const svg = generateSceneSvg(state.liveState, observerFrame);
                    triggerTextDownload(`sakura-cms-${state.liveState.id}.svg`, svg, 'image/svg+xml');
                  }}
                >
                  Export SVG
                </button>
                <button type="button" className="btn btn-compact" onClick={onExportPng}>
                  Export PNG
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  data-testid="btn-export-json"
                  onClick={() => {
                    const json = exportSceneJson(branch.initialSnapshot);
                    triggerTextDownload(`sakura-scene-${state.liveState.id}.json`, json, 'application/json');
                  }}
                >
                  Export JSON
                </button>
              </div>
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => setShowImportBox(!showImportBox)}
                data-testid="btn-toggle-import"
              >
                {showImportBox ? 'Hide JSON Import' : 'Import Scene JSON'}
              </button>
              {showImportBox && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      f.text().then((txt) => dispatch({ type: 'IMPORT_SCENE_JSON', rawJson: txt }));
                    }}
                  />
                  <textarea
                    rows={4}
                    placeholder='Paste scene JSON (schemaVersion: 1)...'
                    value={jsonImportText}
                    onChange={(e) => setJsonImportText(e.target.value)}
                    data-testid="textarea-import-json"
                    style={{ width: '100%', fontFamily: 'monospace', fontSize: 11, padding: 6, borderRadius: 5, border: '1px solid var(--border-strong)' }}
                  />
                  <button
                    type="button"
                    className="btn btn-compact btn-accent"
                    data-testid="btn-apply-import"
                    onClick={() => dispatch({ type: 'IMPORT_SCENE_JSON', rawJson: jsonImportText })}
                  >
                    Validate &amp; Import JSON
                  </button>
                </div>
              )}
            </div>

            {state.branches.length > 1 && (
              <div className="panel-card">
                <h3 className="panel-card-title">Compare Branches</h3>
                <select
                  aria-label="Comparison branch"
                  value={state.compareBranchId ?? ''}
                  onChange={(e) => dispatch({ type: 'SET_COMPARE_BRANCH', branchId: e.target.value || null })}
                  style={{ minHeight: 36, padding: '0 8px', borderRadius: 5, border: '1px solid var(--border-strong)' }}
                >
                  <option value="">None</option>
                  {state.branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.label}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="panel-card">
              <h3 className="panel-card-title">
                <span>Saved Trials ({state.pinnedTrials.length})</span>
                <button
                  type="button"
                  className="btn btn-compact btn-accent"
                  data-testid="btn-pin-trial"
                  onClick={() => dispatch({ type: 'PIN_CURRENT_TRIAL' })}
                >
                  + Pin Trial
                </button>
              </h3>
              {state.pinnedTrials.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--navy-muted)' }}>Pin a trial to keep snapshots across browser reloads.</div>
              ) : (
                state.pinnedTrials.map((p) => (
                  <div key={p.id} style={{ background: 'var(--bg-ivory)', border: '1px solid var(--border-subtle)', borderRadius: 6, padding: '6px 8px', fontSize: 11.5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{p.label}</strong>
                      <button
                        type="button"
                        className="btn btn-compact"
                        style={{ minHeight: 26, minWidth: 26, padding: '0 4px' }}
                        onClick={() => dispatch({ type: 'DELETE_PINNED_TRIAL', id: p.id })}
                        aria-label="Delete pinned trial"
                      >
                        ×
                      </button>
                    </div>
                    <div className="tabular" style={{ color: 'var(--navy-muted)' }}>
                      {p.summary.eventCount} hits · P=({p.summary.finalPx.toFixed(2)}, {p.summary.finalPy.toFixed(2)}) · K={p.summary.finalK.toFixed(2)} J
                    </div>
                    <button
                      type="button"
                      className="btn btn-compact"
                      style={{ marginTop: 4, minHeight: 28 }}
                      onClick={() => dispatch({ type: 'LOAD_PINNED_TRIAL', id: p.id })}
                    >
                      Load Trial
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* ==================== LEARN & PRACTICE TAB ==================== */}
        {state.dockTab === 'learn' && (
          <>
            {inv && (
              <div className="panel-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 className="panel-card-title" style={{ margin: 0 }}>{inv.title}</h3>
                  <span className={`badge ${inv.syllabusTag === 'JEE 2026 Core' ? 'badge-teal' : 'badge-gold'}`}>
                    {inv.syllabusTag}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--navy-muted)' }}>{inv.signConvention}</div>
                <div style={{ fontSize: 11.5, background: '#F4EDE1', padding: '5px 8px', borderRadius: 5 }}>
                  <strong>Assumptions:</strong> {inv.constraintsNote}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 4 }}>
                  {inv.derivationSteps.map((st, i) => (
                    <div key={i} style={{ background: 'var(--bg-ivory)', padding: '5px 8px', borderRadius: 5, borderLeft: '3px solid var(--teal)' }}>
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--teal)' }}>{st.label}</div>
                      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 13.5, fontWeight: 600 }}>{st.equation}</div>
                      <div style={{ fontSize: 11, color: 'var(--navy-muted)' }}>{st.note}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="panel-card" data-testid="challenge-panel">
              <div className="panel-card-title">
                <span>Graded Practice (22)</span>
                <span className="badge badge-sakura">
                  {Object.values(state.savedChallengeResults).filter(Boolean).length}/22 passed
                </span>
              </div>

              <div className="depth-switcher" style={{ width: '100%' }}>
                {(['lab', 'jee', 'all'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`depth-btn ${challengeFilter === f ? 'active' : ''}`}
                    style={{ flex: 1, minHeight: 30, fontSize: 11 }}
                    onClick={() => setChallengeFilter(f)}
                  >
                    {f === 'lab' ? 'This Lab' : f === 'jee' ? 'JEE (4)' : 'All (22)'}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {filteredChallenges.map((c) => {
                  const passed = state.savedChallengeResults[c.id];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`btn btn-compact ${activeChallenge.id === c.id ? 'active' : ''}`}
                      style={{ minHeight: 30, fontSize: 11, padding: '0 7px' }}
                      onClick={() => {
                        setSelectedChallengeId(c.id);
                        setVariantSeed(0);
                        setInputs({});
                        setMultiInputs({});
                        setFeedback({});
                        setHintLevel(0);
                        setShowSolution(false);
                      }}
                    >
                      {passed ? '✓ ' : ''}{c.label}
                    </button>
                  );
                })}
              </div>

              <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 10.5, color: 'var(--navy-muted)', fontStyle: 'italic' }}>
                  {activeChallenge.practiceNote}
                </div>
                <strong style={{ fontFamily: 'var(--font-serif)', fontSize: 14 }}>
                  {activeChallenge.label}: {activeChallenge.title}
                </strong>
                <div style={{ fontSize: 12.5 }}>{activeVariant.prompt}</div>

                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-compact"
                    onClick={() =>
                      dispatch({
                        type: 'LOAD_INVESTIGATION',
                        investigationId: activeChallenge.isJeeConnected ? 'exp-01' : activeChallenge.investigationId,
                        scene: activeVariant.scene,
                        label: activeChallenge.label,
                        preserveDepth: true,
                      })
                    }
                  >
                    Open in Lab
                  </button>
                  {(activeChallenge.id === 'ch-01a' || activeChallenge.id === 'ch-01b') && (
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => {
                        setVariantSeed((s) => s + 1);
                        setInputs({});
                        setFeedback({});
                        setHintLevel(0);
                        setShowSolution(false);
                      }}
                    >
                      New Variant
                    </button>
                  )}
                </div>

                {activeVariant.fields.map((f) => (
                  <div key={f.key} className="field-group">
                    <label htmlFor={`ch-${f.key}`}>
                      {f.label} {f.kind === 'number' && f.unit ? `(${f.unit})` : ''}
                    </label>
                    {f.kind === 'number' ? (
                      <input
                        id={`ch-${f.key}`}
                        type="text"
                        placeholder="e.g. 1.5 or 5/9"
                        value={inputs[f.key] ?? ''}
                        onChange={(e) => setInputs({ ...inputs, [f.key]: e.target.value })}
                      />
                    ) : (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {f.options.map((opt) => {
                          const arr = multiInputs[f.key] ?? [];
                          const checked = arr.includes(opt.id);
                          return (
                            <label key={opt.id} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const next = checked ? arr.filter((x) => x !== opt.id) : [...arr, opt.id];
                                  setMultiInputs({ ...multiInputs, [f.key]: next });
                                }}
                              />
                              {opt.label}
                            </label>
                          );
                        })}
                      </div>
                    )}
                    {feedback[f.key] && (
                      <div style={{ fontSize: 11, fontWeight: 600, color: feedback[f.key].ok ? 'var(--teal)' : 'var(--danger)' }}>
                        {feedback[f.key].msg}
                      </div>
                    )}
                  </div>
                ))}

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-compact btn-primary" onClick={handleCheckChallenge}>
                    Check Answer
                  </button>
                  <button
                    type="button"
                    className="btn btn-compact"
                    disabled={hintLevel >= activeVariant.hints.length}
                    onClick={() => setHintLevel((h) => h + 1)}
                  >
                    Hint ({hintLevel}/{activeVariant.hints.length})
                  </button>
                  {!state.teacher.hideSolutions && (
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => setShowSolution(!showSolution)}
                    >
                      {showSolution ? 'Hide Solution' : 'Reveal Solution'}
                    </button>
                  )}
                </div>

                {hintLevel > 0 && (
                  <div style={{ background: '#F4EDE1', padding: '6px 8px', borderRadius: 5, fontSize: 12 }}>
                    {activeVariant.hints.slice(0, hintLevel).map((h, i) => (
                      <div key={i}><strong>Hint {i + 1}:</strong> {h}</div>
                    ))}
                  </div>
                )}

                {showSolution && !state.teacher.hideSolutions && (
                  <div style={{ background: 'var(--teal-soft)', padding: '6px 8px', borderRadius: 5, fontSize: 12 }}>
                    <strong>Worked solution:</strong> {activeVariant.workedSolution}
                  </div>
                )}
                {state.teacher.hideSolutions && (
                  <div style={{ fontSize: 11, color: 'var(--navy-muted)' }}>
                    Solutions are hidden by Teacher Mode.
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
