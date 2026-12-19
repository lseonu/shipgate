import { createAdapter, JiraError } from '../../src/jira/adapter.js';
import { fakeJira, forbidden } from '../fakeJira.js';
import { issue } from '../helpers.js';

const many = (n) => Array.from({ length: n }, (_, i) => issue(`SG-${i + 1}`));

test('follows nextPageToken across two pages', async () => {
  const jira = fakeJira({ issues: many(150) });
  const r = await createAdapter(jira.request).fetchVersionIssues('10000', null);
  expect(r.issues).toHaveLength(150);
  expect(r.truncated).toBe(false);
  expect(jira.calls.filter((c) => c.path.endsWith('search/jql'))).toHaveLength(2);
  expect(jira.calls[1].body.nextPageToken).toBe('100');
});
test('stops at 300 issues and flags truncation', async () => {
  const jira = fakeJira({ issues: many(400) });
  const r = await createAdapter(jira.request).fetchVersionIssues('10000', null);
  expect(r.issues).toHaveLength(300);
  expect(r.truncated).toBe(true);
});
test('exactly 300 issues is not truncated', async () => {
  const r = await createAdapter(fakeJira({ issues: many(300) }).request).fetchVersionIssues('1', null);
  expect(r.truncated).toBe(false);
});
test('asks for the Flagged field when known', async () => {
  const jira = fakeJira();
  await createAdapter(jira.request).fetchVersionIssues('1', 'customfield_10021');
  expect(jira.calls.find((c) => c.path === '/rest/api/3/search/jql').body.fields).toContain('customfield_10021');
});
test('finds the Flagged field and returns null without it', async () => {
  expect(await createAdapter(fakeJira().request).getFlaggedFieldId()).toBe('customfield_10021');
  expect(await createAdapter(fakeJira({ flagged: false }).request).getFlaggedFieldId()).toBeNull();
});
test('a 403 throws JiraError with status 403', async () => {
  const jira = fakeJira({ overrides: { '/rest/api/3/project/': forbidden } });
  await expect(createAdapter(jira.request).listVersions('SG')).rejects.toMatchObject({ name: 'JiraError', status: 403 });
});
test('a network failure becomes JiraError status 0', async () => {
  const a = createAdapter(async () => { throw new Error('socket hang up'); });
  const e = await a.listVersions('SG').catch((x) => x);
  expect(e).toBeInstanceOf(JiraError);
  expect(e.status).toBe(0);
});
