import { computeVerdict } from '../../src/engine/verdict.js';
import { mergePolicy, PolicyError } from '../../src/engine/policy.js';

const check = (id, status, offenders = []) => ({ id, title: `Check ${id}`, status, severity: 'block', offenders: offenders.map((key) => ({ key })), detail: '' });
const eight = (statuses) => statuses.map((s, i) => check(`c${i}`, s, s === 'fail' || s === 'warn' ? [`SG-${i}`] : []));
const waiver = (checkId) => ({ checkId, accountId: 'u1', timestamp: '2026-12-18T00:00:00Z', reason: 'accepted risk' });

test('5 pass + 3 fail is NO-GO at 62%', () => {
  const v = computeVerdict(eight(['pass', 'pass', 'pass', 'pass', 'pass', 'fail', 'fail', 'fail']));
  expect(v.verdict).toBe('NO-GO');
  expect(v.readiness).toBe(62);
});
test('waiving every failure gives GO at 100%', () => {
  const v = computeVerdict(eight(['pass', 'pass', 'pass', 'pass', 'pass', 'fail', 'fail', 'fail']), [waiver('c5'), waiver('c6'), waiver('c7')]);
  expect(v.verdict).toBe('GO');
  expect(v.readiness).toBe(100);
  expect(v.waivedCount).toBe(3);
  expect(v.checks.find((c) => c.id === 'c5')).toMatchObject({ status: 'waived', originalStatus: 'fail', waiver: { reason: 'accepted risk' } });
});
test('a remaining warn gives GO WITH WARNINGS', () => {
  expect(computeVerdict(eight(['pass', 'pass', 'pass', 'pass', 'pass', 'pass', 'pass', 'warn'])).verdict).toBe('GO WITH WARNINGS');
});
test('all skipped gives NO DATA with null readiness', () => {
  const v = computeVerdict(eight(Array(8).fill('skipped')));
  expect(v.verdict).toBe('NO DATA');
  expect(v.readiness).toBeNull();
});
test('skipped checks do not count toward readiness', () => {
  expect(computeVerdict(eight(['pass', 'pass', 'pass', 'fail', 'skipped', 'skipped', 'skipped', 'skipped'])).readiness).toBe(75);
});
test('waivers on passing checks are reported as stale and harmless', () => {
  const v = computeVerdict(eight(Array(8).fill('pass')), [waiver('c0')]);
  expect(v.verdict).toBe('GO');
  expect(v.staleWaivers).toHaveLength(1);
});
test('summaryText cites the verdict and offender keys', () => {
  const v = computeVerdict(eight(['pass', 'pass', 'pass', 'pass', 'pass', 'fail', 'fail', 'warn']));
  const s = v.summaryText();
  expect(s).toContain('NO-GO');
  expect(s).toContain('SG-5');
  expect(s).toContain('SG-7');
});
test('checks are ordered fail, warn, waived, pass, skipped', () => {
  const v = computeVerdict(eight(['pass', 'skipped', 'warn', 'fail', 'fail', 'pass', 'pass', 'pass']), [waiver('c4')]);
  expect(v.checks.map((c) => c.status).slice(0, 4)).toEqual(['fail', 'warn', 'waived', 'pass']);
});

describe('policy', () => {
  test('rejects an unknown severity', () => expect(() => mergePolicy({ severities: { unassigned: 'maybe' } })).toThrow(PolicyError));
  test('keeps defaults for unspecified fields', () => {
    const p = mergePolicy({ severities: { unassigned: 'warn' } });
    expect(p.severities.unassigned).toBe('warn');
    expect(p.highPriorities).toEqual(['Highest', 'High']);
  });
});
