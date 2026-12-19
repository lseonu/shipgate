// "Load sample release": creates a clearly labelled [Sample] fix version with deliberate problems.
import { ServiceError } from './releaseGate.js';

export const SAMPLE_VERSION = 'ShipGate Sample 1.0';
export const SAMPLE_LABEL = 'shipgate-sample';

const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const doc = (...content) => ({ type: 'doc', version: 1, content });
const withAC = (text) => doc(para(text), { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Acceptance criteria' }] },
  { type: 'bulletList', content: [{ type: 'listItem', content: [para('Given the feature, when it is used, then it works as described.')] }] });

// key: local name; story: use Story type; done: transition to Done after creation.
const SAMPLE_ISSUES = [
  { ref: 'upstream', summary: 'Upstream dependency', story: false, assign: true, desc: doc(para('SAMPLE DATA: an unfinished dependency that blocks another issue.')) },
  { ref: 'crash', summary: 'Payment retry crashes on timeout', story: false, priority: 'Highest', assign: true, desc: doc(para('SAMPLE DATA: open Highest-priority bug.')) },
  { ref: 'blocked', summary: 'Export invoices as PDF', story: true, assign: true, desc: withAC('SAMPLE DATA: blocked by the upstream dependency.'), blockedBy: 'upstream' },
  { ref: 'noac', summary: 'Dark mode for settings', story: true, assign: true, done: true, desc: doc(para('SAMPLE DATA: a story with no acceptance-criteria section.')) },
  { ref: 'unassigned', summary: 'Audit log retention setting', story: true, assign: false, desc: withAC('SAMPLE DATA: nobody is assigned.') },
  { ref: 'ok1', summary: 'Login page copy update', story: true, assign: true, done: true, desc: withAC('SAMPLE DATA: finished story.') },
  { ref: 'ok2', summary: 'Rate limit the public API', story: true, assign: true, done: true, desc: withAC('SAMPLE DATA: finished story.') },
  { ref: 'ok3', summary: 'Release notes draft', story: false, assign: true, done: true, desc: doc(para('SAMPLE DATA: finished task.')) },
];

export async function seedSample({ adapter, projectKey, today = new Date() }) {
  const call = adapter.call;
  const notes = [];
  const project = await call(`/rest/api/3/project/${encodeURIComponent(projectKey)}`);
  const me = await call('/rest/api/3/myself');

  // Version: reuse if present.
  const versions = (await call(`/rest/api/3/project/${encodeURIComponent(projectKey)}/versions`)) ?? [];
  let version = versions.find((v) => v.name === SAMPLE_VERSION);
  if (version) {
    const existing = await call('/rest/api/3/search/jql', {
      method: 'POST',
      body: { jql: `fixVersion = ${Number(version.id)} AND labels = ${SAMPLE_LABEL}`, fields: ['summary'], maxResults: 1 },
    });
    if ((existing?.issues ?? []).length) {
      return { versionName: SAMPLE_VERSION, versionId: String(version.id), created: [], notes: ['Sample release already exists'], alreadyExisted: true };
    }
  } else {
    const releaseDate = new Date(today.getTime() + 7 * 86400_000).toISOString().slice(0, 10);
    version = await call('/rest/api/3/version', {
      method: 'POST',
      body: { name: SAMPLE_VERSION, projectId: Number(project.id), releaseDate, description: 'SAMPLE DATA created by ShipGate' },
    });
  }

  // Issue types. Names are localized for the calling user, so match on untranslatedName when Jira gives it.
  const meta = await call(`/rest/api/3/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes`);
  const types = meta?.issueTypes ?? meta?.values ?? [];
  const english = new Map((project?.issueTypes ?? []).map((t) => [String(t.id), t.untranslatedName ?? t.name]));
  const typeName = (t) => String(t.untranslatedName ?? english.get(String(t.id)) ?? t.name ?? '').toLowerCase();
  const find = (name) => types.find((t) => typeName(t) === name);
  const standard = types.filter((t) => !t.subtask && (t.hierarchyLevel ?? 0) === 0);
  const task = find('task') ?? standard[0] ?? types.find((t) => !t.subtask);
  const story = find('story') ?? task;
  if (!task) throw new Error('This project has no issue type ShipGate can create.');
  if (!find('story')) notes.push(`No Story issue type; used ${task.name} instead (the acceptance-criteria check only looks at Stories).`);

  let dropPriority = false;
  let dropAssignee = false;
  const created = [];
  const keys = {};
  for (const s of SAMPLE_ISSUES) {
    const fields = {
      project: { key: projectKey },
      summary: `[Sample] ${s.summary}`,
      issuetype: { id: (s.story ? story : task).id },
      labels: [SAMPLE_LABEL],
      fixVersions: [{ id: String(version.id) }],
      description: s.desc,
    };
    if (s.priority && !dropPriority) fields.priority = { name: s.priority };
    if (s.assign && !dropAssignee) fields.assignee = { accountId: me.accountId };
    let res;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        res = await call('/rest/api/3/issue', { method: 'POST', body: { fields } });
        break;
      } catch (e) {
        const msg = String(e.message).toLowerCase();
        if (e.status === 400 && msg.includes('priority') && fields.priority) {
          delete fields.priority;
          dropPriority = true;
          notes.push('Priority could not be set on this project, so sample issues were created without it (the high-priority check will pass).');
        } else if (e.status === 400 && msg.includes('assignee') && fields.assignee) {
          delete fields.assignee;
          dropAssignee = true;
          notes.push('Assignee could not be set on this project, so sample issues were created unassigned.');
        } else throw e;
      }
    }
    keys[s.ref] = res.key;
    created.push(res.key);
  }

  for (const s of SAMPLE_ISSUES.filter((x) => x.blockedBy)) {
    try {
      // Verified on a live site: inwardIssue blocks outwardIssue, so the blocked issue goes in outwardIssue.
      await call('/rest/api/3/issueLink', {
        method: 'POST',
        body: { type: { name: 'Blocks' }, inwardIssue: { key: keys[s.blockedBy] }, outwardIssue: { key: keys[s.ref] } },
      });
    } catch (e) {
      notes.push(`Could not create the "is blocked by" link (${e.status}): the blocker check will have nothing to find.`);
    }
  }

  for (const s of SAMPLE_ISSUES.filter((x) => x.done)) {
    try {
      const t = await call(`/rest/api/3/issue/${keys[s.ref]}/transitions`);
      const done = (t?.transitions ?? []).find((x) => x.to?.statusCategory?.key === 'done');
      if (done) await call(`/rest/api/3/issue/${keys[s.ref]}/transitions`, { method: 'POST', body: { transition: { id: done.id } } });
      else notes.push(`${keys[s.ref]} has no transition to Done; left open.`);
    } catch (e) {
      notes.push(`Could not move ${keys[s.ref]} to Done (${e.status}).`);
    }
  }

  return { versionName: SAMPLE_VERSION, versionId: String(version.id), created, notes, alreadyExisted: false };
}

// "Remove sample data": deletes only issues labelled shipgate-sample in this project, then the sample version.
export async function resetSample({ adapter, projectKey }) {
  const call = adapter.call;
  const found = await call('/rest/api/3/search/jql', {
    method: 'POST',
    body: { jql: `project = "${String(projectKey).replace(/"/g, '')}" AND labels = ${SAMPLE_LABEL}`, fields: ['summary'], maxResults: 100 },
  });
  const deleted = [];
  for (const issue of found?.issues ?? []) {
    if (!String(issue.fields?.summary ?? '').startsWith('[Sample]')) continue;
    try {
      await call(`/rest/api/3/issue/${issue.key}?deleteSubtasks=true`, { method: 'DELETE' });
    } catch (e) {
      if (e.status === 403) throw new ServiceError(`You need the Delete issues permission in this project to remove sample data (${issue.key} was not deleted${deleted.length ? `; deleted ${deleted.join(', ')}` : ''}).`);
      throw e;
    }
    deleted.push(issue.key);
  }
  const versions = (await call(`/rest/api/3/project/${encodeURIComponent(projectKey)}/versions`)) ?? [];
  const version = versions.find((v) => v.name === SAMPLE_VERSION);
  if (version) await call(`/rest/api/3/version/${version.id}`, { method: 'DELETE' });
  return { deleted, versionRemoved: Boolean(version) };
}
