// Runs the whole engine over SAMPLE fixture data, no Jira site needed.
import { readFileSync } from 'node:fs';
import { runChecks } from '../src/engine/checks.js';
import { computeVerdict } from '../src/engine/verdict.js';
import { DEFAULT_POLICY, mergePolicy } from '../src/engine/policy.js';

const data = JSON.parse(readFileSync(new URL('../test/fixtures/sample-release.json', import.meta.url)));
const results = runChecks({
  version: data.version,
  issues: data.issues,
  policy: mergePolicy(DEFAULT_POLICY),
  flaggedFieldId: data.flaggedFieldId,
  today: '2026-12-18',
});
const v = computeVerdict(results, []);

console.log('*** FIXTURE DATA: not from a live Jira site ***');
console.log('Policy: defaults (no storage in fixture mode)');
console.log(`Release: ${data.version.name}`);
console.log(`Verdict: ${v.verdict}`);
console.log(`Readiness: ${v.readiness}%`);
console.log('');
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('CHECK', 30) + pad('STATUS', 9) + 'OFFENDERS');
for (const c of v.checks) {
  console.log(pad(c.id, 30) + pad(c.status.toUpperCase(), 9) + (c.offenders.map((o) => o.key).join(', ') || '-'));
}
console.log('');
console.log(v.summaryText());
