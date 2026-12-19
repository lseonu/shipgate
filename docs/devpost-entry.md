# Devpost entry: ShipGate (paste-ready)

**Project name:** ShipGate

**Elevator pitch (under 200 characters):**
A go/no-go release gate inside Jira: eight deterministic checks, one verdict per fix version, waivers with a reason and an audit trail, served to people, Rovo and coding agents.

**Try it out:**
- Source code: https://github.com/lseonu/shipgate
- Install link: https://developer.atlassian.com/console/install/7f526a47-c86b-4b2e-965a-7d7d1833a044?signature=AYABeG3sr%2BFyvlDYLrWUSrVx9goAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBj7UhzwM4ZUS5bYhaCb0AcwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDNJGk8czTmM9Mb6dlQIBEIA7DIwOsg8fTNt1%2BKVEs32gdK0jt1GlktGYM%2BslO9jvoDtzaxhLmjDDcDd4XQSj8ptymOzQJgrI3%2BB8yzwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHMZJk9oL%2B9BrYfaIziFHcmAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMWWUNkgIENyQwoyYXAgEQgDuIVS9l4iq3xTcc85ITPWQV5KAhiRWfgI198UeTAQ8fC3%2FelAEHeMj7V5lxDwLbDL6JxjKM1klHEf3FXwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAdzqOJct2L5UWY0mlNHdIMkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwfnsyiOvbiM5p%2BcwkCARCAO56WCsbBlRKvLWzxX4ZqgNJ4zctblYH2VOKQDBemzkIEDXUR%2FFNtbiR8pjJPFl%2FcUe4sBN4e0alJPtuZAgAAAAAMAAAQAAAAAAAAAAAAAAAAAMpJMmpYh5Wn3zFXy6hvvy3%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLKlcmdqIlODHi9BwN7AeLWASDdwsgY26GCLsbS6VTforP96Cpj5awDhIRxLIn0MsSvB39tnowT5jmnae1hXkZzxyQ%3D&product=jira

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
