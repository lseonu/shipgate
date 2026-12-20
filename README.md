# ShipGate: release go/no-go gate for Jira, Rovo and MCP agents

ShipGate answers one question before every release: **can we ship this fix version?** It runs eight deterministic checks over the issues in a Jira fix version and returns **GO**, **GO WITH WARNINGS** or **NO-GO**, with a readiness percentage and every offending issue linked. No LLM is involved in the verdict, so the same input always gives the same answer.

Jira's Releases page shows a few warnings. ShipGate adds what it lacks: a per-project policy where each check blocks, warns or is off; audited waivers (who, when, why, kept after revocation); a readiness trend; and one verdict served identically to three surfaces:

1. **Jira project page** (Project → ShipGate): pick a version, evaluate, waive, tune the policy.
2. **Rovo agent "Release Captain"**: ask "Can we ship ShipGate Sample 1.0?" and it calls the gate, cites issue keys, and records waivers only with a reason.
3. **MCP tools** (`check_release_gate`, `list_releases`) through the Atlassian MCP server (`rovo:mcp` module), so a coding agent in an IDE or terminal checks the gate before tagging a release.

Runs on Atlassian: ShipGate has no external egress and no third-party AI key. Data stays in Jira and Forge storage.

## Architecture

```
 Jira project page (UI Kit) ──resolvers──┐
 Rovo: Release Captain ──actions─────────┼──> service/releaseGate.js ──> engine/ (checks, verdict; pure)
 MCP client ──rovo:mcp tools─────────────┘            │
                                                       ├──> jira/adapter.js  (REST v3, asUser, paginated)
                                                       └──> store/           (Forge KVS: policy, waivers, history)
```

Every surface calls the same service function; `test/actions/actions.test.js` proves the Rovo action and the MCP tool return the same verdict, readiness and offenders.

## The eight checks

| Check id | Fails when | Default |
|---|---|---|
| `unfinished-work` | An issue in the version is not in a Done status | warn |
| `high-priority-open` | An open issue has priority Highest or High (configurable) | block |
| `blocked-by-open` | An open issue "is blocked by" an unfinished issue | block |
| `flagged` | An issue is flagged as an impediment (skipped if the site has no Flagged field) | block |
| `missing-acceptance-criteria` | A Story's description has no "Acceptance criteria" heading or bold line (configurable) | block |
| `unassigned` | An open issue has no assignee | block |
| `forbidden-labels` | An issue carries `do-not-ship` or `needs-qa` (configurable) | block |
| `release-date` | The version has no release date, or it is past and unreleased | warn |

Readiness = (passing + waived) / evaluated checks, rounded down. Skipped checks do not count. Any remaining blocking failure is NO-GO; any remaining warning is GO WITH WARNINGS; nothing evaluated is NO DATA.

## Sample data

**Load sample release** on the project page creates the fix version **ShipGate Sample 1.0** (description "SAMPLE DATA created by ShipGate") and 8 issues whose summaries start with `[Sample]`, all labelled `shipgate-sample`. They deliberately include an open Highest-priority bug, an issue blocked by an unfinished dependency, a Story with no acceptance criteria and an unassigned issue, so the gate shows **NO-GO, 37% ready**. Running it twice creates nothing new.

To remove it, click **Remove sample data** on the page (after a confirmation). It deletes only issues labelled `shipgate-sample` whose summary starts with `[Sample]`, plus the version. It runs as you, so you need the **Delete issues** project permission; without it the page says so and deletes nothing more. You can also search Jira for `labels = shipgate-sample`, bulk-delete the issues, then delete the version in Releases.

Everything in `test/fixtures` is SAMPLE data, not from a real site.

## Local commands

```bash
npm install
npm test                  # 97 Jest tests, offline
npm run evaluate:fixture  # whole engine over SAMPLE fixtures, prints FIXTURE DATA banner and NO-GO
forge lint                # needs the app registered (see below)
npm run verify            # all three
```

## Deploy it yourself

1. Get a free Atlassian Cloud developer site at <https://go.atlassian.com/cloud-dev> with Jira (and Rovo, for Release Captain).
2. Create an API token at <https://id.atlassian.com/manage/api-tokens>, then `forge login`.
3. `forge register` (gives `manifest.yml` your own app id; the one committed here, `7f526a47-c86b-4b2e-965a-7d7d1833a044`, belongs to the original deployment).
4. `forge deploy -e production`
5. `forge install --product jira --site <your-site>.atlassian.net -e production`
6. In the developer console (<https://developer.atlassian.com/console/myapps/>), open ShipGate → Distribution → enable sharing to get the install link. Test that link on a second free site.

The first time someone opens the page or asks Release Captain, Forge asks them to allow access, because ShipGate reads Jira as the signed-in user (it can only see what they can see).

## Judge test path

1. Install ShipGate on a Jira site with the [install link](https://developer.atlassian.com/console/install/9444a7a1-282a-46ca-9272-086dc6bef90f?signature=AYABeDvfqpaNAl5GcbgEwcY03LMAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBYVa1ryogM6dM2yq8BFnzfwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDKh3LHdd%2F02rDfd9vQIBEIA7pP0bw%2BGWk3Ut1yN0hBeBo7iwendyA9HyVovajKd63jT3jwTjRzAas9cVLAU5tpVfMtXyaCvMk%2FyaZBkAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgG7ztgJHaw1ZCzzLZzE1jT6AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM5S%2FnECwv0Plc8v5LAgEQgDtLR%2Fa5nyFn9AqTgho1PqTcQtHHnpV7c8EaTx5uWpsaKPLZEYKRnZrbtk2r64HE%2BaCdvuOise%2FozQ92LAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZUNZCgb65UuJspc87NEh4EAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzsHFeElcMVtthPqv4CARCAO4BSXVR7FWwPul2Z5smwMPBKgRR6cvULTj6Qi51Fkabi%2BrQb3AZYoeu9ydaYK9E864%2BZa32oKAplWv9rAgAAAAAMAAAQAAAAAAAAAAAAAAAAAIoMxE3x%2Ff7%2BZisRufakH5L%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKESFubOxAK178zviOCtyIcE4vprK7i8aNpaJ6m%2FryPDv0zv2qcxHjn4yfuoftwUMe5U6vqqZDzBD2z1%2FOmFoEII%2Fk%3D&product=jira). It installs "ShipGate (judges)", an unlisted copy of this same code; the main app is in Marketplace review, which disables its install link.
2. Open any Jira project → **ShipGate** in the project sidebar.
3. Click **Load sample release**. The page evaluates it: red **NO-GO · 37% ready** banner, failing checks first, each with linked `[Sample]` issues.
4. **Policy settings** tab: set "Open work is assigned" to **Warn**, Save. Back on **Gate**, **Re-run gate**: that card turns orange (warn) and readiness stays, the verdict still NO-GO because other checks block.
5. On "Stories have acceptance criteria", click **Waive**, enter a reason, **Record waiver**. The card shows "waived" with your name and reason, readiness goes up, and the Waiver audit log lists it. **Revoke waiver** keeps the audit record.
6. Re-run a few times to see the readiness trend chart.
7. Open **Rovo** → agents → **Release Captain** and ask: *Can we ship ShipGate Sample 1.0?* It answers with the same verdict and issue keys as the page. Ask it to waive a check: it asks for a reason first.
8. Optional: connect an MCP client (VS Code agent mode or Claude) to the Atlassian Rovo MCP server for the site and call `check_release_gate` with `{"projectKey": "<KEY>", "versionName": "Sample 1.0"}`.

## Rovo and MCP notes

- Release Captain needs Rovo enabled on the site. Without it, the project page works fully on its own.
- The MCP tools are action modules exposed through the `rovo:mcp` module, and return JSON.

SAMPLE OUTPUT (recorded from tests) of `check_release_gate`:

```json
{
 "project": "SG",
 "version": "ShipGate Sample 1.0",
 "verdict": "NO-GO",
 "readiness": 37,
 "checks": [
  {"id": "high-priority-open", "status": "fail", "offenders": ["SAMPLE-1"]},
  {"id": "blocked-by-open", "status": "fail", "offenders": ["SAMPLE-2"]},
  {"id": "missing-acceptance-criteria", "status": "fail", "offenders": ["SAMPLE-3"]},
  {"id": "unassigned", "status": "fail", "offenders": ["SAMPLE-4"]},
  {"id": "unfinished-work", "status": "warn", "offenders": ["SAMPLE-1", "SAMPLE-2", "SAMPLE-4", "SAMPLE-8"]},
  {"id": "flagged", "status": "pass", "offenders": []},
  {"id": "forbidden-labels", "status": "pass", "offenders": []},
  {"id": "release-date", "status": "pass", "offenders": []}
 ],
 "waivers": [],
 "truncated": false
}
```

## Known limitations

- Release Captain and the MCP tools are deployed with the app, but were not exercised end to end on our test site, which did not have Rovo chat active. The Rovo action, the MCP tool and the page share one service function, and `test/actions/actions.test.js` checks they return the same verdict.
- Issue reasons show Jira's status category (To Do, In Progress, Done) rather than the workflow status name, because status names are stored in whatever language they were created in and ShipGate's UI is English.

- At most 300 issues per version are evaluated; the page says so when a version is larger.
- Checks whose data the site lacks (no Flagged field, no Blocks link type) show as skipped with the reason, and do not count toward readiness.
- Teamwork Graph: not used. Confluence: not used.
