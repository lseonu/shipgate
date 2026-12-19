import { createAdapter } from '../../src/jira/adapter.js';
import { createStore } from '../../src/store/index.js';
import { createReleaseGate, safely } from '../../src/service/releaseGate.js';
import { fakeJira, forbidden, sample } from '../fakeJira.js';
import { memoryKvs, issue } from '../helpers.js';

const make = (opts) => {
  const store = createStore(memoryKvs());
  const gate = createReleaseGate({ adapter: createAdapter(fakeJira(opts).request), store, today: () => '2026-12-18' });
  return { gate, store };
};

test('evaluates the sample release as NO-GO and saves one history point', async () => {
  const { gate, store } = make();
  const r = await gate.evaluateRelease('SG', 'Sample 1.0');
  expect(r.verdict).toBe('NO-GO');
  expect(r.readiness).toBe(37);
  expect(r.checks.find((c) => c.id === 'unassigned').offenders.map((o) => o.key)).toEqual(['SAMPLE-4']);
  expect(await store.getHistory('10000')).toHaveLength(1);
});
test('waiving all blocking checks turns it into GO WITH WARNINGS', async () => {
  const { gate } = make();
  for (const id of ['high-priority-open', 'blocked-by-open', 'missing-acceptance-criteria', 'unassigned']) {
    await gate.waiveCheck('SG', 'sample 1.0', id, 'demo', 'u1');
  }
  const r = await gate.evaluateRelease('SG', 'sample 1.0');
  expect(r.verdict).toBe('GO WITH WARNINGS');
  expect(r.readiness).toBe(87);
});
test('resolveVersion matches by id, exact, case-insensitive and contained name', async () => {
  const { gate } = make();
  for (const q of ['10000', 'ShipGate Sample 1.0', 'shipgate sample 1.0', 'sample 1.0']) {
    expect((await gate.resolveVersion('SG', q)).name).toBe('ShipGate Sample 1.0');
  }
});
test('an unknown version lists the available names', async () => {
  const { gate } = make();
  await expect(gate.resolveVersion('SG', 'nope')).rejects.toThrow(/Available: ShipGate Sample 1.0/);
});
test('defaults to the first unreleased version', async () => {
  const { gate } = make({ versions: [{ id: '1', name: 'Old', released: true }, { id: '2', name: 'Next', released: false, releaseDate: '2099-01-01' }] });
  expect((await gate.resolveVersion('SG')).name).toBe('Next');
});
test('unknown check ids are rejected', async () => {
  const { gate } = make();
  await expect(gate.waiveCheck('SG', null, 'vibes', 'x', 'u1')).rejects.toThrow(/Unknown check/);
});

describe('error and empty states', () => {
  test('a 403 becomes a readable error containing 403', async () => {
    const { gate } = make({ overrides: { '/rest/api/3/project/': forbidden } });
    const r = await safely(() => gate.evaluateRelease('SG'));
    expect(r.ok).toBe(false);
    expect(r.error).toContain('403');
  });
  test('no versions gives the "No versions yet" message', async () => {
    const { gate } = make({ versions: [] });
    const r = await safely(() => gate.evaluateRelease('SG'));
    expect(r.error).toMatch(/^No versions yet/);
    expect(r.code).toBe('NO_VERSIONS');
  });
  test('a version with no issues is NO DATA and saves no history', async () => {
    const { gate, store } = make({ issues: [] });
    const r = await gate.evaluateRelease('SG');
    expect(r.verdict).toBe('NO DATA');
    expect(await store.getHistory('10000')).toEqual([]);
  });
  test('400 issues are evaluated as the first 300 with truncated:true', async () => {
    const { gate } = make({ issues: Array.from({ length: 400 }, (_, i) => issue(`SG-${i}`)) });
    const r = await gate.evaluateRelease('SG');
    expect(r.truncated).toBe(true);
    expect(r.issueCount).toBe(300);
  });
  test('a missing Flagged field skips that check', async () => {
    const { gate } = make({ flagged: false });
    const r = await gate.evaluateRelease('SG');
    expect(r.checks.find((c) => c.id === 'flagged').status).toBe('skipped');
  });
});
