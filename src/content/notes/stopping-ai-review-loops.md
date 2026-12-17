---
title: "Stopping Autonomous Code Review Loops with Delta-Only Fix Verification"
description: "Why autonomous LLM code reviews spiral on follow-ups, and the 6 mechanical constraints I wired into my ticket runner to verify repair commits without looping."
published: "2026-12-17"
studioId: "1765e8b3-5a4c-4708-9fdd-8f592e3b0210"
studioVersion: "8f56ec66-ff05-435c-af63-22417ec358da"
---

# Why Pass 2 Shouldn't Be a Code Reviewer

A while back, I let an autonomous coding swarm loose on a backend hardening task. DeepSeek agents writing the code, GPT-6.2 Sol on xhigh thinking reviewing it.

The first round of feedback was actually pretty solid. Sol caught a few real issues, the DeepSeek agents applied the fixes, and they sent the diff back for another look. Sol flagged a few more things. Then the agents fixed those, and Sol found more.

At some point, the real bugs were gone, and somehow Sol just could not stop. Instead of saying "looks good", it started inventing synthetic edge cases just to have something to critique. The DeepSeek agents, being very obedient dutiful coding agents, tried to satisfy **every single comment**. It's not like Sol was being malicious. That's just how these reasoning models are wired. When you hand one a diff and tell it to hunt for edge cases, it treats coming back empty-handed like failing the job. Even when there's nothing left to fix, it still feels the urge to report something, so it keeps digging until it invents a problem outside the scope.

It got to a point where the whole thing had been looping for 7 hours straight and had added over 13,000 lines of bloat. I eventually had to pull in Gemini Neon just to clean up and fix the whole mess in one go. (Funny enough, Theo ran into the exact same failure mode with GPT-6.2 Sol reviewing Gemini Neon for hours, pushing it way past scope just to get a pass.)

That experience pushed me to kill the swarm completely.

After a while, I came across Matt Pocock's work while scrolling through X. I dug into it a bit more, and it I immediately ditched my old workflow I came up with myself (which I believe was so inefficient) and wanted to adopt the parts of his workflow that suited me best: breaking big tasks into small, dependency-ordered tickets (`01-*.md`, `02-*.md`, `03-*.md`) and running each one in a fresh context through my own runner (`ralph-tickets.sh`).

Here is how that setup actually works in practice:

* **Small, sequenced tickets instead of one giant prompt.** Rather than handing a swarm (I know it feels satisfying swarming agents, but it's costly, slow, and inefficient) an entire feature and hoping it keeps everything straight, I slice the work up front into ordered markdown files. Ticket 01 might set up a schema or state helper, Ticket 02 wires up the logic, Ticket 03 handles the UI. Each file spells out the exact goal and an explicit `Files:` list of what the agent is actually allowed to touch.
* **Fresh context per ticket (`ralph-tickets.sh`).** My runner steps through those tickets one by one and spins up a brand new agent session for each one. That keeps the model from dragging around tens of thousands of tokens of stale history, old file reads, and dead-end attempts from earlier tasks. Once a ticket lands, the context gets wiped and the next ticket starts clean.
* **Hard mechanical boundaries (`ralph-contract.py`).** I also stopped trusting agents on the honor system. When an agent claims "all done, tests pass," the harness doesn't take its word for it. It diffs temporary git tree snapshots to enforce the `Files:` scope gate (if the agent wandered off and edited an unrelated file, it fails immediately), and then the harness itself runs only the whitelisted repo tests and linters. Never trusting self-reported green.

Compared to the swarm, my new setup was night and day better. Diffs were smaller, easier to follow, and way less likely to break random parts of the repo.

The catch was that I could still not escape the infinite review loops of hell. It came back to hunt me. Let me explain further.

## Why autonomous review loops spiral

After watching this happen across both swarms and small tickets, it stopped looking like a prompting problem. Four dynamics compound on each other every time you put an LLM reviewer in a loop:

1. **Finding bias.** Give an LLM an open-ended "review this diff" prompt with a `FIX` verdict, and it treats saying "LGTM" as being lazy. It will invent flaws just to prove it did the work.
2. **CoT rationalization.** Cranking thinking to `xhigh` or `max` on follow-up reviews actively increases false positives. Long chains of thought anchor on skepticism and let the model talk itself into hypothetical boundary errors.
3. **Full-diff re-exposure.** Feeding the whole PR diff back on Review 2, 3, and 4 invites the reviewer to re-audit untouched lines and invent brand new requirements out of thin air.
4. **Destructive compliance.** Coding agents optimize for silencing the reviewer instead of fulfilling the spec. That is how you get 13,000 lines of defensive bloat and brand new regressions.

## The 1-review cap (and the blind spot it left)

My first fix was blunt: I put a durable `mkdir` review lock in the harness so a ticket could never sneak into a second review, and strictly capped every ticket to 1 read-only review and at most 1 repair pass. No Review 2 allowed.

That solved the infinite loop problem. 

However, I had this feeling that it does not really feel enough. So I dig deeper.

With a hard cap of 1 review, the repair commit became the only code in the entire pipeline that never got fresh eyes. And because my reviewer is noticeably stronger than my repair worker, there was no real guarantee that the repair pass fully fixed a Review 1 blocker, or that it didn't slip in a subtle bug not covered by existing tests.

At the same time, turning Review 2 back on and begging it in the prompt to "be less nitpicky" was obviously going to bring the edge-case spiral right back.

## Turning Pass 2 into a Closed-Set Fix Verifier

Instead of running a second code review, I redesigned Pass 2 so it structurally cannot act like a reviewer at all. The whole pipeline stays strictly linear:

```text
Review 1 (medium thinking) -> Repair (high thinking) -> Verify (low thinking, 1x) -> Stop
```

To keep Pass 2 from drifting into nit-hunting, I wired 6 constraints into the harness:

**1. Delta-only input**
Right before the repair worker starts, the harness snapshots the git tree (`pre_repair_tree`). Once repair finishes, Pass 2 only receives Review 1's verdict and `repair.diff` (strictly the lines changed during repair). It never sees the full ticket diff, so it cannot go wandering around untouched files looking for new complaints.

**2. Lower thinking budget (`low`)**
Review 1 runs on `medium` thinking for discovery. Pass 2 drops down to `low` thinking for confirmation. Cutting the reasoning budget on a tiny follow-up diff stops the model from over-rationalizing itself into fake edge cases.

**3. Break the reviewer persona**
There is no `RALPH_REVIEW: FIX` verdict in Pass 2. Instead, it has to fill out a closed binary checklist (`RESOLVED` or `UNRESOLVED` for each Review 1 blocker, backed by verbatim code quotes) and end with a single status:

```text
RALPH_VERIFY: PASS | FAIL | BLOCKED
```

The prompt explicitly defaults to `PASS` (precision over recall). If a blocker is fixed, move on.

**4. Executable proof before LLM opinion**
I updated the repair prompt so the worker has to add a focused regression test (still inside the ticket's `Files:` scope) for every testable behavioral blocker from Review 1. Deterministic tests prove the fix before the verifier even wakes up.

**5. Mechanical anchor gate (`verify_fail_anchored`)**
Prompt rules drift, so the scope enforcement lives in Python. After Pass 2 outputs its verdict, a verifier parses the `repair.diff` hunks and Review 1's flagged lines (accounting for line shifts). It strips citations on `RESOLVED` lines so an out-of-scope nit cannot piggyback on a fixed item, and any `FAIL` that points to unanchored, untouched code gets discarded automatically.

**6. Zero-loop topology and advisory rollout**
Because the flow stops after a single verify pass, it is structurally impossible to loop. It also defaults to `RALPH_VERIFY_REPAIR=advisory`, which logs anchored `FAIL`s to `qa-checklist.md` and records `review_verify` separately in `ralph-analytics.py`. That way I can measure real precision across actual tickets before deciding whether to flip it to blocking.

## First real run (and a calibration catch)

I tested the new pipeline live on a messy UI state-management ticket.

* **Review 1 (`gpt-6.3-astra`, `medium`)** caught 3 genuine bugs: a clean round-trip keeping stale state, a live update stalling a loading modal, and cross-tenant search cache bleed.
* **Repair (`deepseek-v4.1-flash`)** fixed all 3 and added 3 targeted regression tests.
* **Pass 2 (`gpt-6.3-astra`, `low`)** verified all 3 fixes with verbatim quotes in a single tool call, invented zero synthetic edge cases, and exited `RALPH_VERIFY: PASS`.

Run #1 also caught a nice calibration bug in my own harness. When citing lines, Pass 2 referenced `repair.diff:N` instead of the repo path `src/...:N`. Had that been a real `FAIL`, the Python anchor gate could have dropped it for not matching a repo file path. I fixed it on both ends: tightened the prompt to ask for repo paths, and added a `repair.diff:N` hunk fallback to `verify_fail_anchored` so valid `FAIL`s don't get thrown away over formatting.

## Where it stands now

Right now, I am leaving `RALPH_VERIFY_REPAIR` in `advisory` mode while I collect data across a larger batch of tickets. The main tradeoff I'm watching is whether dropping Pass 2 to `low` thinking ever causes it to rubber-stamp a genuinely half-baked repair.

So far, though, the core takeaway has held up: if an AI reviewer keeps moving the goalposts, prompting it to chill out rarely works. Restricting what it can see, cutting its thinking budget on follow-ups, and enforcing scope in code actually does.
