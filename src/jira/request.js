// Default Jira request function: calls the REST API as the current user.
import { asUser, assumeTrustedRoute } from '@forge/api';

export async function forgeRequest(path, { method = 'GET', body } = {}) {
  const res = await asUser().requestJira(assumeTrustedRoute(path), {
    method,
    headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  return { ok: res.ok, status: res.status, json, text };
}
