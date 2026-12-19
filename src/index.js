// Forge function entry points.
import ResolverModule from '@forge/resolver';
import { kvs } from '@forge/kvs';
import { forgeRequest } from './jira/request.js';
import { createAdapter } from './jira/adapter.js';
import { createStore } from './store/index.js';
import { createReleaseGate } from './service/releaseGate.js';
import { registerResolvers } from './resolvers/index.js';
import { createActions } from './actions/index.js';

// A fresh adapter per invocation keeps caches from leaking between users.
const getAdapter = () => createAdapter(forgeRequest);
const getStore = () => createStore(kvs);
const getGate = () => createReleaseGate({ adapter: getAdapter(), store: getStore() });

// @forge/resolver is CommonJS; under "type": "module" the default import can be the whole exports object.
const Resolver = ResolverModule.default ?? ResolverModule;
const resolver = new Resolver();
registerResolvers(resolver, { getGate, getStore, getAdapter });
export const handler = resolver.getDefinitions();

const actions = createActions(getGate);
export const listReleases = actions.listReleases;
export const checkReleaseGate = actions.checkReleaseGate;
export const waiveCheck = actions.waiveCheck;
export const mcpCheckReleaseGate = actions.mcpCheckReleaseGate;
export const mcpListReleases = actions.mcpListReleases;
