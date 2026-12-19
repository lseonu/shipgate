export const CHECK_IDS = [
  'unfinished-work',
  'high-priority-open',
  'blocked-by-open',
  'flagged',
  'missing-acceptance-criteria',
  'unassigned',
  'forbidden-labels',
  'release-date',
];

export const SEVERITIES = ['block', 'warn', 'off'];

export const DEFAULT_POLICY = Object.freeze({
  severities: Object.freeze({
    'unfinished-work': 'warn',
    'high-priority-open': 'block',
    'blocked-by-open': 'block',
    flagged: 'block',
    'missing-acceptance-criteria': 'block',
    unassigned: 'block',
    'forbidden-labels': 'block',
    'release-date': 'warn',
  }),
  highPriorities: Object.freeze(['Highest', 'High']),
  acHeading: 'Acceptance criteria',
  forbiddenLabels: Object.freeze(['do-not-ship', 'needs-qa']),
});

export class PolicyError extends Error {}

/** Merge a saved (possibly partial) policy onto the defaults, validating it. */
export function mergePolicy(saved = {}) {
  const s = saved ?? {};
  const severities = { ...DEFAULT_POLICY.severities };
  for (const [id, sev] of Object.entries(s.severities ?? {})) {
    if (!CHECK_IDS.includes(id)) throw new PolicyError(`Unknown check: ${id}`);
    if (!SEVERITIES.includes(sev)) throw new PolicyError(`Severity for ${id} must be block, warn or off (got "${sev}")`);
    severities[id] = sev;
  }
  const list = (v, d) => (Array.isArray(v) ? v.map(String).map((x) => x.trim()).filter(Boolean) : [...d]);
  return {
    severities,
    highPriorities: list(s.highPriorities, DEFAULT_POLICY.highPriorities),
    acHeading: typeof s.acHeading === 'string' && s.acHeading.trim() ? s.acHeading.trim() : DEFAULT_POLICY.acHeading,
    forbiddenLabels: list(s.forbiddenLabels, DEFAULT_POLICY.forbiddenLabels),
  };
}
