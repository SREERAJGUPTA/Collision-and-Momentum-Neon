import React from 'react';
import { StudioAction, StudioState, getActiveBranch } from '../store/studioStore.ts';

interface Props {
  state: StudioState;
  dispatch: React.Dispatch<StudioAction>;
}

const RATES = [0.05, 0.1, 0.25, 0.5, 1, 2, 4];

export const ReplayBar: React.FC<Props> = ({ state, dispatch }) => {
  const branch = getActiveBranch(state);
  const tMin = branch.initialSnapshot.time;
  const tMax = Math.max(tMin + 0.001, branch.duration);
  const hasEvents = branch.events.length > 0;
  const nearEvent = branch.events.find((ev) => Math.abs(ev.time - state.scrubTime) < 0.015);

  const handleResetConfirm = () => {
    if (branch.duration > 20 && !window.confirm(`Clear recorded ${branch.duration.toFixed(1)} s trial history and reset to t = 0?`)) {
      return;
    }
    dispatch({ type: 'RESET_TRIAL' });
  };

  return (
    <footer className="replay-bar" role="region" aria-label="Replay timeline and playback controls">
      <button
        type="button"
        className="btn play-cta"
        onClick={() => dispatch({ type: 'SET_PLAYING', playing: !state.playing })}
        data-testid="btn-play-pause"
        aria-label={state.playing ? 'Pause simulation' : 'Play simulation'}
      >
        {state.playing ? '❚❚ Pause' : '▶ Play'}
      </button>

      <button
        type="button"
        className="btn btn-compact"
        onClick={() => dispatch({ type: 'JUMP_START' })}
        title="Jump to initial conditions (t = 0)"
        aria-label="Jump to start"
        data-testid="btn-jump-start"
      >
        |◀
      </button>

      <button
        type="button"
        className="btn btn-compact"
        onClick={() => dispatch({ type: 'STEP_ONCE', dt: 1 / 60 })}
        title="Step forward one physics frame (1/60 s)"
        aria-label="Step forward one frame"
        data-testid="btn-step-frame"
      >
        +1/60
      </button>

      <button
        type="button"
        className="btn btn-compact"
        disabled={!hasEvents}
        onClick={() => dispatch({ type: 'JUMP_EVENT', direction: 'prev' })}
        title="Previous collision event"
        aria-label="Previous collision"
        data-testid="btn-prev-event"
      >
        ‹Hit
      </button>

      <button
        type="button"
        className="btn btn-compact"
        disabled={!hasEvents}
        onClick={() => dispatch({ type: 'JUMP_EVENT', direction: 'next' })}
        title="Next collision event"
        aria-label="Next collision"
        data-testid="btn-next-event"
      >
        Hit›
      </button>

      {hasEvents && (
        <div className="depth-switcher" aria-label="Discontinuity side">
          <button
            type="button"
            className={`depth-btn ${state.discontinuitySide === 'before' ? 'active' : ''}`}
            style={{ minHeight: 32, padding: '0 8px', fontSize: 11.5 }}
            onClick={() => dispatch({ type: 'SET_DISCONTINUITY_SIDE', side: 'before' })}
            title="Inspect exact pre-impact state (t−)"
            data-testid="btn-side-before"
          >
            t−
          </button>
          <button
            type="button"
            className={`depth-btn ${state.discontinuitySide === 'after' ? 'active' : ''}`}
            style={{ minHeight: 32, padding: '0 8px', fontSize: 11.5 }}
            onClick={() => dispatch({ type: 'SET_DISCONTINUITY_SIDE', side: 'after' })}
            title="Inspect exact post-impact state (t+)"
            data-testid="btn-side-after"
          >
            t+
          </button>
        </div>
      )}

      <div className="scrubber-wrap">
        <div className="scrubber-track-container">
          <input
            type="range"
            className="scrubber-range"
            aria-label="Replay timeline scrubber"
            data-testid="timeline-scrubber"
            min={tMin}
            max={tMax}
            step={0.001}
            value={Math.min(tMax, Math.max(tMin, state.scrubTime))}
            onChange={(e) => dispatch({ type: 'SCRUB_TO', time: Number(e.target.value) })}
          />
          {branch.events.slice(0, 20).map((ev) => {
            const pct = ((ev.time - tMin) / (tMax - tMin)) * 100;
            return (
              <span
                key={ev.id}
                className="scrubber-marker"
                style={{ left: `${Math.max(0, Math.min(100, pct))}%` }}
                title={`Impact at ${ev.time.toFixed(3)} s`}
              />
            );
          })}
          {branch.editMarkers.map((em, i) => {
            const pct = ((em.time - tMin) / (tMax - tMin)) * 100;
            return (
              <span
                key={i}
                className="scrubber-marker edit"
                style={{ left: `${Math.max(0, Math.min(100, pct))}%` }}
                title={`Branch edit: ${em.note}`}
              />
            );
          })}
        </div>
        <div className="scrubber-meta tabular">
          <span>
            Model t = <strong data-testid="readout-time">{state.liveState.time.toFixed(3)} s</strong>
            {nearEvent ? ` · @ Impact (${state.discontinuitySide === 'before' ? 't−' : 't+'})` : ''}
          </span>
          <span>
            {branch.events.length} event{branch.events.length === 1 ? '' : 's'} · {branch.duration.toFixed(2)} s
            {branch.denseTrimmed ? ' · (60s dense window)' : ''}
          </span>
        </div>
      </div>

      <select
        aria-label="Playback speed"
        data-testid="select-rate"
        value={state.playbackRate}
        onChange={(e) => dispatch({ type: 'SET_PLAYBACK_RATE', rate: Number(e.target.value) })}
        style={{
          minHeight: 38,
          padding: '0 6px',
          borderRadius: 6,
          border: '1px solid var(--border-subtle)',
          background: 'var(--surface-elevated)',
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {RATES.map((r) => (
          <option key={r} value={r}>{r}×</option>
        ))}
      </select>

      {state.branches.length > 1 && (
        <select
          aria-label="Active trial branch"
          data-testid="select-branch"
          value={state.activeBranchId}
          onChange={(e) => dispatch({ type: 'SELECT_BRANCH', branchId: e.target.value })}
          style={{
            minHeight: 38,
            maxWidth: 165,
            padding: '0 6px',
            borderRadius: 6,
            border: '1px solid var(--champagne-gold)',
            background: '#F4EDE1',
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {state.branches.map((b) => (
            <option key={b.id} value={b.id}>{b.label}</option>
          ))}
        </select>
      )}

      <button
        type="button"
        className="btn btn-compact"
        onClick={handleResetConfirm}
        title="Reset trial to t = 0"
        data-testid="btn-reset"
      >
        Reset
      </button>
    </footer>
  );
};
