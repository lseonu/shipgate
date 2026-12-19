# Demo video: ShipGate (2:32)

Rendered from the live app on a Jira Cloud site with `~/shipgate-video/build.py` (scenes in `scenes.json`). Narration is Kokoro TTS (voice `af_heart`); captions are burned in, and `shipgate-demo.srt` can be uploaded to YouTube as a caption track.

| Time | Screen | Narration |
| --- | --- | --- |
| 0:00 | Title card | This is ShipGate: a release gate that lives inside Jira, and answers one question for every fix version. Can we ship it? |
| 0:08 | "Release day is a guessing game" | Blockers hide in issue links, stories ship without acceptance criteria, and exceptions are made without a record. |
| 0:21 | Empty state, Load sample release | ShipGate adds a page to every Jira project; one click loads a sample release with deliberate problems. |
| 0:31 | NO-GO · 37% ready | Eight deterministic checks, one verdict: NO-GO, four blocking checks. |
| 0:41 | Blocking cards | Each failing check names the issues and why: an open Highest crash, a story blocked by unfinished work. |
| 0:53 | Jira issue ACME-3, "is blocked by ACME-1" | The blocker comes straight from the issue link in Jira. |
| 1:01 | More blocking cards | A story without acceptance criteria; an open issue with no owner. |
| 1:07 | Waive dialog | Anyone can waive a check, but only with a written reason. |
| 1:13 | Waived card | Who, when and why are recorded; readiness updates. |
| 1:20 | Waiver audit log | Every waiver and revocation is logged. |
| 1:27 | Policy settings | Each check can block, warn or be off, per project. |
| 1:39 | GO · 100% ready | After the team fixes the issues in Jira, the gate passes. |
| 1:48 | Readiness trend | How the release got there, one evaluation at a time. |
| 1:53 | Rovo agent + MCP card | Release Captain (three actions) and two MCP tools share the same engine. Shown as the manifest, not run live: Rovo chat was not active on the test site. |
| 2:08 | Built on Forge card | UI Kit, Forge storage, pure rules engine with 97 tests, no external servers. |
| 2:25 | Closing card | One clear verdict for every release. |
