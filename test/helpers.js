// Builders for SAMPLE issues shaped like /rest/api/3/search/jql results.
export const DONE = { name: 'Done', statusCategory: { key: 'done' } };
export const OPEN = { name: 'In Progress', statusCategory: { key: 'indeterminate' } };

export function adfDoc(text, heading) {
  const content = [];
  if (heading) content.push({ type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: heading }] });
  content.push({ type: 'paragraph', content: [{ type: 'text', text }] });
  return { type: 'doc', version: 1, content };
}

export function issue(key, fields = {}) {
  return {
    key,
    fields: {
      summary: `[Sample] ${key}`,
      status: DONE,
      priority: { name: 'Medium' },
      issuetype: { name: 'Task' },
      assignee: { accountId: 'u1', displayName: 'Sample User' },
      labels: [],
      description: null,
      issuelinks: [],
      ...fields,
    },
  };
}

export function memoryKvs() {
  const data = new Map();
  return {
    data,
    async get(k) { return data.has(k) ? structuredClone(data.get(k)) : undefined; },
    async set(k, v) { data.set(k, structuredClone(v)); },
    async delete(k) { data.delete(k); },
  };
}
