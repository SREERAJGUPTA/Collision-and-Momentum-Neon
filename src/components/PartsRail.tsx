import React from 'react';
import { buildSpringScene } from '../experiments/investigations.ts';
import { StudioAction, StudioState } from '../store/studioStore.ts';

interface Props {
  state: StudioState;
  dispatch: React.Dispatch<StudioAction>;
  onOpenObjectList: () => void;
}

export const PartsRail: React.FC<Props> = ({ state, dispatch, onOpenObjectList }) => {
  const tools: { id: StudioState['activePlacementTool']; label: string; icon: string }[] = [
    { id: 'cart', label: 'Cart', icon: '▭' },
    { id: 'puck', label: 'Puck', icon: '◯' },
    { id: 'clay', label: 'Clay', icon: '◉' },
    { id: 'wall', label: 'Wall', icon: '┃' },
  ];

  const isCompliant = state.liveState.model === 'cradle' || state.liveState.model === 'compliant-wall';

  return (
    <aside className="parts-rail" aria-label="Parts tray">
      <div className="parts-rail-label">Parts</div>
      {tools.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`part-tile ${state.activePlacementTool === t.id ? 'active' : ''}`}
          aria-pressed={state.activePlacementTool === t.id}
          disabled={isCompliant && t.id !== 'wall'}
          title={
            isCompliant && t.id !== 'wall'
              ? 'Switch to a rigid lab or Blank Bench to place free bodies.'
              : `Select ${t.label}, then tap canvas to place (tray stays open)`
          }
          data-testid={`part-${t.id}`}
          onClick={() =>
            dispatch({
              type: 'SET_PLACEMENT_TOOL',
              tool: state.activePlacementTool === t.id ? 'none' : t.id,
            })
          }
        >
          <span style={{ fontSize: 17, lineHeight: 1 }}>{t.icon}</span>
          <span>{t.label}</span>
        </button>
      ))}

      <button
        type="button"
        className="part-tile"
        title="Load collinear spring pair preset"
        data-testid="part-spring-pair"
        onClick={() =>
          dispatch({
            type: 'LOAD_INVESTIGATION',
            investigationId: 'exp-06',
            scene: buildSpringScene(200, 0.1, 'release'),
            label: 'Spring pair',
            preserveDepth: true,
          })
        }
      >
        <span style={{ fontSize: 15, lineHeight: 1 }}>⌇⌇</span>
        <span>Spring</span>
      </button>

      <div className="part-divider" />
      <div className="parts-rail-label">Edit</div>

      <button
        type="button"
        className={`part-tile ${state.launcherMode ? 'active' : ''}`}
        aria-pressed={state.launcherMode}
        title="Toggle pull-back launcher velocity control"
        onClick={() => dispatch({ type: 'SET_LAUNCHER_MODE', enabled: !state.launcherMode })}
      >
        <span style={{ fontSize: 15, lineHeight: 1 }}>↖</span>
        <span>Launch</span>
      </button>

      <button
        type="button"
        className="part-tile"
        disabled={state.selectedBodyIds.length === 0}
        onClick={() => dispatch({ type: 'DUPLICATE_SELECTED' })}
        title="Duplicate selected body"
      >
        <span style={{ fontSize: 15, lineHeight: 1 }}>⧉</span>
        <span>Clone</span>
      </button>

      <button
        type="button"
        className="part-tile"
        disabled={state.selectedBodyIds.length === 0}
        onClick={() => dispatch({ type: 'DELETE_SELECTED' })}
        title="Delete selected body (Delete key)"
        data-testid="btn-delete-selected"
      >
        <span style={{ fontSize: 15, lineHeight: 1, color: state.selectedBodyIds.length ? 'var(--danger)' : undefined }}>✕</span>
        <span>Delete</span>
      </button>

      <div className="part-divider" />
      <button
        type="button"
        className="part-tile"
        onClick={onOpenObjectList}
        data-testid="btn-object-list"
        title="Accessible object list & keyboard placement"
      >
        <span style={{ fontSize: 14, lineHeight: 1 }}>☰</span>
        <span>Objects ({state.liveState.bodies.length})</span>
      </button>
    </aside>
  );
};
