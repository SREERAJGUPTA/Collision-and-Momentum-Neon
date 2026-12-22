import React, { useState } from 'react';
import { INVESTIGATION_MAP } from '../experiments/investigations.ts';
import {
  DepthLevel,
  OverlayFlags,
  StudioAction,
  StudioState,
  VisualTheme,
} from '../store/studioStore.ts';

interface Props {
  state: StudioState;
  dispatch: React.Dispatch<StudioAction>;
  onOpenLabIndex: () => void;
  onResetOfflineCache: () => void;
}

export const HeaderBar: React.FC<Props> = ({
  state,
  dispatch,
  onOpenLabIndex,
  onResetOfflineCache,
}) => {
  const [openMenu, setOpenMenu] = useState<'none' | 'teacher' | 'view'>('none');
  const inv = INVESTIGATION_MAP[state.activeInvestigationId];
  const title = inv ? `${inv.number} · ${inv.shortTitle}` : state.liveState.title;

  const depths: { id: DepthLevel; label: string }[] = [
    { id: 'explore', label: 'Explore' },
    { id: 'measure', label: 'Measure' },
    { id: 'explain', label: 'Explain' },
  ];

  const overlayItems: { key: keyof OverlayFlags; label: string }[] = [
    { key: 'velocity', label: 'Velocity vectors (v)' },
    { key: 'momentum', label: 'Momentum vectors (p)' },
    { key: 'acceleration', label: 'Acceleration (a)' },
    { key: 'com', label: 'Centre of mass (COM)' },
    { key: 'arithmeticMean', label: 'Arithmetic midpoint' },
    { key: 'trails', label: 'Motion trails' },
    { key: 'normal', label: 'Contact normal (n)' },
    { key: 'impulse', label: 'Impulse arrows (J)' },
    { key: 'ghostContact', label: 'Ghost 1st contact (2D)' },
    { key: 'gridSnap', label: 'Snap to 0.1 m grid' },
  ];

  return (
    <header className="header-bar" role="banner">
      <div className="brand-group">
        <img src="./assets/sakura-icon.svg" alt="" className="brand-crest" width={30} height={30} />
        <div className="brand-titles">
          <span className="brand-eyebrow">Sakura Atelier</span>
          <span className="brand-title" title={title}>{title}</span>
        </div>
        <button
          type="button"
          className="btn btn-compact"
          onClick={onOpenLabIndex}
          aria-label="Open investigations index"
          data-testid="btn-lab-index"
        >
          Labs (9)
        </button>
      </div>

      <nav className="depth-switcher" aria-label="Learning depth">
        {depths.map((d) => (
          <button
            key={d.id}
            type="button"
            className={`depth-btn ${state.depth === d.id ? 'active' : ''}`}
            aria-pressed={state.depth === d.id}
            data-testid={`depth-${d.id}`}
            onClick={() => dispatch({ type: 'SET_DEPTH', depth: d.id })}
          >
            {d.label}
          </button>
        ))}
      </nav>

      <div className="header-actions">
        <button
          type="button"
          className="btn btn-compact"
          disabled={state.undoStack.length === 0}
          onClick={() => dispatch({ type: 'UNDO' })}
          title="Undo edit (Ctrl+Z)"
          aria-label="Undo edit"
          data-testid="btn-undo"
        >
          Undo
        </button>
        <button
          type="button"
          className="btn btn-compact"
          disabled={state.redoStack.length === 0}
          onClick={() => dispatch({ type: 'REDO' })}
          title="Redo edit (Ctrl+Y)"
          aria-label="Redo edit"
          data-testid="btn-redo"
        >
          Redo
        </button>
        <button
          type="button"
          className={`btn btn-compact ${openMenu === 'view' ? 'active' : ''}`}
          aria-expanded={openMenu === 'view'}
          onClick={() => setOpenMenu(openMenu === 'view' ? 'none' : 'view')}
          data-testid="btn-view-menu"
        >
          View
        </button>
        <button
          type="button"
          className={`btn btn-compact ${openMenu === 'teacher' ? 'active' : ''}`}
          aria-expanded={openMenu === 'teacher'}
          onClick={() => setOpenMenu(openMenu === 'teacher' ? 'none' : 'teacher')}
          data-testid="btn-teacher-menu"
        >
          Teacher
        </button>
        <button
          type="button"
          className={`btn btn-compact ${state.dockOpen ? 'active' : ''}`}
          onClick={() => dispatch({ type: 'SET_DOCK_OPEN', open: !state.dockOpen })}
          aria-label={state.dockOpen ? 'Hide instruments panel' : 'Show instruments panel'}
          data-testid="btn-toggle-dock"
        >
          {state.dockOpen ? 'Hide Panel' : 'Measure Panel'}
        </button>
        <button
          type="button"
          className="btn btn-compact"
          onClick={() => dispatch({ type: 'SET_IMMERSIVE', immersive: true })}
          aria-label="Enter immersive full-screen bench"
          data-testid="btn-immersive"
        >
          Immersive
        </button>
      </div>

      {openMenu === 'view' && (
        <div className="popover-panel" role="dialog" aria-label="View and accessibility settings">
          <h3 className="panel-card-title">
            View &amp; Accessibility
            <button type="button" className="btn btn-compact" onClick={() => setOpenMenu('none')} aria-label="Close">×</button>
          </h3>
          <div className="field-group">
            <label htmlFor="theme-select">Contrast Mode</label>
            <select
              id="theme-select"
              value={state.theme}
              onChange={(e) => dispatch({ type: 'SET_THEME', theme: e.target.value as VisualTheme })}
              data-testid="select-theme"
            >
              <option value="standard">Standard Sakura Atelier</option>
              <option value="high-contrast">High Contrast (Projector)</option>
              <option value="greyscale">Greyscale Check</option>
            </select>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', minHeight: 32 }}>
            <input
              type="checkbox"
              checked={state.reducedMotion}
              onChange={(e) => dispatch({ type: 'SET_REDUCED_MOTION', reduced: e.target.checked })}
              data-testid="chk-reduced-motion"
            />
            Reduced motion (remove decoration)
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', minHeight: 32 }}>
            <input
              type="checkbox"
              checked={state.showTrailBlur}
              onChange={() => dispatch({ type: 'TOGGLE_TRAIL_BLUR' })}
            />
            Playback motion blur (off on diagrams)
          </label>
          <div className="field-group">
            <label htmlFor="units-select">Display Units</label>
            <select
              id="units-select"
              value={state.units}
              onChange={(e) => dispatch({ type: 'SET_UNITS', units: e.target.value as 'SI' | 'cm-g' })}
            >
              <option value="SI">SI (m, s, kg, N, J)</option>
              <option value="cm-g">CGS readout (cm, s, g) · SI internal</option>
            </select>
          </div>
          <div className="part-divider" style={{ width: '100%' }} />
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--navy-muted)' }}>Overlays</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 2, maxHeight: 190, overflowY: 'auto' }}>
            {overlayItems.map((it) => (
              <label key={it.key} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer', minHeight: 26 }}>
                <input
                  type="checkbox"
                  checked={state.overlays[it.key]}
                  onChange={() => dispatch({ type: 'TOGGLE_OVERLAY', key: it.key })}
                />
                {it.label}
              </label>
            ))}
          </div>
          <button type="button" className="btn btn-compact" onClick={onResetOfflineCache}>
            Refresh Offline Cache
          </button>
        </div>
      )}

      {openMenu === 'teacher' && (
        <div className="popover-panel" role="dialog" aria-label="Teacher controls">
          <h3 className="panel-card-title">
            Teacher Controls
            <button type="button" className="btn btn-compact" onClick={() => setOpenMenu('none')} aria-label="Close">×</button>
          </h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', minHeight: 36 }}>
            <input
              type="checkbox"
              checked={state.teacher.hideSolutions}
              onChange={(e) => dispatch({ type: 'SET_TEACHER', patch: { hideSolutions: e.target.checked } })}
              data-testid="chk-hide-solutions"
            />
            Hide worked solutions &amp; answers
          </label>
          <div className="field-group">
            <label htmlFor="lock-var-select">Lock Variable</label>
            <select
              id="lock-var-select"
              value={state.teacher.lockedVariable}
              onChange={(e) =>
                dispatch({
                  type: 'SET_TEACHER',
                  patch: { lockedVariable: e.target.value as StudioState['teacher']['lockedVariable'] },
                })
              }
            >
              <option value="none">None (full editing)</option>
              <option value="mass">Lock mass (m)</option>
              <option value="velocity">Lock velocity (v)</option>
              <option value="restitution">Lock restitution (e)</option>
            </select>
          </div>
          <button
            type="button"
            className="btn btn-accent"
            onClick={() => {
              dispatch({ type: 'RESET_TRIAL' });
              setOpenMenu('none');
            }}
          >
            Reset to Initial Trial
          </button>
        </div>
      )}
    </header>
  );
};
