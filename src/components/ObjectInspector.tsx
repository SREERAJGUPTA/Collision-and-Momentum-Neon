import React from 'react';
import { Body, cloneSceneState, pairKey } from '../physics/engine.ts';
import { StudioAction, StudioState } from '../store/studioStore.ts';

interface InspectorProps {
  body: Body;
  state: StudioState;
  dispatch: React.Dispatch<StudioAction>;
  onClose: () => void;
}

export const ObjectInspector: React.FC<InspectorProps> = ({ body, state, dispatch, onClose }) => {
  const locked = state.teacher.lockedVariable;
  const is1D =
    state.liveState.model === 'rigid-1d' ||
    state.liveState.model === 'sticky-1d' ||
    state.liveState.model === 'recoil' ||
    state.liveState.model === 'spring';

  const updateBody = (patch: Partial<Body>, note: string) => {
    const next = cloneSceneState(state.liveState);
    const target = next.bodies.find((b) => b.id === body.id);
    if (!target) return;
    Object.assign(target, patch);
    if (is1D) {
      target.velocity.y = 0;
      target.position.y = 0;
    }
    dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note });
  };

  const speed = Math.hypot(body.velocity.x, body.velocity.y);
  const angleDeg = speed > 1e-12 ? (Math.atan2(body.velocity.y, body.velocity.x) * 180) / Math.PI : 0;

  const otherBody = state.liveState.bodies.find((b) => b.id !== body.id);
  const pk = otherBody ? pairKey(body.id, otherBody.id) : null;
  const pairOverride = pk ? state.liveState.pairRestitutionOverrides[pk] : undefined;

  return (
    <div className="inspector-card" role="dialog" aria-label={`Inspect body ${body.label}`} data-testid="object-inspector">
      <div className="panel-card-title">
        <span>Body {body.label} ({body.kind})</span>
        <button type="button" className="btn btn-compact" onClick={onClose} aria-label="Close inspector">×</button>
      </div>

      <div className="field-row">
        <div className="field-group">
          <label htmlFor="insp-mass">Mass (kg)</label>
          <input
            id="insp-mass"
            type="number"
            step="0.1"
            min="0.1"
            max="10"
            disabled={body.locked || locked === 'mass'}
            value={body.mass}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v > 0) updateBody({ mass: v }, `m_${body.label}=${v} kg`);
            }}
          />
        </div>
        <div className="field-group">
          <label htmlFor="insp-rad">{body.kind === 'cart' ? 'Half-len (m)' : 'Radius (m)'}</label>
          <input
            id="insp-rad"
            type="number"
            step="0.02"
            min="0.05"
            max="0.5"
            disabled={body.locked}
            value={body.radius}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v > 0) updateBody({ radius: v }, `r_${body.label}=${v} m`);
            }}
          />
        </div>
      </div>

      <div className="field-row">
        <div className="field-group">
          <label htmlFor="insp-x">x (m)</label>
          <input
            id="insp-x"
            type="number"
            step="0.1"
            disabled={body.locked}
            value={Number(body.position.x.toFixed(4))}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) updateBody({ position: { ...body.position, x: v } }, `x_${body.label}=${v}`);
            }}
          />
        </div>
        <div className="field-group">
          <label htmlFor="insp-y">y (m)</label>
          <input
            id="insp-y"
            type="number"
            step="0.1"
            disabled={body.locked || is1D}
            value={Number(body.position.y.toFixed(4))}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) updateBody({ position: { ...body.position, y: v } }, `y_${body.label}=${v}`);
            }}
          />
        </div>
      </div>

      <div className="field-row">
        <div className="field-group">
          <label htmlFor="insp-vx">vx (m/s)</label>
          <input
            id="insp-vx"
            type="number"
            step="0.5"
            disabled={body.locked || locked === 'velocity'}
            value={Number(body.velocity.x.toFixed(4))}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) updateBody({ velocity: { ...body.velocity, x: v } }, `vx_${body.label}=${v}`);
            }}
          />
        </div>
        <div className="field-group">
          <label htmlFor="insp-vy">vy (m/s)</label>
          <input
            id="insp-vy"
            type="number"
            step="0.5"
            disabled={body.locked || is1D || locked === 'velocity'}
            value={Number(body.velocity.y.toFixed(4))}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) updateBody({ velocity: { ...body.velocity, y: v } }, `vy_${body.label}=${v}`);
            }}
          />
        </div>
      </div>

      {!is1D && (
        <div className="field-row">
          <div className="field-group">
            <label htmlFor="insp-spd">Speed |v|</label>
            <input
              id="insp-spd"
              type="number"
              step="0.2"
              min="0"
              disabled={body.locked || locked === 'velocity'}
              value={Number(speed.toFixed(3))}
              onChange={(e) => {
                const s = Number(e.target.value);
                if (Number.isFinite(s) && s >= 0) {
                  const rad = (angleDeg * Math.PI) / 180;
                  updateBody({ velocity: { x: s * Math.cos(rad), y: s * Math.sin(rad) } }, `|v|_${body.label}=${s}`);
                }
              }}
            />
          </div>
          <div className="field-group">
            <label htmlFor="insp-ang">Angle (°)</label>
            <input
              id="insp-ang"
              type="number"
              step="5"
              disabled={body.locked || speed < 1e-6 || locked === 'velocity'}
              value={Number(angleDeg.toFixed(1))}
              onChange={(e) => {
                const a = Number(e.target.value);
                if (Number.isFinite(a)) {
                  const rad = (a * Math.PI) / 180;
                  updateBody({ velocity: { x: speed * Math.cos(rad), y: speed * Math.sin(rad) } }, `θ_${body.label}=${a}°`);
                }
              }}
            />
          </div>
        </div>
      )}

      <div className="field-group">
        <label htmlFor="insp-e">Body Restitution e = {body.restitution.toFixed(2)}</label>
        <input
          id="insp-e"
          type="range"
          min="0"
          max="1"
          step="0.05"
          disabled={body.locked || locked === 'restitution'}
          data-testid="insp-restitution-slider"
          value={body.restitution}
          onChange={(e) => {
            const val = Number(e.target.value);
            const next = cloneSceneState(state.liveState);
            // Update both body and pair override cleanly when 2-body lab
            const target = next.bodies.find((b) => b.id === body.id);
            if (target) target.restitution = val;
            if (next.bodies.length === 2) {
              const other = next.bodies.find((b) => b.id !== body.id);
              if (other) next.pairRestitutionOverrides[pairKey(body.id, other.id)] = val;
            }
            dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `e=${val.toFixed(2)}` });
          }}
        />
      </div>

      {otherBody && pk && (
        <div style={{ fontSize: 11, color: 'var(--navy-muted)' }}>
          Pair ({body.label}, {otherBody.label}) rule: <strong>{state.liveState.defaultRestitutionRule}</strong>
          {pairOverride !== undefined ? ` · override = ${pairOverride.toFixed(2)}` : ''}
        </div>
      )}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-compact"
          onClick={() => updateBody({ locked: !body.locked }, `${body.label} ${body.locked ? 'unlocked' : 'locked'}`)}
        >
          {body.locked ? 'Unlock' : 'Lock'}
        </button>
        <button
          type="button"
          className="btn btn-compact"
          onClick={() => dispatch({ type: 'DUPLICATE_SELECTED' })}
        >
          Duplicate
        </button>
        <button
          type="button"
          className="btn btn-compact btn-danger"
          onClick={() => dispatch({ type: 'DELETE_SELECTED' })}
        >
          Delete
        </button>
      </div>
    </div>
  );
};

interface ListModalProps {
  state: StudioState;
  dispatch: React.Dispatch<StudioAction>;
  onClose: () => void;
}

export const AccessibleObjectListModal: React.FC<ListModalProps> = ({ state, dispatch, onClose }) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Accessible object list" onClick={onClose}>
      <div className="modal-sheet" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Accessible Object List</h2>
          <button type="button" className="btn btn-compact" onClick={onClose}>Close ×</button>
        </div>
        <div className="modal-body">
          {state.liveState.bodies.length === 0 ? (
            <p style={{ color: 'var(--navy-muted)' }}>No bodies placed yet. Select Cart, Puck, or Clay from the Parts Rail to add one.</p>
          ) : (
            state.liveState.bodies.map((b) => (
              <div
                key={b.id}
                className="panel-card"
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
              >
                <div>
                  <strong>{b.label}</strong> ({b.kind}) · {b.mass} kg
                  <div className="tabular" style={{ fontSize: 12, color: 'var(--navy-muted)' }}>
                    r = ({b.position.x.toFixed(2)}, {b.position.y.toFixed(2)}) m · v = ({b.velocity.x.toFixed(2)}, {b.velocity.y.toFixed(2)}) m/s · e = {b.restitution.toFixed(2)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button
                    type="button"
                    className="btn btn-compact"
                    onClick={() => {
                      const next = cloneSceneState(state.liveState);
                      const t = next.bodies.find((x) => x.id === b.id);
                      if (t) t.position.x -= 0.1;
                      dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `Nudged ${b.label} left` });
                    }}
                    aria-label={`Move ${b.label} left 0.1 m`}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className="btn btn-compact"
                    onClick={() => {
                      const next = cloneSceneState(state.liveState);
                      const t = next.bodies.find((x) => x.id === b.id);
                      if (t) t.position.x += 0.1;
                      dispatch({ type: 'APPLY_SCENE_EDIT', nextScene: next, note: `Nudged ${b.label} right` });
                    }}
                    aria-label={`Move ${b.label} right 0.1 m`}
                  >
                    →
                  </button>
                  <button
                    type="button"
                    className="btn btn-compact btn-primary"
                    onClick={() => {
                      dispatch({ type: 'INSPECT_BODY', bodyId: b.id });
                      onClose();
                    }}
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
