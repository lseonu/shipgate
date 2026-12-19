// The one service every surface calls: project page resolvers, Rovo actions and MCP tools.
import { runChecks, CHECK_TITLES } from '../engine/checks.js';
import { computeVerdict, summarize } from '../engine/verdict.js';
import { CHECK_IDS } from '../engine/policy.js';
import { JiraError } from '../jira/adapter.js';
import { ValidationError } from '../store/index.js';

export function userMessage(e) {
  if (e instanceof JiraError) {
    if (e.status === 401 || e.status === 403) return `ShipGate cannot read this project (${e.status}). Check that the app has access and you have permission to browse the project.`;
    if (e.status === 404) return `Not found (404): ${e.message}`;
    if (e.status === 0) return `Something went wrong reaching Jira: ${e.message}. Try again.`;
    return `Jira returned an error (${e.status}): ${e.message}`;
  }
  if (e instanceof ValidationError || e instanceof ServiceError) return e.message;
  return `Something went wrong: ${e?.message ?? e}. Try again.`;
}

export class ServiceError extends Error {
  constructor(message, extra = {}) {
    super(message);
    Object.assign(this, extra);
  }
}

const sortVersions = (vs) =>
  [...vs].filter((v) => !v.archived).sort((a, b) => {
    if (a.released !== b.released) return a.released ? 1 : -1;
    return (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999') || String(a.name).localeCompare(String(b.name));
  });

export function createReleaseGate({ adapter, store, today = () => new Date().toISOString().slice(0, 10), now = () => new Date() }) {
  async function listReleases(projectKey) {
    if (!projectKey) throw new ServiceError('A project key is required.');
    const versions = await adapter.listVersions(projectKey);
    return sortVersions(versions).map(({ id, name, releaseDate, released }) => ({ id: String(id), name, releaseDate: releaseDate ?? null, released: Boolean(released) }));
  }

  async function resolveVersion(projectKey, idOrName) {
    const versions = await listReleases(projectKey);
    if (!versions.length) throw new ServiceError('No versions yet. Click Load sample release or create a version in Releases.', { code: 'NO_VERSIONS' });
    if (!idOrName) {
      return versions.find((v) => !v.released) ?? versions[0];
    }
    const q = String(idOrName).trim();
    const lower = q.toLowerCase();
    const match =
      versions.find((v) => v.id === q) ||
      versions.find((v) => v.name === q) ||
      versions.find((v) => v.name.toLowerCase() === lower) ||
      versions.find((v) => v.name.toLowerCase().includes(lower));
    if (!match) {
      throw new ServiceError(`Version "${q}" not found in ${projectKey}. Available: ${versions.map((v) => v.name).join(', ')}.`, { code: 'VERSION_NOT_FOUND' });
    }
    return match;
  }

  async function evaluateRelease(projectKey, idOrName, { save = true } = {}) {
    const version = await resolveVersion(projectKey, idOrName);
    const [policy, flaggedFieldId, blocksLinkAvailable] = await Promise.all([
      store.getPolicy(projectKey),
      adapter.getFlaggedFieldId().catch(() => null),
      adapter.hasBlocksLinkType().catch(() => false),
    ]);
    const { issues, truncated } = await adapter.fetchVersionIssues(version.id, flaggedFieldId);
    const waivers = await store.listWaivers(version.id);
    let verdict;
    if (issues.length === 0) {
      verdict = { verdict: 'NO DATA', readiness: null, checks: [], waivedCount: 0, evaluatedAt: now().toISOString() };
    } else {
      const results = runChecks({ version, issues, policy, flaggedFieldId, blocksLinkAvailable, today: today() });
      verdict = computeVerdict(results, waivers, now());
    }
    if (save && verdict.verdict !== 'NO DATA') {
      await store.appendHistory(version.id, { timestamp: verdict.evaluatedAt, readiness: verdict.readiness, verdict: verdict.verdict });
    }
    const summary = issues.length === 0
      ? `NO DATA: ${version.name} has no issues. Add issues to this fix version, or load the sample release.`
      : summarize(verdict);
    return {
      projectKey,
      version,
      verdict: verdict.verdict,
      readiness: verdict.readiness,
      checks: verdict.checks,
      waivers,
      issueCount: issues.length,
      truncated,
      policy,
      evaluatedAt: verdict.evaluatedAt,
      summary,
    };
  }

  function assertCheck(checkId) {
    if (!CHECK_IDS.includes(checkId)) {
      throw new ServiceError(`Unknown check "${checkId}". Valid checks: ${CHECK_IDS.join(', ')}.`, { code: 'UNKNOWN_CHECK' });
    }
  }

  async function waiveCheck(projectKey, idOrName, checkId, reason, accountId) {
    assertCheck(checkId);
    if (!reason || !String(reason).trim()) throw new ServiceError('A reason is required to waive a check.', { code: 'REASON_REQUIRED' });
    const version = await resolveVersion(projectKey, idOrName);
    const waiver = await store.addWaiver(version.id, { checkId, accountId, reason }, now());
    return { version, waiver, checkTitle: CHECK_TITLES[checkId] };
  }

  async function revokeCheckWaiver(projectKey, idOrName, checkId, accountId) {
    assertCheck(checkId);
    const version = await resolveVersion(projectKey, idOrName);
    const waiver = await store.revokeWaiver(version.id, checkId, accountId, now());
    return { version, waiver };
  }

  async function getHistory(projectKey, idOrName) {
    const version = await resolveVersion(projectKey, idOrName);
    return { version, history: await store.getHistory(version.id), audit: await store.getWaiverAudit(version.id) };
  }

  return { listReleases, resolveVersion, evaluateRelease, waiveCheck, revokeCheckWaiver, getHistory };
}

/** Wraps a call so every surface gets {ok:true,...} or {ok:false,error} instead of a throw. */
export async function safely(fn) {
  try {
    return { ok: true, ...(await fn()) };
  } catch (e) {
    return { ok: false, error: userMessage(e), code: e?.code ?? (e instanceof JiraError ? `HTTP_${e.status}` : 'ERROR') };
  }
}
