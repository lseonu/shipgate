import { createAdapter } from '../../src/jira/adapter.js';
import { seedSample, resetSample, SAMPLE_LABEL, SAMPLE_VERSION } from '../../src/service/seedSample.js';

function fakeSiteJira({ types = ['Story', 'Task', 'Bug'], localized = null, priorityError = false } = {}) {
  const state = { versions: [], issues: [], links: [], transitions: 0, priorityRejections: 0 };
  let n = 0;
  const ok = (json) => ({ ok: true, status: 200, json });
  async function request(path, { method = 'GET', body } = {}) {
    if (path === '/rest/api/3/project/SG') return ok({ id: '100', key: 'SG' });
    if (path === '/rest/api/3/myself') return ok({ accountId: 'me' });
    if (path === '/rest/api/3/project/SG/versions') return ok(state.versions);
    if (path === '/rest/api/3/version') { const v = { id: '900', ...body }; state.versions.push(v); return ok(v); }
    if (path.startsWith('/rest/api/3/issue/createmeta')) return ok({ issueTypes: types.map((name, i) => ({ id: String(i + 1), name: localized?.[name] ?? name, untranslatedName: name })) });
    if (path === '/rest/api/3/search/jql') return ok({ issues: state.issues.filter((i) => i.fields.labels.includes(SAMPLE_LABEL)).slice(0, body.maxResults) });
    if (path.startsWith('/rest/api/3/issue/') && method === 'DELETE') { const key = path.split('/')[5].split('?')[0]; state.issues = state.issues.filter((i) => i.key !== key); return ok(null); }
    if (path.startsWith('/rest/api/3/version/') && method === 'DELETE') { state.versions = []; return ok(null); }
    if (path === '/rest/api/3/issue' && method === 'POST') {
      if (priorityError && body.fields.priority) { state.priorityRejections++; return { ok: false, status: 400, json: { errors: { priority: 'Field priority cannot be set.' } } }; }
      const i = { key: `SG-${++n}`, fields: body.fields }; state.issues.push(i); return ok({ key: i.key });
    }
    if (path === '/rest/api/3/issueLink') { state.links.push(body); return ok(null); }
    if (path.endsWith('/transitions') && method === 'GET') return ok({ transitions: [{ id: '31', to: { statusCategory: { key: 'done' } } }] });
    if (path.endsWith('/transitions')) { state.transitions++; return ok(null); }
    return { ok: false, status: 404, json: { errorMessages: [path] } };
  }
  return { request, state };
}

test('creates 1 version and 8 labelled [Sample] issues', async () => {
  const j = fakeSiteJira();
  const r = await seedSample({ adapter: createAdapter(j.request), projectKey: 'SG' });
  expect(j.state.versions).toHaveLength(1);
  expect(r.created).toHaveLength(8);
  expect(j.state.issues.every((i) => i.fields.summary.startsWith('[Sample]') && i.fields.labels.includes(SAMPLE_LABEL))).toBe(true);
  expect(j.state.links).toHaveLength(1);
  expect(j.state.transitions).toBe(4);
  expect(j.state.issues.filter((i) => !i.fields.assignee)).toHaveLength(1);
});
test('retries once without priority and records a note', async () => {
  const j = fakeSiteJira({ priorityError: true });
  const r = await seedSample({ adapter: createAdapter(j.request), projectKey: 'SG' });
  expect(j.state.priorityRejections).toBe(1);
  expect(r.created).toHaveLength(8);
  expect(r.notes.join(' ')).toMatch(/Priority/);
});
test('a second run creates nothing', async () => {
  const j = fakeSiteJira();
  const a = createAdapter(j.request);
  await seedSample({ adapter: a, projectKey: 'SG' });
  const r = await seedSample({ adapter: a, projectKey: 'SG' });
  expect(r.created).toEqual([]);
  expect(r.notes).toContain('Sample release already exists');
  expect(j.state.issues).toHaveLength(8);
});
test('falls back to Task when there is no Story type', async () => {
  const j = fakeSiteJira({ types: ['Task', 'Bug'] });
  const r = await seedSample({ adapter: createAdapter(j.request), projectKey: 'SG' });
  expect(new Set(j.state.issues.map((i) => i.fields.issuetype.id))).toEqual(new Set(['1']));
  expect(r.notes.join(' ')).toMatch(/No Story issue type/);
});

test('matches Story by untranslatedName on a localized site', async () => {
  const j = fakeSiteJira({ localized: { Story: '스토리', Task: '작업', Bug: '버그' } });
  const r = await seedSample({ adapter: createAdapter(j.request), projectKey: 'SG' });
  expect(r.notes.join(' ')).not.toMatch(/No Story issue type/);
  expect(j.state.issues.filter((i) => i.fields.issuetype.id === '1')).toHaveLength(5);
});
test('the blocked issue is the outward side of the Blocks link', async () => {
  const j = fakeSiteJira();
  await seedSample({ adapter: createAdapter(j.request), projectKey: 'SG' });
  const byKey = Object.fromEntries(j.state.issues.map((i) => [i.key, i.fields.summary]));
  expect(byKey[j.state.links[0].inwardIssue.key]).toBe('[Sample] Upstream dependency');
  expect(byKey[j.state.links[0].outwardIssue.key]).toBe('[Sample] Export invoices as PDF');
});
test('resetSample deletes only [Sample] issues and the sample version', async () => {
  const j = fakeSiteJira();
  const a = createAdapter(j.request);
  await seedSample({ adapter: a, projectKey: 'SG' });
  j.state.issues.push({ key: 'SG-99', fields: { summary: 'Real work', labels: [SAMPLE_LABEL] } });
  const r = await resetSample({ adapter: a, projectKey: 'SG' });
  expect(r.deleted).toHaveLength(8);
  expect(r.versionRemoved).toBe(true);
  expect(j.state.issues.map((i) => i.key)).toEqual(['SG-99']);
  expect(j.state.versions.find((v) => v.name === SAMPLE_VERSION)).toBeUndefined();
});
