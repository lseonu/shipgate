# Devpost entry: ShipGate (paste-ready)

**Project name:** ShipGate

**Elevator pitch (under 200 characters):**
A go/no-go release gate inside Jira: eight deterministic checks, one verdict per fix version, waivers with a reason and an audit trail, served to people, Rovo and coding agents.

**Try it out:**
- Source code: https://github.com/lseonu/shipgate
- Install link: <paste from developer console → Distribution once sharing is on>

**Video:** <YouTube URL after upload>

**Built with:** atlassian-forge, forge-ui-kit, jira, rovo, mcp, javascript, react, jest

---

## About the project

### Inspiration
Release day in Jira usually means scrolling boards and asking around: is anything still blocked, did every story get acceptance criteria, who owns that last open issue? When someone decides a risk is fine, the reason lives in a chat thread and is gone a week later. We wanted one clear answer per fix version, from the data the team already keeps in Jira.

### What it does
ShipGate adds a page to every Jira project. Pick a fix version and it runs eight checks: unfinished work, open high-priority issues, issues blocked by unfinished work (read from Jira issue links), flagged impediments, stories without an "Acceptance criteria" section, unassigned open work, forbidden labels, and a missing or past release date.

It returns one verdict (GO, GO WITH WARNINGS, or NO-GO) and a readiness score, and every failing check lists the exact issues and why. When a risk is acceptable, anyone can waive a check, but only with a written reason; the waiver records who, when and why, and every waiver and revocation lands in an audit log. A readiness trend shows how the release got to GO, and each project sets its own policy: any check can block, warn, or be off.

The same engine is exposed as a Rovo agent, **Release Captain** (actions: list releases, check release gate, waive a check), and as MCP tools (`check_release_gate`, `list_releases`), so a coding agent can check the gate before it tags a release. A "Load sample release" button creates a sample version with deliberate problems, so judges can try it in seconds.

### How we built it
ShipGate is a single Forge app: a UI Kit `jira:projectPage`, Forge resolvers, Forge KVS for policies, waivers and history, plus `rovo:agent`, `action` and `rovo:mcp` modules. Every surface calls one service function on top of a pure rules engine with no Jira calls of its own, which is covered by 97 Jest tests, including one that checks the Rovo action and the MCP tool return the same verdict as the page. It reads Jira as the signed-in user, has no external servers or egress, and is eligible for Runs on Atlassian.

### Challenges we ran into
- Jira returns issue type and status names in the viewer's language, so a Korean-language site broke type matching. We match on Jira's `untranslatedName` and stable status-category keys instead.
- Issue-link direction is easy to get backwards (`inwardIssue` vs `outwardIssue`); we verified it on a live site and locked it in with a test.
- Mixing an ES-module app with Forge's CommonJS packages broke the bundle until we handled default-import interop explicitly.

### Accomplishments that we're proud of
A verdict you can trust because it's deterministic: no AI guesses about release readiness, the same answer on the page, in Rovo and over MCP, and every exception explained in an audit log.

### What we learned
How far UI Kit gets you toward a native Jira look, and how to keep one rules engine behind several Forge surfaces without duplicating logic.

### What's next for ShipGate
Custom checks defined per project, a release-blocking automation rule when the verdict is NO-GO, and Confluence release notes generated from a GO verdict.

---

## Notes for the form
- Rovo / MCP: deployed in the app, but not demonstrated live in the video because the test site had no Rovo chat active. Claim those tracks only if you can show them working.
- Before submitting, open the install link on a second site and confirm the page loads.
