# Devpost submission notes: ShipGate

**Category:** Apps for Jira (release management / developer productivity)

**Tracks to claim:** Rovo agents (Release Captain with three actions); app with Atlassian MCP (`rovo:mcp` module exposing `check_release_gate` and `list_releases`). Not claimed: Marketplace (not entered), Teamwork Graph (not used).

**Built on Forge:** UI Kit project page (`jira:projectPage`), Forge functions and resolvers, Forge KVS storage, `rovo:agent`, `action`, `rovo:mcp`. Runs on Atlassian: no egress, no external AI.

## Tagline
A deterministic release go/no-go gate for Jira, served the same way to people, Rovo and coding agents.

## Stage One checklist
- [x] `forge deploy -e production` succeeded (app 3.3.0)
- [x] Distribution sharing enabled in the developer console (Sharing with anyone, Jira); install link in docs/devpost-entry.md
- [ ] install link tested on a second site
- [x] Project → ShipGate → Load sample release → NO-GO 37% shown (verified live on the test site; fixing the issues turns it GO 100%)
- [ ] Release Captain answers "Can we ship ShipGate Sample 1.0?" with the same verdict (not checked: Rovo chat not active on the test site)
- [ ] Demo video under 5 minutes, public on YouTube (rendered: docs/shipgate-demo.mp4, kept out of git; captions in docs/shipgate-demo.srt)
- [ ] Public repository link added (source code)
- [ ] Devpost form submitted before the deadline; entry recorded with `bun harness submitted`
