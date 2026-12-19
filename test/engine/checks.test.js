import { CHECKS, runChecks } from '../../src/engine/checks.js';
import { mergePolicy } from '../../src/engine/policy.js';
import { issue, OPEN, adfDoc } from '../helpers.js';

const TODAY = '2026-12-18';
const policyWith = (id, sev) => mergePolicy({ severities: { [id]: sev } });
const run = (id, sev, ctx) => CHECKS[id]({ version: { name: 'v1', releaseDate: '2099-01-01', released: false }, today: TODAY, flaggedFieldId: 'cf_flag', ...ctx, policy: policyWith(id, sev) });
const keys = (r) => r.offenders.map((o) => o.key);

// For each check: issues that pass, issues that fail (with expected offender keys).
const cases = {
  'unfinished-work': { good: [issue('A-1')], bad: [issue('A-1'), issue('A-2', { status: OPEN })], offenders: ['A-2'] },
  'high-priority-open': {
    good: [issue('A-1', { priority: { name: 'Highest' } }), issue('A-2', { status: OPEN, priority: { name: 'Low' } })],
    bad: [issue('A-1', { status: OPEN, priority: { name: 'Highest' } }), issue('A-2', { status: OPEN, priority: { name: 'High' } }), issue('A-3', { status: OPEN })],
    offenders: ['A-1', 'A-2'],
  },
  'blocked-by-open': {
    good: [issue('A-1', { status: OPEN, issuelinks: [{ type: { inward: 'is blocked by' }, inwardIssue: issue('A-9') }] })],
    bad: [issue('A-1', { status: OPEN, issuelinks: [{ type: { inward: 'is blocked by' }, inwardIssue: issue('A-9', { status: OPEN }) }] }),
      issue('A-2', { status: OPEN, issuelinks: [{ type: { inward: 'relates to' }, inwardIssue: issue('A-8', { status: OPEN }) }] })],
    offenders: ['A-1'],
  },
  flagged: {
    good: [issue('A-1', { cf_flag: null })],
    bad: [issue('A-1', { cf_flag: [{ value: 'Impediment' }] }), issue('A-2', { cf_flag: [] })],
    offenders: ['A-1'],
  },
  'missing-acceptance-criteria': {
    good: [issue('A-1', { issuetype: { name: 'Story' }, description: adfDoc('x', 'Acceptance criteria') }), issue('A-2', { description: null })],
    bad: [issue('A-1', { issuetype: { name: 'Story' }, description: adfDoc('no section') }), issue('A-2', { issuetype: { name: 'Story' }, description: adfDoc('x', 'Acceptance criteria') })],
    offenders: ['A-1'],
  },
  unassigned: {
    good: [issue('A-1', { assignee: null }), issue('A-2', { status: OPEN })],
    bad: [issue('A-1', { status: OPEN, assignee: null }), issue('A-2', { assignee: null })],
    offenders: ['A-1'],
  },
  'forbidden-labels': {
    good: [issue('A-1', { labels: ['frontend'] })],
    bad: [issue('A-1', { labels: ['Do-Not-Ship'] }), issue('A-2', { labels: ['needs-qa', 'x'] }), issue('A-3', { labels: ['ok'] })],
    offenders: ['A-1', 'A-2'],
  },
};

describe.each(Object.entries(cases))('%s', (id, c) => {
  test('pass', () => expect(run(id, 'block', { issues: c.good }).status).toBe('pass'));
  test('fail with block severity lists exact offenders', () => {
    const r = run(id, 'block', { issues: c.bad });
    expect(r.status).toBe('fail');
    expect(keys(r)).toEqual(c.offenders);
  });
  test('warn with warn severity', () => {
    const r = run(id, 'warn', { issues: c.bad });
    expect(r.status).toBe('warn');
    expect(keys(r)).toEqual(c.offenders);
  });
  test('skipped when off', () => {
    const r = run(id, 'off', { issues: c.bad });
    expect(r.status).toBe('skipped');
    expect(r.detail).toBe('Disabled by policy');
  });
});

describe('release-date', () => {
  const v = (releaseDate, released = false) => ({ name: 'v1', releaseDate, released });
  test('pass when in the future', () => expect(run('release-date', 'block', { version: v('2099-01-01') }).status).toBe('pass'));
  test('fail when missing', () => {
    const r = run('release-date', 'block', { version: v(undefined) });
    expect(r.status).toBe('fail');
    expect(r.offenders[0].reason).toBe('No release date set');
  });
  test('warn when in the past and unreleased', () => {
    const r = run('release-date', 'warn', { version: v('2026-12-01') });
    expect(r.status).toBe('warn');
    expect(keys(r)).toEqual(['v1']);
  });
  test('past date is fine once released', () => expect(run('release-date', 'block', { version: v('2026-12-01', true) }).status).toBe('pass'));
  test('skipped when off', () => expect(run('release-date', 'off', { version: v(undefined) }).status).toBe('skipped'));
});

describe('missing data makes checks skip, not crash', () => {
  test('flagged skips without a Flagged field', () => {
    const r = run('flagged', 'block', { issues: [issue('A-1')], flaggedFieldId: null });
    expect(r.status).toBe('skipped');
    expect(r.detail).toBe('Flagged field not found on this site');
  });
  test('blocked-by-open skips without a Blocks link type', () => {
    const r = run('blocked-by-open', 'block', { issues: [issue('A-1')], blocksLinkAvailable: false });
    expect(r.status).toBe('skipped');
  });
  test('runChecks returns all 8 checks for an empty issue list', () => {
    const r = runChecks({ version: { name: 'v', releaseDate: '2099-01-01' }, issues: [], policy: mergePolicy(), flaggedFieldId: 'x', today: TODAY });
    expect(r.map((c) => c.id)).toHaveLength(8);
  });
});

test('localized sites: Story matched by untranslatedName, Blocks matched by link name', () => {
  const story = issue('A-1', { issuetype: { name: '스토리', untranslatedName: 'Story' }, description: adfDoc('no heading') });
  expect(keys(run('missing-acceptance-criteria', 'block', { issues: [story] }))).toEqual(['A-1']);
  const blocked = issue('A-2', { status: OPEN, issuelinks: [{ type: { name: 'Blocks', inward: '차단됨' }, inwardIssue: issue('A-9', { status: OPEN }) }] });
  expect(keys(run('blocked-by-open', 'block', { issues: [blocked], blocksLinkAvailable: true }))).toEqual(['A-2']);
});

test('status reasons use English category labels, not stored status names', () => {
  const localized = { name: '해야 할 일', statusCategory: { key: 'new', name: '해야 할 일' } };
  const r = run('unfinished-work', 'warn', { issues: [issue('A-1', { status: localized })] });
  expect(r.offenders[0].reason).toBe('Status: To Do');
});
