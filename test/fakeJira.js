// An in-memory fake of the Jira REST endpoints ShipGate uses. SAMPLE data only.
import { readFileSync } from 'node:fs';

export const sample = JSON.parse(readFileSync(new URL('./fixtures/sample-release.json', import.meta.url)));

export function fakeJira({ versions = [sample.version], issues = sample.issues, flagged = true, overrides = {} } = {}) {
  const calls = [];
  const fields = [{ id: 'summary', name: 'Summary' }, ...(flagged ? [{ id: sample.flaggedFieldId, name: 'Flagged' }] : [])];
  async function request(path, opts = {}) {
    calls.push({ path, ...opts });
    for (const [prefix, fn] of Object.entries(overrides)) if (path.startsWith(prefix)) return fn(path, opts);
    const ok = (json) => ({ ok: true, status: 200, json });
    if (/\/project\/[^/]+\/versions$/.test(path)) return ok(versions);
    if (path === '/rest/api/3/field') return ok(fields);
    if (path === '/rest/api/3/issueLinkType') return ok({ issueLinkTypes: [{ name: 'Blocks', inward: 'is blocked by', outward: 'blocks' }] });
    if (path === '/rest/api/3/search/jql') {
      const start = Number(opts.body.nextPageToken ?? 0);
      const page = issues.slice(start, start + opts.body.maxResults);
      const next = start + opts.body.maxResults < issues.length ? String(start + opts.body.maxResults) : undefined;
      return ok({ issues: page, nextPageToken: next, isLast: !next });
    }
    return { ok: false, status: 404, json: { errorMessages: [`No fake for ${path}`] } };
  }
  return { request, calls };
}

export const forbidden = () => ({ ok: false, status: 403, json: { errorMessages: ['You do not have permission'] } });
