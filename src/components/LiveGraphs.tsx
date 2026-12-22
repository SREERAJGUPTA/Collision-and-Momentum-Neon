import React, { useMemo } from 'react';
import { computeMassRatioSweep, computeSystemMetrics } from '../physics/engine.ts';
import { TrialBranch, buildBranchTimeSeries } from '../store/history.ts';
import { StudioAction, StudioState } from '../store/studioStore.ts';

interface Props {
  state: StudioState;
  branch: TrialBranch;
  compareBranch: TrialBranch | null;
  dispatch: React.Dispatch<StudioAction>;
}

function SimpleLineChart({
  title,
  series,
  compareSeries,
  color,
  unit,
  cursorTime,
  eventTimes,
  yZeroLine = true,
  onClickTime,
}: {
  title: string;
  series: { t: number; v: number }[];
  compareSeries?: { t: number; v: number }[];
  color: string;
  unit: string;
  cursorTime: number;
  eventTimes: number[];
  yZeroLine?: boolean;
  onClickTime?: (t: number) => void;
}) {
  const W = 316;
  const H = 128;
  const padL = 38;
  const padR = 10;
  const padT = 18;
  const padB = 22;

  const all = compareSeries ? [...series, ...compareSeries] : series;
  const tMin = all.length > 0 ? Math.min(0, ...all.map((p) => p.t)) : 0;
  const tMax = all.length > 0 ? Math.max(tMin + 0.5, ...all.map((p) => p.t)) : 1;
  let vMin = all.length > 0 ? Math.min(...all.map((p) => p.v)) : 0;
  let vMax = all.length > 0 ? Math.max(...all.map((p) => p.v)) : 1;
  if (yZeroLine) {
    vMin = Math.min(0, vMin);
    vMax = Math.max(0, vMax);
  }
  const span = Math.max(1e-3, vMax - vMin);
  vMin -= span * 0.1;
  vMax += span * 0.12;

  const sx = (t: number) => padL + ((t - tMin) / (tMax - tMin)) * (W - padL - padR);
  const sy = (v: number) => padT + (1 - (v - vMin) / (vMax - vMin)) * (H - padT - padB);

  const toPath = (pts: { t: number; v: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.t).toFixed(1)},${sy(p.v).toFixed(1)}`).join(' ');

  const cx = sx(Math.max(tMin, Math.min(tMax, cursorTime)));

  return (
    <div className="panel-card" style={{ padding: '7px 8px', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, color: 'var(--navy)' }}>
        <span>{title}</span>
        <span className="tabular" style={{ color: 'var(--navy-muted)' }}>
          {series.length > 0 ? `${series[series.length - 1].v.toFixed(2)} ${unit}` : `— ${unit}`}
        </span>
      </div>
      <svg
        width="100%"
        viewBox={`0 0 ${W} ${H}`}
        style={{ background: 'var(--bg-ivory)', borderRadius: 6, border: '1px solid var(--border-subtle)', cursor: onClickTime ? 'pointer' : 'default' }}
        onClick={(e) => {
          if (!onClickTime) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const xNorm = ((e.clientX - rect.left) / rect.width) * W;
          const t = tMin + ((xNorm - padL) / (W - padL - padR)) * (tMax - tMin);
          onClickTime(Math.max(tMin, Math.min(tMax, t)));
        }}
      >
        {yZeroLine && (
          <line x1={padL} y1={sy(0)} x2={W - padR} y2={sy(0)} stroke="rgba(21,40,61,0.22)" strokeDasharray="3 3" />
        )}
        {eventTimes.map((et, i) => (
          <line key={i} x1={sx(et)} y1={padT} x2={sx(et)} y2={H - padB} stroke="#E8B7C8" strokeWidth="1.5" strokeDasharray="3 2" />
        ))}
        {compareSeries && compareSeries.length > 1 && (
          <path d={toPath(compareSeries)} fill="none" stroke="#C6A77B" strokeWidth="1.8" strokeDasharray="5 3" />
        )}
        {series.length > 1 && (
          <path d={toPath(series)} fill="none" stroke={color} strokeWidth="2.1" />
        )}
        <line x1={cx} y1={padT} x2={cx} y2={H - padB} stroke="#15283D" strokeWidth="1.2" />
        <text x={4} y={padT + 8} fontSize="9.5" fill="#425568">{vMax.toFixed(1)}</text>
        <text x={4} y={H - padB} fontSize="9.5" fill="#425568">{vMin.toFixed(1)}</text>
        <text x={padL} y={H - 5} fontSize="9.5" fill="#425568">{tMin.toFixed(1)} s</text>
        <text x={W - padR} y={H - 5} textAnchor="end" fontSize="9.5" fill="#425568">{tMax.toFixed(1)} s</text>
      </svg>
    </div>
  );
}

/** Head-to-Tail Momentum Polygon (Pages 7, 10) */
function MomentumPolygon({ state }: { state: StudioState }) {
  const m = computeSystemMetrics(state.liveState);
  const W = 300;
  const H = 128;
  const bodies = state.liveState.bodies.slice(0, 6);
  const pts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
  let accX = 0;
  let accY = 0;
  for (const b of bodies) {
    accX += b.mass * b.velocity.x;
    accY += b.mass * b.velocity.y;
    pts.push({ x: accX, y: accY });
  }
  const minX = Math.min(0, ...pts.map((p) => p.x));
  const maxX = Math.max(0, ...pts.map((p) => p.x));
  const minY = Math.min(0, ...pts.map((p) => p.y));
  const maxY = Math.max(0, ...pts.map((p) => p.y));
  const span = Math.max(2, maxX - minX, maxY - minY);
  const scale = Math.min((W - 60) / span, (H - 42) / span);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const sx = (x: number) => W / 2 + (x - midX) * scale;
  const sy = (y: number) => H / 2 - (y - midY) * scale;

  return (
    <div className="panel-card" style={{ padding: '7px 8px', gap: 4 }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--navy)' }}>Head-to-Tail Momentum Polygon</div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ background: 'var(--bg-ivory)', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
        <line x1={sx(0)} y1={sy(0)} x2={sx(m.momentum.x)} y2={sy(m.momentum.y)} stroke="#15283D" strokeWidth="2.5" strokeDasharray="5 3" />
        {bodies.map((b, i) => {
          const p0 = pts[i];
          const p1 = pts[i + 1];
          const col = i % 2 === 0 ? '#126862' : '#C4688A';
          return (
            <g key={b.id}>
              <line x1={sx(p0.x)} y1={sy(p0.y)} x2={sx(p1.x)} y2={sy(p1.y)} stroke={col} strokeWidth="2.4" />
              <circle cx={sx(p1.x)} cy={sy(p1.y)} r="3" fill={col} />
              <text x={(sx(p0.x) + sx(p1.x)) / 2} y={(sy(p0.y) + sy(p1.y)) / 2 - 6} fontSize="10" fontWeight="700" fill={col} textAnchor="middle">
                p{b.label}
              </text>
            </g>
          );
        })}
        <text x={8} y={H - 6} fontSize="9.5" fill="#15283D">
          Dashed Σp = ({m.momentum.x.toFixed(2)}, {m.momentum.y.toFixed(2)}) kg·m/s
        </text>
      </svg>
    </div>
  );
}

/** Mass-Ratio Sweep Plotter (Exp 01, Exp 08, JEE 03) */
function MassRatioSweepChart({ e }: { e: number }) {
  const ratios = useMemo(() => {
    const arr: number[] = [];
    for (let k = -2; k <= 2; k += 0.1) arr.push(Math.pow(10, k));
    return arr;
  }, []);
  const data = useMemo(() => computeMassRatioSweep(1, e, ratios), [e, ratios]);
  const W = 316;
  const H = 160;
  const padL = 36;
  const padR = 12;
  const padT = 18;
  const padB = 26;

  const sx = (r: number) => padL + ((Math.log10(r) + 2) / 4) * (W - padL - padR);
  const sy = (v: number) => padT + (1 - (v + 1) / 3) * (H - padT - padB);

  const pVA = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${sx(d.ratio).toFixed(1)},${sy(d.vAOverU).toFixed(1)}`).join(' ');
  const pVB = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${sx(d.ratio).toFixed(1)},${sy(d.vBOverU).toFixed(1)}`).join(' ');
  const pF = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${sx(d.ratio).toFixed(1)},${sy(d.transferFraction).toFixed(1)}`).join(' ');

  return (
    <div className="panel-card" style={{ padding: '8px 10px', gap: 6 }}>
      <div className="panel-card-title" style={{ fontSize: 13 }}>
        <span>Mass-Ratio Sweep (0.01 → 100)</span>
        <span className="badge badge-teal">e = {e.toFixed(2)}</span>
      </div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ background: 'var(--bg-ivory)', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
        <line x1={padL} y1={sy(0)} x2={W - padR} y2={sy(0)} stroke="rgba(21,40,61,0.22)" strokeDasharray="3 3" />
        <line x1={sx(1)} y1={padT} x2={sx(1)} y2={H - padB} stroke="#C6A77B" strokeDasharray="3 2" />
        <path d={pVA} fill="none" stroke="#15283D" strokeWidth="2" />
        <path d={pVB} fill="none" stroke="#126862" strokeWidth="2" />
        <path d={pF} fill="none" stroke="#C4688A" strokeWidth="2.2" />
        <text x={sx(0.01)} y={H - 8} fontSize="9" fill="#425568" textAnchor="middle">0.01</text>
        <text x={sx(0.25)} y={H - 8} fontSize="9" fill="#425568" textAnchor="middle">0.25</text>
        <text x={sx(1)} y={H - 8} fontSize="9" fontWeight="700" fill="#15283D" textAnchor="middle">1</text>
        <text x={sx(4)} y={H - 8} fontSize="9" fill="#425568" textAnchor="middle">4</text>
        <text x={sx(100)} y={H - 8} fontSize="9" fill="#425568" textAnchor="middle">100</text>
        <text x={4} y={sy(2) + 3} fontSize="9" fill="#425568">+2</text>
        <text x={4} y={sy(1) + 3} fontSize="9" fill="#425568">+1</text>
        <text x={4} y={sy(0) + 3} fontSize="9" fill="#425568">0</text>
        <text x={4} y={sy(-1) + 3} fontSize="9" fill="#425568">−1</text>
      </svg>
      <div style={{ fontSize: 11, color: 'var(--navy-muted)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ color: '#15283D' }}>— vA/uA</span>
        <span style={{ color: '#126862' }}>— vB/uA</span>
        <span style={{ color: '#C4688A' }}>— K_transfer</span>
        <span>Peak f = 1.0 at r = 1; f = 0.64 at r = 1/4 &amp; 4.</span>
      </div>
    </div>
  );
}

export const LiveGraphs: React.FC<Props> = ({ state, branch, compareBranch, dispatch }) => {
  const series = useMemo(() => buildBranchTimeSeries(branch), [branch]);
  const compSeries = useMemo(() => (compareBranch ? buildBranchTimeSeries(compareBranch) : null), [compareBranch]);
  const eventTimes = useMemo(() => branch.events.map((ev) => ev.time), [branch.events]);

  const onSeek = (t: number) => dispatch({ type: 'SCRUB_TO', time: t });

  const tabs: { id: StudioState['graphTab']; label: string }[] = [
    { id: 'momentum', label: 'P(t)' },
    { id: 'energy', label: 'K & E' },
    { id: 'com', label: 'COM' },
    { id: 'force', label: 'F(t)' },
    { id: 'sweep', label: 'Ratio' },
  ];

  const forceKeys = useMemo(() => {
    const first = branch.forceSamples[0];
    return first ? Object.keys(first.forces) : [];
  }, [branch.forceSamples]);

  const eAvg = state.liveState.bodies[0]?.restitution ?? 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="depth-switcher" style={{ width: '100%' }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`depth-btn ${state.graphTab === t.id ? 'active' : ''}`}
            style={{ flex: 1, minHeight: 32, padding: '0 4px', fontSize: 11 }}
            onClick={() => dispatch({ type: 'SET_GRAPH_TAB', tab: t.id })}
          >
            {t.label}
          </button>
        ))}
      </div>

      {compareBranch && (
        <div style={{ fontSize: 11, color: 'var(--champagne-dark)', background: '#F4EDE1', padding: '4px 8px', borderRadius: 5 }}>
          Comparing active <strong>{branch.label}</strong> (solid) vs <strong>{compareBranch.label}</strong> (dashed gold).
        </div>
      )}

      {state.graphTab === 'momentum' && (
        <>
          <SimpleLineChart
            title="Total Momentum px(t)"
            series={series.map((r) => ({ t: r.time, v: r.px }))}
            compareSeries={compSeries?.map((r) => ({ t: r.time, v: r.px }))}
            color="#126862"
            unit="kg·m/s"
            cursorTime={state.scrubTime}
            eventTimes={eventTimes}
            onClickTime={onSeek}
          />
          {state.liveState.model === 'rigid-2d' && (
            <SimpleLineChart
              title="Total Momentum py(t)"
              series={series.map((r) => ({ t: r.time, v: r.py }))}
              compareSeries={compSeries?.map((r) => ({ t: r.time, v: r.py }))}
              color="#15283D"
              unit="kg·m/s"
              cursorTime={state.scrubTime}
              eventTimes={eventTimes}
              onClickTime={onSeek}
            />
          )}
          <MomentumPolygon state={state} />
        </>
      )}

      {state.graphTab === 'energy' && (
        <>
          <SimpleLineChart
            title="Kinetic Energy K(t)"
            series={series.map((r) => ({ t: r.time, v: r.K }))}
            compareSeries={compSeries?.map((r) => ({ t: r.time, v: r.K }))}
            color="#126862"
            unit="J"
            cursorTime={state.scrubTime}
            eventTimes={eventTimes}
            onClickTime={onSeek}
          />
          <SimpleLineChart
            title="Dissipated Energy (thermal / deformation)"
            series={series.map((r) => ({ t: r.time, v: r.E_diss }))}
            compareSeries={compSeries?.map((r) => ({ t: r.time, v: r.E_diss }))}
            color="#C4688A"
            unit="J"
            cursorTime={state.scrubTime}
            eventTimes={eventTimes}
            onClickTime={onSeek}
          />
          {branch.forceSamples.length > 0 && (
            <SimpleLineChart
              title="Potential Energy U(t) (spring / contact)"
              series={branch.forceSamples.map((fs) => ({ t: fs.time, v: fs.potentialEnergy }))}
              color="#9B7D54"
              unit="J"
              cursorTime={state.scrubTime}
              eventTimes={eventTimes}
              onClickTime={onSeek}
            />
          )}
        </>
      )}

      {state.graphTab === 'com' && (
        <>
          <SimpleLineChart
            title="Centre of Mass Rcm,x(t)"
            series={series.filter((r) => r.comX !== null).map((r) => ({ t: r.time, v: r.comX! }))}
            color="#126862"
            unit="m"
            cursorTime={state.scrubTime}
            eventTimes={eventTimes}
            onClickTime={onSeek}
          />
          <SimpleLineChart
            title="COM Velocity Vcm,x(t)"
            series={series.filter((r) => r.vcmX !== null).map((r) => ({ t: r.time, v: r.vcmX! }))}
            color="#15283D"
            unit="m/s"
            cursorTime={state.scrubTime}
            eventTimes={eventTimes}
            onClickTime={onSeek}
          />
        </>
      )}

      {state.graphTab === 'force' && (
        <>
          {branch.forceSamples.length === 0 ? (
            <div className="panel-card" style={{ fontSize: 12, color: 'var(--navy-muted)' }}>
              <strong>No finite-duration force curve in this rigid model.</strong>
              <p style={{ margin: 0 }}>
                Pure rigid collisions have zero modelled duration — inspect the <em>Events</em> tab for exact impulse area markers (never an invented peak force). Run <strong>Newton's Cradle (04)</strong>, <strong>Spring Separation (06)</strong>, or <strong>Wall Force-Time Lab (07)</strong> for resolved F(t) curves.
              </p>
            </div>
          ) : (
            forceKeys.slice(0, 4).map((fk, idx) => (
              <SimpleLineChart
                key={fk}
                title={`Contact Force F[${fk}](t)`}
                series={branch.forceSamples.map((fs) => ({ t: fs.time, v: fs.forces[fk] ?? 0 }))}
                color={idx % 2 === 0 ? '#126862' : '#C4688A'}
                unit="N"
                cursorTime={state.scrubTime}
                eventTimes={eventTimes}
                onClickTime={onSeek}
              />
            ))
          )}
        </>
      )}

      {state.graphTab === 'sweep' && <MassRatioSweepChart e={eAvg} />}
    </div>
  );
};
