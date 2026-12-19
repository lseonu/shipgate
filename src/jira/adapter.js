// Jira REST v3 reads. `request(path, opts)` is injectable for tests.

export const MAX_ISSUES = 300;
const PAGE_SIZE = 100;
const FIELDS = ['summary', 'status', 'priority', 'issuetype', 'assignee', 'labels', 'description', 'issuelinks', 'duedate'];

export class JiraError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'JiraError';
    this.status = status;
  }
}

function errorMessage(res) {
  const j = res.json;
  const msgs = [...(j?.errorMessages ?? []), ...Object.values(j?.errors ?? {})];
  return msgs.join(' ') || res.text?.slice(0, 200) || `HTTP ${res.status}`;
}

export function createAdapter(request) {
  let flaggedCache;
  let blocksCache;

  async function call(path, opts) {
    let res;
    try {
      res = await request(path, opts);
    } catch (e) {
      throw new JiraError(0, `Network error: ${e.message}`);
    }
    if (!res.ok) throw new JiraError(res.status, errorMessage(res));
    return res.json;
  }

  return {
    call,

    async listVersions(projectKey) {
      return (await call(`/rest/api/3/project/${encodeURIComponent(projectKey)}/versions`)) ?? [];
    },

    async getFlaggedFieldId() {
      if (flaggedCache !== undefined) return flaggedCache;
      const fields = (await call('/rest/api/3/field')) ?? [];
      flaggedCache = fields.find((f) => (f.untranslatedName ?? f.name) === 'Flagged' || f.name === 'Flagged')?.id ?? null;
      return flaggedCache;
    },

    async hasBlocksLinkType() {
      if (blocksCache !== undefined) return blocksCache;
      try {
        const res = await call('/rest/api/3/issueLinkType');
        blocksCache = (res?.issueLinkTypes ?? []).some((t) => t.name === 'Blocks' || (t.inward ?? '').toLowerCase() === 'is blocked by');
      } catch (e) {
        if (e.status === 403 || e.status === 404) blocksCache = false;
        else throw e;
      }
      return blocksCache;
    },

    async fetchVersionIssues(versionId, flaggedFieldId) {
      const fields = flaggedFieldId ? [...FIELDS, flaggedFieldId] : FIELDS;
      const issues = [];
      let nextPageToken;
      let truncated = false;
      do {
        const page = await call('/rest/api/3/search/jql', {
          method: 'POST',
          body: { jql: `fixVersion = ${Number(versionId)} ORDER BY key ASC`, fields, maxResults: PAGE_SIZE, ...(nextPageToken ? { nextPageToken } : {}) },
        });
        issues.push(...(page?.issues ?? []));
        nextPageToken = page?.isLast === false || page?.nextPageToken ? page?.nextPageToken : undefined;
        if (issues.length >= MAX_ISSUES) {
          truncated = issues.length > MAX_ISSUES || Boolean(nextPageToken);
          issues.length = Math.min(issues.length, MAX_ISSUES);
          break;
        }
      } while (nextPageToken);
      await annotateIssueTypes(issues);
      return { issues, truncated };
    },
  };

  // Jira localizes issue type names for the calling user. Fill in untranslatedName so checks can match "Story".
  async function annotateIssueTypes(issues) {
    if (!issues.some((i) => i.fields?.issuetype && i.fields.issuetype.untranslatedName == null)) return;
    let types = [];
    try {
      types = (await call('/rest/api/3/issuetype')) ?? [];
    } catch {
      return;
    }
    const byId = new Map(types.map((t) => [String(t.id), t.untranslatedName ?? t.name]));
    for (const i of issues) {
      const t = i.fields?.issuetype;
      if (t && t.untranslatedName == null && byId.has(String(t.id))) t.untranslatedName = byId.get(String(t.id));
    }
  }
}
