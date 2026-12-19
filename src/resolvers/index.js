// Project-page resolvers: thin wrappers over the shared service.
import { safely } from '../service/releaseGate.js';
import { seedSample, resetSample } from '../service/seedSample.js';
import { CHECK_TITLES } from '../engine/checks.js';

export const RESOLVER_NAMES = ['getVersions', 'evaluate', 'getPolicy', 'savePolicy', 'waive', 'revokeWaiver', 'seedSample', 'resetSample', 'getHistory'];

export function registerResolvers(resolver, { getGate, getStore, getAdapter }) {
  const projectKeyOf = (context) => context?.extension?.project?.key;

  resolver.define('getVersions', ({ context }) =>
    safely(async () => ({ projectKey: projectKeyOf(context), versions: await getGate().listReleases(projectKeyOf(context)), checkTitles: CHECK_TITLES })));

  resolver.define('evaluate', ({ payload, context }) =>
    safely(() => getGate().evaluateRelease(projectKeyOf(context), payload?.versionId)));

  resolver.define('getPolicy', ({ context }) =>
    safely(async () => ({ policy: await getStore().getPolicy(projectKeyOf(context)), saved: await getStore().hasSavedPolicy(projectKeyOf(context)) })));

  resolver.define('savePolicy', ({ payload, context }) =>
    safely(async () => ({ policy: await getStore().savePolicy(projectKeyOf(context), payload?.policy) })));

  resolver.define('waive', ({ payload, context }) =>
    safely(() => getGate().waiveCheck(projectKeyOf(context), payload?.versionId, payload?.checkId, payload?.reason, context?.accountId)));

  resolver.define('revokeWaiver', ({ payload, context }) =>
    safely(() => getGate().revokeCheckWaiver(projectKeyOf(context), payload?.versionId, payload?.checkId, context?.accountId)));

  resolver.define('seedSample', ({ context }) =>
    safely(() => seedSample({ adapter: getAdapter(), projectKey: projectKeyOf(context) })));

  resolver.define('resetSample', ({ context }) =>
    safely(() => resetSample({ adapter: getAdapter(), projectKey: projectKeyOf(context) })));

  resolver.define('getHistory', ({ payload, context }) =>
    safely(() => getGate().getHistory(projectKeyOf(context), payload?.versionId)));
}
