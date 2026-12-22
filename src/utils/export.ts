import {
  CollisionEvent,
  ObserverFrame,
  SceneState,
  computeSystemMetrics,
  createEnergyBaseline,
  cloneSceneState,
} from '../physics/engine.ts';
import { TrialBranch, buildBranchTimeSeries } from '../store/history.ts';

/**
 * Export utilities (Pages 7, 22):
 *  - Exact CSV export containing both t− (pre-impact) and t+ (post-impact) rows for every event
 *  - Labelled SVG snapshot export with scale bar, timestamp, active model, and P/K summary
 *  - Labelled PNG export rendered cleanly from the live simulation canvas
 */

function escapeCsv(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateBranchCsv(branch: TrialBranch, observerFrame?: ObserverFrame): string {
  const vxF = observerFrame?.velocity.x ?? 0;
  const vyF = observerFrame?.velocity.y ?? 0;
  const header = [
    'record_type',
    'time_s',
    'side',
    'event_id',
    'participants',
    'restitution',
    'impulse_mag_Ns',
    'impulse_x_Ns',
    'impulse_y_Ns',
    'modelled_duration_s',
    'peak_force_N',
    'Px_kgms',
    'Py_kgms',
    'K_J',
    'E_dissipated_J',
    'Rcm_x_m',
    'Rcm_y_m',
    'Vcm_x_ms',
    'Vcm_y_ms',
    'external_Jx_Ns',
    'external_Jy_Ns',
    'body_velocities_ms',
  ];

  const lines: string[] = [header.join(',')];
  const bodyIds = Array.from(new Set(branch.initialSnapshot.bodies.map((b) => b.id)));

  // Initial state row
  const m0 = computeSystemMetrics(branch.initialSnapshot, undefined, observerFrame);
  lines.push(
    [
      'sample',
      branch.initialSnapshot.time.toFixed(6),
      'initial',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      m0.momentum.x.toFixed(6),
      m0.momentum.y.toFixed(6),
      m0.kineticEnergy.toFixed(6),
      m0.dissipatedEnergy.toFixed(6),
      m0.comPosition ? m0.comPosition.x.toFixed(6) : 'undefined',
      m0.comPosition ? m0.comPosition.y.toFixed(6) : 'undefined',
      m0.comVelocity ? m0.comVelocity.x.toFixed(6) : 'undefined',
      m0.comVelocity ? m0.comVelocity.y.toFixed(6) : 'undefined',
      m0.externalImpulse.x.toFixed(6),
      m0.externalImpulse.y.toFixed(6),
      bodyIds.map((id) => {
        const b = branch.initialSnapshot.bodies.find((x) => x.id === id);
        return b ? `${b.label}=(${(b.velocity.x - vxF).toFixed(4)},${(b.velocity.y - vyF).toFixed(4)})` : '';
      }).filter(Boolean).join('; '),
    ].map(escapeCsv).join(','),
  );

  // Exact event-side rows (t- and t+)
  for (const ev of branch.events) {
    const pushSide = (side: 'pre-impact' | 'post-impact', snap: CollisionEvent['pre']) => {
      const mTotal = branch.initialSnapshot.bodies.reduce((sum, b) => sum + b.mass, 0);
      const px = snap.systemMomentum.x - mTotal * vxF;
      const py = snap.systemMomentum.y - mTotal * vyF;
      const vStr = Object.entries(snap.velocities)
        .map(([id, v]) => `${id}=(${(v.x - vxF).toFixed(4)},${(v.y - vyF).toFixed(4)})`)
        .join('; ');
      lines.push(
        [
          'event',
          ev.time.toFixed(6),
          side,
          ev.id,
          ev.participantLabels.join(' & '),
          ev.restitution.toFixed(4),
          ev.impulseMagnitude.toFixed(6),
          ev.impulseVectorA.x.toFixed(6),
          ev.impulseVectorA.y.toFixed(6),
          ev.modelledDuration.toFixed(6),
          ev.peakForce === null ? 'N/A (rigid)' : ev.peakForce.toFixed(6),
          px.toFixed(6),
          py.toFixed(6),
          snap.systemKinetic.toFixed(6),
          ev.dissipatedEnergy.toFixed(6),
          snap.comPosition ? snap.comPosition.x.toFixed(6) : 'undefined',
          snap.comPosition ? snap.comPosition.y.toFixed(6) : 'undefined',
          snap.comVelocity ? (snap.comVelocity.x - vxF).toFixed(6) : 'undefined',
          snap.comVelocity ? (snap.comVelocity.y - vyF).toFixed(6) : 'undefined',
          ev.externalImpulse.x.toFixed(6),
          ev.externalImpulse.y.toFixed(6),
          vStr,
        ].map(escapeCsv).join(','),
      );
    };
    pushSide('pre-impact', ev.pre);
    pushSide('post-impact', ev.post);
  }

  // Regular trajectory samples
  const series = buildBranchTimeSeries(branch).filter((r) => !r.isDiscontinuity);
  for (const row of series) {
    lines.push(
      [
        'sample',
        row.time.toFixed(6),
        'state',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        row.px.toFixed(6),
        row.py.toFixed(6),
        row.K.toFixed(6),
        row.E_diss.toFixed(6),
        row.comX === null ? 'undefined' : row.comX.toFixed(6),
        row.comY === null ? 'undefined' : row.comY.toFixed(6),
        row.vcmX === null ? 'undefined' : row.vcmX.toFixed(6),
        row.vcmY === null ? 'undefined' : row.vcmY.toFixed(6),
        '',
        '',
        '',
      ].map(escapeCsv).join(','),
    );
  }

  return lines.join('\n');
}

export function triggerTextDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Generate a clean, self-contained, labelled SVG snapshot of the current scene */
export function generateSceneSvg(state: SceneState, observerFrame?: ObserverFrame): string {
  const m = computeSystemMetrics(state, undefined, observerFrame);
  const W = 900;
  const H = 440;
  const scale = 120; // px per m
  const cx = W / 2;
  const cy = H / 2 + 10;

  const toX = (x: number) => cx + x * scale;
  const toY = (y: number) => cy - y * scale;

  const bodySvgs = state.bodies
    .map((b) => {
      const bx = toX(b.position.x);
      const by = toY(b.position.y);
      const r = Math.max(12, b.radius * scale);
      const vx = b.velocity.x - (observerFrame?.velocity.x ?? 0);
      const vy = b.velocity.y - (observerFrame?.velocity.y ?? 0);
      const vLen = Math.hypot(vx, vy) * 28;
      const ax = bx + vx * 28;
      const ay = by - vy * 28;
      const dash = b.pattern === 'dashed' ? 'stroke-dasharray="6 4"' : b.pattern === 'dotted' ? 'stroke-dasharray="2 3"' : '';
      const shape =
        b.kind === 'cart'
          ? `<rect x="${bx - r}" y="${by - r * 0.48}" width="${r * 2}" height="${r * 0.96}" rx="6" fill="#FFF9F0" stroke="#15283D" stroke-width="2" ${dash}/>`
          : `<circle cx="${bx}" cy="${by}" r="${r}" fill="${b.kind === 'clay' ? '#E8B7C8' : '#FFF9F0'}" stroke="#15283D" stroke-width="2" ${dash}/>`;
      const arrow =
        vLen > 4
          ? `<line x1="${bx}" y1="${by}" x2="${ax}" y2="${ay}" stroke="#126862" stroke-width="2.5" marker-end="url(#arrowV)"/>`
          : '';
      return `${shape}${arrow}<text x="${bx}" y="${by + 4}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" font-weight="700" fill="#15283D">${b.label}</text><text x="${bx}" y="${by + r * 0.72 + 16}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10" fill="#15283D">${b.mass.toFixed(2)} kg · v=(${vx.toFixed(2)}, ${vy.toFixed(2)}) m/s</text>`;
    })
    .join('\n  ');

  const wallSvgs = state.walls
    .map((w) => {
      const x1 = toX(w.x1);
      const y1 = toY(w.y1);
      const x2 = toX(w.x2);
      const y2 = toY(w.y2);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#C6A77B" stroke-width="5" stroke-linecap="round"/>`;
    })
    .join('\n  ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <marker id="arrowV" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#126862"/>
    </marker>
  </defs>
  <rect width="${W}" height="${H}" fill="#F8F5EF"/>
  <rect x="20" y="54" width="${W - 40}" height="${H - 118}" rx="10" fill="#FFF9F0" stroke="#C6A77B" stroke-width="1.5"/>
  <line x1="40" y1="${cy}" x2="${W - 40}" y2="${cy}" stroke="#C6A77B" stroke-width="1" stroke-dasharray="4 4"/>
  <text x="28" y="34" font-family="Georgia, serif" font-size="18" font-weight="600" fill="#15283D">Sakura Atelier — ${state.title}</text>
  <text x="${W - 28}" y="34" text-anchor="end" font-family="system-ui, sans-serif" font-size="12" fill="#126862">Model: ${state.model} · t = ${state.time.toFixed(4)} s · +x right, +y up</text>
  ${wallSvgs}
  ${bodySvgs}
  <line x1="40" y1="${H - 36}" x2="${40 + scale}" y2="${H - 36}" stroke="#15283D" stroke-width="2"/>
  <line x1="40" y1="${H - 41}" x2="40" y2="${H - 31}" stroke="#15283D" stroke-width="2"/>
  <line x1="${40 + scale}" y1="${H - 41}" x2="${40 + scale}" y2="${H - 31}" stroke="#15283D" stroke-width="2"/>
  <text x="${40 + scale / 2}" y="${H - 44}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" fill="#15283D">1.00 m</text>
  <text x="${W - 28}" y="${H - 32}" text-anchor="end" font-family="system-ui, sans-serif" font-size="12" fill="#15283D">P = (${m.momentum.x.toFixed(3)}, ${m.momentum.y.toFixed(3)}) kg·m/s · K = ${m.kineticEnergy.toFixed(3)} J · E_diss = ${m.dissipatedEnergy.toFixed(3)} J</text>
</svg>`;
}

/** Export labelled PNG from the live HTMLCanvasElement with header/footer metadata banner */
export function exportLabelledPngFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  state: SceneState,
  observerFrame?: ObserverFrame,
): void {
  const m = computeSystemMetrics(state, undefined, observerFrame);
  const padTop = 52;
  const padBottom = 46;
  const out = document.createElement('canvas');
  out.width = sourceCanvas.width;
  out.height = sourceCanvas.height + padTop + padBottom;
  const ctx = out.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F8F5EF';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(sourceCanvas, 0, padTop);

  // Top bar
  ctx.fillStyle = '#15283D';
  ctx.font = '600 18px Georgia, serif';
  ctx.fillText(`Sakura Atelier — ${state.title}`, 20, 32);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#126862';
  const rightMeta = `Model: ${state.model} · t = ${state.time.toFixed(4)} s · ${observerFrame?.label ?? 'Lab Frame'}`;
  ctx.textAlign = 'right';
  ctx.fillText(rightMeta, out.width - 20, 32);

  // Bottom ledger bar
  ctx.textAlign = 'left';
  ctx.fillStyle = '#15283D';
  ctx.font = '13px system-ui, sans-serif';
  const ledger = `P = (${m.momentum.x.toFixed(3)}, ${m.momentum.y.toFixed(3)}) kg·m/s  |  K = ${m.kineticEnergy.toFixed(3)} J  |  E_diss = ${m.dissipatedEnergy.toFixed(3)} J  |  Rcm = ${m.comPosition ? `(${m.comPosition.x.toFixed(2)}, ${m.comPosition.y.toFixed(2)}) m` : 'undefined'}`;
  ctx.fillText(ledger, 20, out.height - 17);

  out.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sakura-atelier-${state.id}-t${state.time.toFixed(2)}s.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

/** Serialize a clean portable scene JSON with baseline reset note */
export function exportSceneJson(state: SceneState): string {
  const clean = cloneSceneState(state);
  clean.baseline = createEnergyBaseline(clean, 'Exported scene');
  return JSON.stringify(clean, null, 2);
}
