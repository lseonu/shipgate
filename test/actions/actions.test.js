import { createAdapter } from '../../src/jira/adapter.js';
import { createStore } from '../../src/store/index.js';
import { createReleaseGate } from '../../src/service/releaseGate.js';
import { createActions, gateJson } from '../../src/actions/index.js';
import { registerResolvers, RESOLVER_NAMES } from '../../src/resolvers/index.js';
import { fakeJira } from '../fakeJira.js';
import { memoryKvs } from '../helpers.js';

function setup() {
  const store = createStore(memoryKvs());
  const getGate = () => createReleaseGate({ adapter: createAdapter(fakeJira().request), store, today: () => '2026-12-18' });
  return { store, getGate, actions: createActions(getGate) };
}

test('check-release-gate reports NO-GO with readiness and offender keys', async () => {
  const text = await setup().actions.checkReleaseGate({ projectKey: 'SG', versionName: 'Sample 1.0' });
  expect(text).toContain('NO-GO');
  expect(text).toContain('37%');
  for (const k of ['SAMPLE-1', 'SAMPLE-2', 'SAMPLE-3', 'SAMPLE-4']) expect(text).toContain(k);
});
test('the project key falls back to the Rovo Jira context', async () => {
  const text = await setup().actions.checkReleaseGate({ versionName: 'Sample 1.0', context: { jira: { projectKey: 'SG' } } });
  expect(text).toContain('NO-GO');
});
test('missing project key asks for one', async () => {
  expect(await setup().actions.checkReleaseGate({})).toMatch(/project key is required/);
});
test('waive-check without a reason stores nothing', async () => {
  const { actions, store } = setup();
  const text = await actions.waiveCheck({ projectKey: 'SG', versionName: 'Sample 1.0', checkId: 'unassigned', reason: ' ' });
  expect(text).toMatch(/A reason is required/);
  expect(await store.listWaivers('10000')).toEqual([]);
});
test('waive-check records the waiver and returns the updated gate', async () => {
  const { actions, store } = setup();
  const text = await actions.waiveCheck({ projectKey: 'SG', versionName: 'Sample 1.0', checkId: 'unassigned', reason: 'owner on leave' }, { principal: { accountId: 'acc-1' } });
  expect(text).toContain('WAIVED');
  expect((await store.listWaivers('10000'))[0]).toMatchObject({ accountId: 'acc-1', reason: 'owner on leave' });
});
test('list-releases lists versions', async () => {
  expect(await setup().actions.listReleases({ projectKey: 'sg' })).toContain('ShipGate Sample 1.0');
});

test('parity: the MCP tool returns the same verdict, readiness and offenders as the service', async () => {
  const { actions, getGate } = setup();
  const mcp = JSON.parse(await actions.mcpCheckReleaseGate({ projectKey: 'SG', versionName: 'Sample 1.0' }));
  const direct = gateJson({ ok: true, ...(await getGate().evaluateRelease('SG', 'Sample 1.0', { save: false })) });
  expect({ verdict: mcp.verdict, readiness: mcp.readiness, checks: mcp.checks }).toEqual({ verdict: direct.verdict, readiness: direct.readiness, checks: direct.checks });
  const rovo = await actions.checkReleaseGate({ projectKey: 'SG', versionName: 'Sample 1.0' });
  expect(rovo).toContain(`${mcp.verdict} (${mcp.readiness}% ready)`);
});
test('mcp list_releases returns JSON', async () => {
  const r = JSON.parse(await setup().actions.mcpListReleases({ projectKey: 'SG' }));
  expect(r.releases[0].name).toBe('ShipGate Sample 1.0');
});

test('every resolver is registered and evaluate passes the context project key', async () => {
  const defs = {};
  const calls = [];
  const gate = { evaluateRelease: async (pk, v) => { calls.push([pk, v]); return { verdict: 'GO' }; } };
  registerResolvers({ define: (n, f) => { defs[n] = f; } }, { getGate: () => gate, getStore: () => ({}), getAdapter: () => ({}) });
  expect(Object.keys(defs).sort()).toEqual([...RESOLVER_NAMES].sort());
  const r = await defs.evaluate({ payload: { versionId: '7' }, context: { extension: { project: { key: 'ABC' } } } });
  expect(r).toEqual({ ok: true, verdict: 'GO' });
  expect(calls).toEqual([['ABC', '7']]);
});
