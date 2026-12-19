import { createStore, HISTORY_LIMIT } from '../../src/store/index.js';
import { memoryKvs } from '../helpers.js';

const t = (min) => new Date(Date.UTC(2026, 11, 18, 0, min)).toISOString();

test('history keeps the 30 most recent entries', async () => {
  const s = createStore(memoryKvs());
  for (let i = 0; i < 31; i++) await s.appendHistory('v1', { timestamp: t(i * 2), readiness: i, verdict: 'NO-GO' });
  const h = await s.getHistory('v1');
  expect(h).toHaveLength(HISTORY_LIMIT);
  expect(h[0].readiness).toBe(1);
});
test('re-evaluating within 60 seconds replaces the last point', async () => {
  const s = createStore(memoryKvs());
  await s.appendHistory('v1', { timestamp: '2026-12-18T00:00:00Z', readiness: 10, verdict: 'NO-GO' });
  await s.appendHistory('v1', { timestamp: '2026-12-18T00:00:30Z', readiness: 20, verdict: 'NO-GO' });
  expect(await s.getHistory('v1')).toEqual([{ timestamp: '2026-12-18T00:00:30Z', readiness: 20, verdict: 'NO-GO' }]);
  await s.appendHistory('v1', { timestamp: '2026-12-18T00:02:30Z', readiness: 30, verdict: 'NO-GO' });
  expect(await s.getHistory('v1')).toHaveLength(2);
});
test('a waiver needs a non-blank reason', async () => {
  const s = createStore(memoryKvs());
  await expect(s.addWaiver('v1', { checkId: 'unassigned', accountId: 'u1', reason: '  ' })).rejects.toThrow('Reason is required');
  expect(await s.listWaivers('v1')).toEqual([]);
});
test('a waiver records who and when', async () => {
  const s = createStore(memoryKvs());
  await s.addWaiver('v1', { checkId: 'unassigned', accountId: 'u1', reason: 'owner on leave' }, new Date('2026-12-18T10:00:00Z'));
  expect(await s.listWaivers('v1')).toEqual([{ checkId: 'unassigned', accountId: 'u1', reason: 'owner on leave', timestamp: '2026-12-18T10:00:00.000Z' }]);
});
test('revoking removes the waiver but keeps an audit record', async () => {
  const s = createStore(memoryKvs());
  await s.addWaiver('v1', { checkId: 'unassigned', accountId: 'u1', reason: 'x' });
  await s.revokeWaiver('v1', 'unassigned', 'u2');
  expect(await s.listWaivers('v1')).toEqual([]);
  const audit = await s.getWaiverAudit('v1');
  expect(audit.at(-1)).toMatchObject({ event: 'revoked', revokedBy: 'u2', checkId: 'unassigned' });
});
test('savePolicy rejects severity "maybe" and merges defaults', async () => {
  const s = createStore(memoryKvs());
  await expect(s.savePolicy('SG', { severities: { unassigned: 'maybe' } })).rejects.toThrow(/block, warn or off/);
  const p = await s.savePolicy('SG', { severities: { unassigned: 'warn' } });
  expect(p.severities.unassigned).toBe('warn');
  expect((await s.getPolicy('SG')).acHeading).toBe('Acceptance criteria');
});
