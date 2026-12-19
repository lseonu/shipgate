// The 8 deterministic release-readiness checks. No LLM is involved.
import { hasHeading } from './adf.js';

// Jira localizes names for the calling user; untranslatedName stays English.
const typeName = (i) => String(i.fields?.issuetype?.untranslatedName ?? i.fields?.issuetype?.name ?? '').toLowerCase();
const isBlocksLink = (t) => t?.name === 'Blocks' || String(t?.inward ?? '').toLowerCase() === 'is blocked by';

export const CHECK_TITLES = {
  'unfinished-work': 'All work is done',
  'high-priority-open': 'No open high-priority issues',
  'blocked-by-open': 'No unresolved blockers',
  flagged: 'No flagged impediments',
  'missing-acceptance-criteria': 'Stories have acceptance criteria',
  unassigned: 'Open work is assigned',
  'forbidden-labels': 'No forbidden labels',
  'release-date': 'Release date is set and in the future',
};

const isDone = (issue) => issue?.fields?.status?.statusCategory?.key === 'done';
// Status names are stored in whatever language they were created in; category keys are fixed, and ShipGate's UI is English.
const CATEGORY_LABELS = { new: 'To Do', indeterminate: 'In Progress', done: 'Done' };
const statusLabel = (issue) => CATEGORY_LABELS[issue?.fields?.status?.statusCategory?.key] ?? issue?.fields?.status?.name ?? 'unknown';
const summaryOf = (issue) => issue?.fields?.summary ?? '';
const offender = (issue, reason) => ({ key: issue.key, summary: summaryOf(issue), reason });

function result(id, severity, offenders, passDetail, failDetail) {
  if (severity === 'off') {
    return { id, title: CHECK_TITLES[id], status: 'skipped', severity, offenders: [], detail: 'Disabled by policy' };
  }
  const failed = offenders.length > 0;
  return {
    id,
    title: CHECK_TITLES[id],
    status: failed ? (severity === 'warn' ? 'warn' : 'fail') : 'pass',
    severity,
    offenders,
    detail: failed ? failDetail(offenders.length) : passDetail,
  };
}

function skipped(id, severity, detail) {
  return { id, title: CHECK_TITLES[id], status: 'skipped', severity, offenders: [], detail };
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const CHECKS = {
  'unfinished-work': ({ issues, policy }) =>
    result(
      'unfinished-work',
      policy.severities['unfinished-work'],
      issues.filter((i) => !isDone(i)).map((i) => offender(i, `Status: ${statusLabel(i)}`)),
      'Every issue in this version is done.',
      (n) => `${plural(n, 'issue')} not done yet.`,
    ),

  'high-priority-open': ({ issues, policy }) => {
    const high = policy.highPriorities.map((p) => p.toLowerCase());
    return result(
      'high-priority-open',
      policy.severities['high-priority-open'],
      issues
        .filter((i) => !isDone(i) && high.includes((i.fields?.priority?.name ?? '').toLowerCase()))
        .map((i) => offender(i, `Priority ${i.fields.priority.name}, status ${statusLabel(i)}`)),
      `No open issues at priority ${policy.highPriorities.join(' or ')}.`,
      (n) => `${plural(n, 'high-priority issue')} still open.`,
    );
  },

  'blocked-by-open': ({ issues, policy, blocksLinkAvailable = true }) => {
    const sev = policy.severities['blocked-by-open'];
    if (sev !== 'off' && !blocksLinkAvailable) {
      return skipped('blocked-by-open', sev, "The 'Blocks' link type is not available on this site.");
    }
    const offenders = [];
    for (const i of issues) {
      if (isDone(i)) continue;
      const blockers = (i.fields?.issuelinks ?? []).filter(
        (l) => isBlocksLink(l.type) && l.inwardIssue && !isDone(l.inwardIssue),
      );
      if (blockers.length) offenders.push(offender(i, `Blocked by ${blockers.map((b) => b.inwardIssue.key).join(', ')}`));
    }
    return result('blocked-by-open', sev, offenders, 'No open issue is blocked by unfinished work.',
      (n) => `${plural(n, 'issue')} blocked by unfinished work.`);
  },

  flagged: ({ issues, policy, flaggedFieldId }) => {
    const sev = policy.severities.flagged;
    if (sev !== 'off' && !flaggedFieldId) return skipped('flagged', sev, 'Flagged field not found on this site');
    return result(
      'flagged',
      sev,
      issues
        .filter((i) => {
          const v = i.fields?.[flaggedFieldId];
          return Array.isArray(v) ? v.length > 0 : v != null && v !== '';
        })
        .map((i) => offender(i, 'Flagged as an impediment')),
      'No issue is flagged.',
      (n) => `${plural(n, 'issue')} flagged as an impediment.`,
    );
  },

  'missing-acceptance-criteria': ({ issues, policy }) =>
    result(
      'missing-acceptance-criteria',
      policy.severities['missing-acceptance-criteria'],
      issues
        .filter((i) => typeName(i) === 'story')
        .filter((i) => !hasHeading(i.fields?.description, policy.acHeading))
        .map((i) => offender(i, `No "${policy.acHeading}" section in the description`)),
      `Every story has an "${policy.acHeading}" section.`,
      (n) => `${plural(n, 'story')} missing "${policy.acHeading}".`.replace('storys', 'stories'),
    ),

  unassigned: ({ issues, policy }) =>
    result(
      'unassigned',
      policy.severities.unassigned,
      issues.filter((i) => !isDone(i) && !i.fields?.assignee).map((i) => offender(i, 'No assignee')),
      'All open issues have an assignee.',
      (n) => `${plural(n, 'open issue')} with no assignee.`,
    ),

  'forbidden-labels': ({ issues, policy }) => {
    const forbidden = policy.forbiddenLabels.map((l) => l.toLowerCase());
    return result(
      'forbidden-labels',
      policy.severities['forbidden-labels'],
      issues
        .map((i) => [i, (i.fields?.labels ?? []).filter((l) => forbidden.includes(l.toLowerCase()))])
        .filter(([, hits]) => hits.length)
        .map(([i, hits]) => offender(i, `Label ${hits.join(', ')}`)),
      forbidden.length ? `No issue carries ${policy.forbiddenLabels.join(' or ')}.` : 'No forbidden labels configured.',
      (n) => `${plural(n, 'issue')} with a forbidden label.`,
    );
  },

  'release-date': ({ version, policy, today }) => {
    const sev = policy.severities['release-date'];
    const problems = [];
    if (!version?.releaseDate) problems.push({ key: version?.name ?? 'version', summary: '', reason: 'No release date set' });
    else if (!version.released && version.releaseDate < today) {
      problems.push({ key: version.name, summary: '', reason: `Release date ${version.releaseDate} is in the past` });
    }
    return result('release-date', sev, problems,
      version?.releaseDate ? `Release date ${version.releaseDate}.` : 'Release date set.',
      () => problems[0].reason + '.');
  },
};

/** Run every check. ctx: {version, issues, policy, flaggedFieldId, blocksLinkAvailable, today: 'YYYY-MM-DD'} */
export function runChecks(ctx) {
  const today = ctx.today ?? new Date().toISOString().slice(0, 10);
  const full = { issues: [], ...ctx, today };
  return Object.values(CHECKS).map((check) => check(full));
}
