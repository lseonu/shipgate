// Per-project policy, per-version waivers (with audit trail) and readiness history.
import { mergePolicy } from '../engine/policy.js';

export const HISTORY_LIMIT = 30;
const HISTORY_DEDUPE_MS = 60_000;

export class ValidationError extends Error {}

export function createStore(kvs) {
  const read = async (key, fallback) => (await kvs.get(key)) ?? fallback;

  return {
    async getPolicy(projectKey) {
      return mergePolicy(await read(`policy:${projectKey}`, {}));
    },
    async hasSavedPolicy(projectKey) {
      return (await kvs.get(`policy:${projectKey}`)) != null;
    },
    async savePolicy(projectKey, policy) {
      let merged;
      try { merged = mergePolicy(policy); } catch (e) { throw new ValidationError(e.message); }
      await kvs.set(`policy:${projectKey}`, merged);
      return merged;
    },

    async listWaivers(versionId) {
      return (await read(`waivers:${versionId}`, { active: [], audit: [] })).active;
    },
    async getWaiverAudit(versionId) {
      return (await read(`waivers:${versionId}`, { active: [], audit: [] })).audit;
    },
    async addWaiver(versionId, { checkId, accountId, reason }, now = new Date()) {
      if (!reason || !String(reason).trim()) throw new ValidationError('Reason is required');
      const rec = await read(`waivers:${versionId}`, { active: [], audit: [] });
      const waiver = { checkId, accountId: accountId ?? 'unknown', reason: String(reason).trim(), timestamp: now.toISOString() };
      const replaced = rec.active.find((w) => w.checkId === checkId);
      if (replaced) rec.audit.push({ ...replaced, replacedAt: waiver.timestamp });
      rec.active = rec.active.filter((w) => w.checkId !== checkId).concat(waiver);
      rec.audit.push({ ...waiver, event: 'waived' });
      await kvs.set(`waivers:${versionId}`, rec);
      return waiver;
    },
    async revokeWaiver(versionId, checkId, accountId, now = new Date()) {
      const rec = await read(`waivers:${versionId}`, { active: [], audit: [] });
      const existing = rec.active.find((w) => w.checkId === checkId);
      if (!existing) throw new ValidationError(`No active waiver for ${checkId}`);
      rec.active = rec.active.filter((w) => w.checkId !== checkId);
      rec.audit.push({ ...existing, event: 'revoked', revokedBy: accountId ?? 'unknown', revokedAt: now.toISOString() });
      await kvs.set(`waivers:${versionId}`, rec);
      return existing;
    },

    async getHistory(versionId) {
      return read(`history:${versionId}`, []);
    },
    async appendHistory(versionId, entry) {
      const history = await read(`history:${versionId}`, []);
      const last = history[history.length - 1];
      if (last && Date.parse(entry.timestamp) - Date.parse(last.timestamp) < HISTORY_DEDUPE_MS) history.pop();
      history.push(entry);
      const capped = history.slice(-HISTORY_LIMIT);
      await kvs.set(`history:${versionId}`, capped);
      return capped;
    },
  };
}
