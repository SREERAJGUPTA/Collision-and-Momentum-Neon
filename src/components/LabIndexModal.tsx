import React from 'react';
import {
  INVESTIGATIONS,
  buildManyBodySandbox,
} from '../experiments/investigations.ts';
import { StudioAction } from '../store/studioStore.ts';

interface Props {
  activeInvestigationId: string;
  dispatch: React.Dispatch<StudioAction>;
  onClose: () => void;
}

export const LabIndexModal: React.FC<Props> = ({ activeInvestigationId, dispatch, onClose }) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Investigations Index" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Nine Editable Investigations</h2>
            <div style={{ fontSize: 12, color: 'var(--navy-muted)' }}>
              2026 JEE Advanced baseline · 18 module challenges + 4 connected JEE challenges (22 total)
            </div>
          </div>
          <button type="button" className="btn btn-compact" onClick={onClose} aria-label="Close labs index">
            Close ×
          </button>
        </div>
        <div className="modal-body">
          <div className="lab-grid">
            {INVESTIGATIONS.map((inv) => (
              <button
                key={inv.id}
                type="button"
                className={`lab-card ${activeInvestigationId === inv.id ? 'active' : ''}`}
                data-testid={`lab-card-${inv.id}`}
                onClick={() => {
                  dispatch({ type: 'LOAD_INVESTIGATION', investigationId: inv.id, preserveDepth: true });
                  onClose();
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="lab-num">LAB {inv.number}</span>
                  <span className={`badge ${inv.syllabusTag === 'JEE 2026 Core' ? 'badge-teal' : 'badge-gold'}`}>
                    {inv.syllabusTag === 'JEE 2026 Core' ? 'Core' : 'Enrichment'}
                  </span>
                </div>
                <span className="lab-name">{inv.title}</span>
                <span className="lab-sub">{inv.subtitle}</span>
              </button>
            ))}

            <button
              type="button"
              className={`lab-card ${activeInvestigationId === 'blank-sandbox' ? 'active' : ''}`}
              data-testid="lab-card-blank"
              onClick={() => {
                dispatch({ type: 'LOAD_BLANK_SANDBOX' });
                onClose();
              }}
            >
              <span className="lab-num">SANDBOX</span>
              <span className="lab-name">Blank Unrestricted Bench</span>
              <span className="lab-sub">Place carts, pucks, clay, and walls freely.</span>
            </button>

            <button
              type="button"
              className="lab-card"
              data-testid="lab-card-30"
              onClick={() => {
                dispatch({
                  type: 'LOAD_INVESTIGATION',
                  investigationId: 'exp-08',
                  scene: buildManyBodySandbox(30, 2026),
                  label: '30-body active sandbox',
                  preserveDepth: true,
                });
                onClose();
              }}
            >
              <span className="lab-num">BENCHMARK</span>
              <span className="lab-name">30-Body Active Sandbox</span>
              <span className="lab-sub">Swept CCD multi-collision arena.</span>
            </button>

            <button
              type="button"
              className="lab-card"
              data-testid="lab-card-60"
              onClick={() => {
                dispatch({
                  type: 'LOAD_INVESTIGATION',
                  investigationId: 'exp-08',
                  scene: buildManyBodySandbox(60, 2026),
                  label: '60-body stress scene',
                  preserveDepth: true,
                });
                onClose();
              }}
            >
              <span className="lab-num">STRESS</span>
              <span className="lab-name">60-Body Stress Scene</span>
              <span className="lab-sub">High-density performance stress test.</span>
            </button>
          </div>
          <div style={{ fontSize: 12, color: 'var(--navy-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
            <strong>Connected JEE Practice (4 problems):</strong> Open any lab and switch to <em>Explain → Practice</em> to attempt all 22 graded tasks with live scene links, unit checks, hints, and worked solutions.
          </div>
        </div>
      </div>
    </div>
  );
};
