// Rovo actions (Release Captain) and MCP tools. Both call the same service functions.
import { safely } from '../service/releaseGate.js';
import { CHECK_IDS } from '../engine/policy.js';

const projectKeyOf = (payload) =>
  (payload?.projectKey || payload?.context?.jira?.projectKey || '').toString().trim().toUpperCase() || null;
const accountIdOf = (payload, context) =>
  context?.principal?.accountId ?? payload?.context?.accountId ?? context?.accountId ?? 'unknown';

const NEED_PROJECT = 'A Jira project key is required (for example "SG"). Ask the user which project.';

export function formatGate(r) {
  if (!r.ok) return `ERROR: ${r.error}`;
  const lines = [`Release ${r.version.name} in ${r.projectKey}: ${r.verdict}${r.readiness == null ? '' : ` (${r.readiness}% ready)`}`];
  if (r.verdict === 'NO DATA') lines.push(r.summary);
  for (const c of r.checks) {
    if (c.status === 'pass') continue;
    const keys = c.offenders.map((o) => o.key);
    const more = keys.length > 10 ? ` +${keys.length - 10} more` : '';
    const tag = c.status === 'waived' ? `WAIVED (was ${c.originalStatus.toUpperCase()}) by ${c.waiver.accountId}: "${c.waiver.reason}"` : c.status.toUpperCase();
    lines.push(`- [${tag}] ${c.id}: ${c.title}. ${c.detail}${keys.length && c.status !== 'skipped' ? ` Issues: ${keys.slice(0, 10).join(', ')}${more}` : ''}`);
  }
  const passing = r.checks.filter((c) => c.status === 'pass').map((c) => c.id);
  if (passing.length) lines.push(`Passing: ${passing.join(', ')}`);
  if (r.truncated) lines.push('Note: only the first 300 issues were evaluated.');
  lines.push('Verdict computed by ShipGate deterministic rules; report it as-is.');
  return lines.join('\n');
}

/** Machine-readable gate result, used by MCP tools and the parity test. */
export function gateJson(r) {
  if (!r.ok) return { error: r.error };
  return {
    project: r.projectKey,
    version: r.version.name,
    verdict: r.verdict,
    readiness: r.readiness,
    checks: r.checks.map((c) => ({ id: c.id, status: c.status, offenders: c.offenders.map((o) => o.key) })),
    waivers: r.waivers.map(({ checkId, accountId, reason, timestamp }) => ({ checkId, accountId, reason, timestamp })),
    truncated: r.truncated,
    summary: r.summary,
  };
}

export function createActions(getGate) {
  return {
    // ---- Rovo actions ----
    async listReleases(payload) {
      const projectKey = projectKeyOf(payload);
      if (!projectKey) return NEED_PROJECT;
      const r = await safely(async () => ({ releases: await getGate().listReleases(projectKey) }));
      if (!r.ok) return `ERROR: ${r.error}`;
      if (!r.releases.length) return `${projectKey} has no versions yet. The user can click "Load sample release" on the ShipGate project page.`;
      return [`Versions in ${projectKey} (unreleased first):`, ...r.releases.map((v) => `- ${v.name}${v.released ? ' (released)' : ''}${v.releaseDate ? `, release date ${v.releaseDate}` : ', no release date'}`)].join('\n');
    },

    async checkReleaseGate(payload) {
      const projectKey = projectKeyOf(payload);
      if (!projectKey) return NEED_PROJECT;
      return formatGate(await safely(() => getGate().evaluateRelease(projectKey, payload?.versionName)));
    },

    async waiveCheck(payload, context) {
      const projectKey = projectKeyOf(payload);
      if (!projectKey) return NEED_PROJECT;
      if (!payload?.reason || !String(payload.reason).trim()) return 'A reason is required to waive a check. Ask the user why this risk is acceptable. Nothing was stored.';
      if (!CHECK_IDS.includes(payload?.checkId)) return `Unknown check "${payload?.checkId}". Valid checks: ${CHECK_IDS.join(', ')}.`;
      const r = await safely(() => getGate().waiveCheck(projectKey, payload.versionName, payload.checkId, payload.reason, accountIdOf(payload, context)));
      if (!r.ok) return `ERROR: ${r.error}`;
      const after = await safely(() => getGate().evaluateRelease(projectKey, r.version.id));
      return `Waived "${r.checkTitle}" on ${r.version.name}. Reason recorded: "${r.waiver.reason}" at ${r.waiver.timestamp}.\n\nUpdated gate:\n${formatGate(after)}`;
    },

    // ---- MCP tools (exposed through the rovo:mcp module) ----
    async mcpCheckReleaseGate(payload) {
      const projectKey = projectKeyOf(payload);
      if (!projectKey) return JSON.stringify({ error: NEED_PROJECT });
      const r = await safely(() => getGate().evaluateRelease(projectKey, payload?.versionName));
      return JSON.stringify(gateJson(r), null, 1);
    },

    async mcpListReleases(payload) {
      const projectKey = projectKeyOf(payload);
      if (!projectKey) return JSON.stringify({ error: NEED_PROJECT });
      const r = await safely(async () => ({ releases: await getGate().listReleases(projectKey) }));
      return JSON.stringify(r.ok ? { project: projectKey, releases: r.releases } : { error: r.error }, null, 1);
    },
  };
}
