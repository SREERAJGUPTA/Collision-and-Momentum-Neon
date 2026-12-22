import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import {
  validateSceneState,
  stepSimulation,
  cloneSceneState,
  pairKey,
} from '../../src/physics/engine.ts';
import {
  createBranch,
  recordStepIntoBranch,
  reconstructStateAt,
  forkBranchAt,
} from '../../src/store/history.ts';
import { generateBranchCsv } from '../../src/utils/export.ts';
import { buildOpeningAirTrack } from '../../src/experiments/investigations.ts';

const SAMPLE_DIR = resolve(process.cwd(), 'public/sample-scenes');

describe('Sample Scenes Validation, Replay Integrity & CSV Export (Pages 7, 8, 20, 22)', () => {
  it('Validates all 9 valid sample scenes and rejects invalid-negative-mass.json', () => {
    const files = readdirSync(SAMPLE_DIR).filter((f) => f.endsWith('.json'));
    expect(files.length).toBeGreaterThanOrEqual(10);

    for (const file of files) {
      const raw = readFileSync(join(SAMPLE_DIR, file), 'utf-8');
      const parsed = JSON.parse(raw);
      const res = validateSceneState(parsed);
      if (file === 'invalid-negative-mass.json') {
        expect(res.valid).toBe(false);
        expect(res.issues.length).toBeGreaterThan(0);
      } else {
        if (!res.valid) {
          throw new Error(`Sample scene "${file}" failed validation: ${JSON.stringify(res.issues)}`);
        }
        expect(res.valid).toBe(true);
      }
    }
  });

  it('Replay scrub recovers exact t− and t+ event sides & past-branch fork equals fresh run', () => {
    const init = buildOpeningAirTrack(1, 2, 3, 1, 0);
    let branch = createBranch('b1', 'e=1 baseline', init);

    // Step through impact at 30 Hz
    let cur = init;
    for (let i = 0; i < 30; i++) {
      const r = stepSimulation(cur, 1 / 30);
      cur = r.state;
      branch = recordStepIntoBranch(branch, cur, r.events, r.forceSamples);
    }
    expect(branch.events.length).toBe(1);
    const ev = branch.events[0];

    // Reconstruct exact pre-impact (t−) and post-impact (t+) states
    const pre = reconstructStateAt(branch, ev.time, 'before');
    const post = reconstructStateAt(branch, ev.time, 'after');
    expect(pre.bodies[0].velocity.x).toBeCloseTo(3, 10);
    expect(pre.bodies[1].velocity.x).toBeCloseTo(0, 10);
    expect(post.bodies[0].velocity.x).toBeCloseTo(1, 10);
    expect(post.bodies[1].velocity.x).toBeCloseTo(4, 10);

    // Fork at t = 0.1 s (before impact) with e = 0.5 and compare against a fresh e = 0.5 run
    const preForkState = reconstructStateAt(branch, 0.1, 'after');
    const edited = cloneSceneState(preForkState);
    edited.bodies[0].restitution = 0.5;
    edited.bodies[1].restitution = 0.5;
    edited.pairRestitutionOverrides[pairKey('A', 'B')] = 0.5;
    const forked = forkBranchAt(branch, 'b2', 0.1, edited, 'e=0.5 fork', 'changed e to 0.5');

    const forkRun = stepSimulation(forked.latestState, 0.6);
    const freshInit = buildOpeningAirTrack(0.5, 2, 3, 1, 0);
    const freshRun = stepSimulation(freshInit, 0.7);

    expect(forkRun.events.length).toBe(1);
    expect(freshRun.events.length).toBe(1);
    expect(forkRun.state.bodies[0].velocity.x).toBeCloseTo(freshRun.state.bodies[0].velocity.x, 10);
    expect(forkRun.state.bodies[1].velocity.x).toBeCloseTo(freshRun.state.bodies[1].velocity.x, 10);
    expect(forkRun.events[0].dissipatedEnergy).toBeCloseTo(2.25, 10);
    // Original branch remains completely intact (e = 1)
    expect(branch.events[0].post.velocities['B'].x).toBeCloseTo(4, 10);
  });

  it('CSV export contains both exact pre-impact and post-impact event rows and no invented peak force', () => {
    const init = buildOpeningAirTrack(1, 2, 3, 1, 0);
    let branch = createBranch('csv-b1', 'Opening', init);
    const r = stepSimulation(init, 0.6);
    branch = recordStepIntoBranch(branch, r.state, r.events, r.forceSamples);

    const csv = generateBranchCsv(branch);
    expect(csv).toContain('pre-impact');
    expect(csv).toContain('post-impact');
    expect(csv).toContain('N/A (rigid)');
    expect(csv).toContain('A=(3.0000,0.0000)');
    expect(csv).toContain('A=(1.0000,0.0000)');
    expect(csv).toContain('B=(4.0000,0.0000)');
  });
});
