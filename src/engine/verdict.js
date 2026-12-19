// Turns check results plus waivers into a verdict. Deterministic.

const ORDER = { fail: 0, warn: 1, waived: 2, pass: 3, skipped: 4 };

export function computeVerdict(checkResults, waivers = [], now = new Date()) {
  const byCheck = new Map(waivers.map((w) => [w.checkId, w]));
  const stale = [];
  const checks = checkResults.map((c) => {
    const w = byCheck.get(c.id);
    if (!w) return c;
    if (c.status === 'fail' || c.status === 'warn') return { ...c, status: 'waived', originalStatus: c.status, waiver: w };
    stale.push(w);
    return c;
  });
  const count = (s) => checks.filter((c) => c.status === s).length;
  const evaluated = checks.filter((c) => c.status !== 'skipped').length;
  const readiness = evaluated === 0 ? null : Math.floor((100 * (count('pass') + count('waived'))) / evaluated);
  let verdict;
  if (evaluated === 0) verdict = 'NO DATA';
  else if (count('fail')) verdict = 'NO-GO';
  else if (count('warn')) verdict = 'GO WITH WARNINGS';
  else verdict = 'GO';
  const sorted = [...checks].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  return {
    verdict,
    readiness,
    checks: sorted,
    waivedCount: count('waived'),
    staleWaivers: stale,
    evaluatedAt: now.toISOString(),
    summaryText() {
      return summarize(this);
    },
  };
}

export function summarize({ verdict, readiness, checks }) {
  if (verdict === 'NO DATA') return 'NO DATA: no checks could be evaluated for this release.';
  const parts = [`${verdict} (${readiness}% ready).`];
  const describe = (c) => {
    const keys = c.offenders.slice(0, 5).map((o) => o.key);
    const more = c.offenders.length > 5 ? ` and ${c.offenders.length - 5} more` : '';
    return `${c.title}${keys.length ? ` (${keys.join(', ')}${more})` : ''}`;
  };
  const failing = checks.filter((c) => c.status === 'fail');
  const warning = checks.filter((c) => c.status === 'warn');
  const waived = checks.filter((c) => c.status === 'waived');
  if (failing.length) parts.push(`Blocking: ${failing.map(describe).join('; ')}.`);
  if (warning.length) parts.push(`Warnings: ${warning.map(describe).join('; ')}.`);
  if (waived.length) parts.push(`Waived: ${waived.map((c) => c.title).join('; ')}.`);
  if (!failing.length && !warning.length) parts.push('All evaluated checks pass.');
  return parts.join(' ');
}
