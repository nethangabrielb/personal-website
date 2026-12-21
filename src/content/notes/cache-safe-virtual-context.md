---
title: "pi-vctx: Cache-Safe Virtual Context for Long-Horizon Coding Agents"
description: "Replacing lossy LLM compaction and cache-busting rolling masks with OS-style demand paging and break-even KV cache gating."
published: "2026-12-21"
studioId: "11e3605f-c20f-4e5d-b6e7-efd07068d323"
studioVersion: "36ac6300-1a05-46ae-9e50-5c52cac03453"
---

# What if coding agents had virtual memory?

An operating system doesn't need to keep every page of memory resident in RAM. It can move inactive pages to disk and retrieve them when a process needs them again.

I wondered how much of that idea I could borrow for a coding agent's context window.

That became [pi-vctx](https://github.com/nethangabrielb/pi-vctx), a context management extension I built for the Pi coding agent. I kept the TypeScript core independent of Pi so it could be integrated into other agent harnesses.

The interesting part was figuring out when to evict something.

Say my coding agent reads a 340-line authentication module, makes a few changes, runs the tests, and spends the next fifty turns working on something else.

Would it be cheaper to remove that file from its context?

I'd have said yes. It's hundreds of lines of code the model probably doesn't need anymore, and I'm paying to send them back on every request.

When I replayed six of my own Pi sessions with cached input priced at 2% of regular input, removing old tool outputs as the conversation progressed increased the estimated input cost by **43.7%**.

Keeping everything was cheaper.

## The expensive part of removing a file from context

Once I'm a hundred turns into a multi-file refactor, I usually start running into context pressure. Eventually, Pi pauses to have the model summarize the conversation, and I get to wait while it compresses its own history.

The part that bothers me is what survives that summary. There's a meaningful difference between remembering that a configuration value needs updating and remembering the exact value I specified fifty turns ago.

Rolling observation masking seemed like a reasonable alternative. Keep recent tool outputs intact and replace older ones with short placeholders. There's no additional model call, and the raw token count drops considerably.

Then I read [Context Has a Price](https://arxiv.org/abs/2611.22238).

Consider what happens to the authentication module from earlier. Here's a simplified view of two consecutive requests:

```text
Request 1

[System prompt][Read auth.ts][50 turns of work][New message]

Request 2

[System prompt][Placeholder][50 turns of work][New message]
```

A provider using prefix caching can reuse computation for the identical beginning of those requests. Once it reaches the placeholder, the two sequences diverge.

All fifty turns after that file read can lose their cached prefix, even though I haven't changed a single character in them.

And if I replace another old tool output on the next turn, I can end up paying that penalty again.

## When is it actually worth removing context?

Here's a simplified example of the calculation that ended up in pi-vctx.

Suppose I have 20,000 tokens of old tool output I can remove, followed by another 60,000 tokens of conversation. I expect the session to continue for twelve more turns.

At a 50x cache discount, keeping those old outputs for another twelve turns costs the equivalent of:

```text
12 × 0.02 × 20,000 = 4,800 input tokens
```

Assuming regular input pricing for cache writes, invalidating the cached conversation after them costs an additional:

```text
(1 - 0.02) × 60,000 = 58,800 input tokens
```

I'd spend more than twelve times what I expect to save.

Now change just one thing. Suppose there are only 3,000 tokens after the earliest output I want to remove.

```text
(1 - 0.02) × 3,000 = 2,940 input tokens
```

I'd go ahead and remove it.

Both examples free up exactly 20,000 tokens. Where those tokens sit in the conversation changes the decision.

The [eviction policy](https://github.com/nethangabrielb/pi-vctx/blob/main/src/core/gate.ts) uses the following inequality:

$$R \cdot c \cdot B > (w - c) \cdot S$$

Where:

- `R` is the estimated number of remaining turns, defaulting to 12.
- `c` is the cache-read price relative to regular input.
- `B` is the estimated number of tokens saved by replacing eligible outputs.
- `w` is the cache-write price relative to regular input.
- `S` is the estimated number of tokens following the earliest replacement.

I generalized the paper's `(1 - c)` term to `(w - c)` to account for providers that charge a cache-write premium. Anthropic's 1.25x write multiplier, for example, makes invalidating an existing prefix more expensive.

The engine gets those prices from the active model's metadata, derives its available context budget from Pi's compaction settings, and adjusts its token estimates using reported provider usage.

There's still a fairly obvious limitation here. I have no idea how many more turns I'm going to spend debugging something. Twelve is an estimate, and occasionally the next message is going to be `/clear`.

## Borrowing a few ideas from virtual memory

Two other papers, [Folio](https://arxiv.org/abs/2611.16627) and [Pichay](https://arxiv.org/abs/2603.09023), gave me a useful way to think about what should happen to the outputs I remove.

An operating system can move a page out of physical memory without losing its contents. If a process needs that page again, the OS retrieves it.

I wanted something similar for tool results.

pi-vctx saves raw outputs to disk under `.pi/vctx/<sessionId>/refs/`. When enough old outputs accumulate and the calculation makes sense, it replaces them in a single batch with compact references.

The authentication module might now look something like this:

```text
[Paged out #obs_042 | read src/auth.ts | 340 lines, 11.2KB |
 Call read_ref("obs_042") if needed]
```

The model still knows which file it read, how large it was, and how to get it back. It can even request a specific range of lines.

The trickiest part was deciding where to put those lines when the model asks for them.

My instinct was to restore the original tool result in place. That would give me a fairly tidy conversation history and immediately invalidate the prefix cache I'd spent all this effort preserving.

So the [engine](https://github.com/nethangabrielb/pi-vctx/blob/main/src/core/engine.ts) leaves the reference exactly where it is. The recovered content arrives as a new tool result at the end of the conversation.

```text
[System prompt][#obs_042][50 turns of work][read_ref result]
```

The model gets the original bytes back without another edit to its history. I also pin the file so subsequent batches leave it alone while the agent is actively working on it.

Between batches, the engine reapplies the same mapping of tool call IDs to references on every request. That keeps its portion of the existing prefix byte-for-byte identical.

Reading [Masking Stale Observations](https://arxiv.org/abs/2606.00408) and [How Fast Do Agents Rot?](https://arxiv.org/abs/2609.01660) also made me more conservative about what I'd allow the engine to remove.

Failed tests, errors and stack traces stay verbatim. Recent turns get a protected window of up to eight turns, normally bounded by 30% of the effective context budget. Under severe context pressure, that narrows to 15%, with a minimum of two protected turns.

I'd much rather pay for a stack trace than watch the agent rediscover the same error.

## Testing without fooling myself

I spent almost as much effort on the benchmark harness as I did on the engine.

One particularly easy way to get misleading results is to run two versions of the same workload against a provider that supports prefix caching. The first run can warm the cache for the second.

For offline replays, I built `OwnCacheMeter`, which estimates reusable prefixes against each session's own previous outbound requests. For live comparisons, I added a unique nonce to each run's prompt to prevent the two versions from sharing the same cached conversation.

I started with six anonymized Pi sessions of my own, ranging from 190 to 326 turns and peaking at 166,000 to 368,000 raw tokens.

I replayed each session three ways:

- **Vanilla:** Keep the entire conversation intact.
- **Rolling masking:** Continuously replace old tool outputs as they fall outside the recent window.
- **pi-vctx:** Accumulate eligible outputs and replace them in batches using the eviction policy.

### How much does the cache discount matter?

These are the estimated input costs relative to keeping everything in context, calculated under three different pricing schedules.

| Cache pricing | Rolling masking | pi-vctx |
|---|---:|---:|
| 10x discount, 1.25x writes | −33.6% | **−38.4%** |
| 10x discount, regular writes | **−40.1%** | −39.5% |
| 50x discount, regular writes | +43.7% | **−21.7%** |

The middle row is worth looking at.

With a standard 10x cache discount, rolling masking actually came out slightly cheaper. Across the six sessions, though, it made 838 changes to the historical context. pi-vctx flushed between one and three times per session and kept the original outputs available for recovery.

At a 50x discount, the same rolling strategy became more expensive than leaving everything untouched. pi-vctx came out **45.5% cheaper than rolling masking** under that pricing schedule.

Across the reported replays, the estimated warm cache hit rate for pi-vctx ranged from 97.4% to 99.1%.

Those replays tell me what it would have cost to process the recorded conversations under those pricing assumptions. They can't tell me whether a model would have made the same decisions after I removed part of its context.

For that, I needed to give it something to do.

## Can the agent still finish the task?

I built a small synthetic repository with three specification files containing six exact constants, followed by fourteen fairly bulky service modules.

Reading everything in full would take roughly 95,000 tokens. I gave each agent an effective context budget of 40,000.

The task was to synchronize configuration across the repository using the values from those early specification files. I used `node --test` to verify the result and gave each run a six-minute timeout.

I ran each model once with vanilla Pi and once with pi-vctx, using the same context budget and no extension-specific configuration overrides.

| Model | Vanilla Pi | pi-vctx | LLM compactions |
|---|---:|---:|---:|
| DeepSeek V4.1 Flash | Timeout at 360.1s | Pass, 197.0s | 2 → 0 |
| GLM-5.3 Flash | Pass, 91.0s | Pass, 52.0s | 3 → 0 |
| GPT-6.3 Astra | Pass, 64.7s | Pass, 69.2s | 0 → 0 |

GLM was probably the cleanest comparison. Both runs finished in 21 turns and passed the same tests. Vanilla Pi spent 36.9 seconds compacting its conversation. The difference in total runtime was 39 seconds.

The two runs cost $0.0346 and $0.0359 respectively.

DeepSeek finished with pi-vctx and timed out without it. The successful run also cost more, so I'd be careful about reading that result as a cost saving.

The row I was actually most relieved to see was GPT-6.3 Astra.

It made targeted line-range reads, used roughly 5,500 uncached input tokens, and never put enough pressure on the context window to trigger a flush. Both runs passed, with pi-vctx taking 4.5 seconds longer.

That run also gave me a useful check on the cache meter. My implementation estimated a 96.7% warm cache hit rate. The provider reported 96.8%.

## What happened after 152 turns on a real codebase?

In the synthetic benchmark, GPT-6.3 Astra finished the entire task without triggering a single eviction. I wanted to see what would happen if I gave it enough time to actually fill its context window.

I ran pi-vctx during a 152-turn coding session on a production TypeScript application, using GPT-6.3 Astra with its native 272k context window and no configuration overrides.

For the first 128 turns, absolutely nothing got evicted.

The agent kept reading files, making changes and running tools until the provider reported 254,493 input tokens in a single request. Throughout those 128 turns, pi-vctx hadn't replaced a single historical tool result.

Here's what happened on turn 129.

| Turn | Actual input tokens | Cumulative flushes | Folded results | Page faults |
|---|---:|---:|---:|---:|
| 128 | 254,493 | 0 | 0 | 0 |
| 129 | 77,243 | 1 | 80 | 0 |
| 152 | 108,288 | 1 | 80 | 0 |

**The prompt shrank by 177,250 tokens (69.6%) in a single turn.**

Eighty old tool results were replaced with compact references. Their original contents were still available on disk, and the agent carried on working without calling another model to summarize the conversation.

What I found more interesting was what happened afterwards.

The session continued for another 23 turns. By turn 152, the input had grown back to 108,288 tokens.

Of the eighty tool results I'd just paged out, the agent didn't request a single one back.

I could have made the context considerably smaller by aggressively evicting everything older than a handful of turns. If the agent then spent the next ten turns retrieving files it still needed, I'd have traded one context management problem for another.

At least during those remaining 23 turns, there was no evidence of that happening.

There's no vanilla Pi run of this exact session to compare against, so I can't tell you how much money or wall-clock time the extension saved me. I also wouldn't interpret a 69.6% reduction in prompt size as a 69.6% reduction in cost, particularly given how much of that prompt may already have been cached.

What I can say is that I got through 152 turns on a real codebase with one batch eviction, zero page faults and zero LLM compactions.

## Where I'd expect this to help

If you usually finish a ticket in ten or fifteen turns and clear your session afterwards, there's a good chance the eviction policy won't do anything.

One small addition inspired by the [Harness Sensitivity Audit](https://arxiv.org/abs/2612.06911) does work from the first turn. When a search or lookup tool silently returns an empty string, array or object, pi-vctx wraps it in an explicit `EMPTY_RESULT` response so the model can distinguish an empty result from a missing response.

Local inference also needs a different calculation. When I'm running a model through llama.cpp or Ollama, I'm more concerned about filling the KV cache and having to process a large prompt again. In local mode, pi-vctx uses a 65% high-water mark instead of the API pricing calculation.

Even on hosted models, available context eventually takes priority over cost. At 80% of the effective window, the engine can force a batch eviction that the pricing calculation would otherwise reject. That's particularly expensive on models with heavily discounted cache reads.

The live benchmark is also just one paired run per model. I'd need repeated runs across more repositories before making any claims about how often the extension improves task completion.

Going into this project, I was mostly concerned with how much context I could remove.

After replaying six sessions, testing three models and watching a real session grow past 250,000 input tokens, I'm considerably more interested in how long I can leave that context alone.

In that 152-turn session, the answer was 128 turns.

I only had to touch the history once.

---

[Source code](https://github.com/nethangabrielb/pi-vctx) · [npm package](https://www.npmjs.com/package/pi-vctx) · [Full benchmark results and reproduction instructions](https://github.com/nethangabrielb/pi-vctx/blob/main/bench/BENCHMARK.md)

### References and further reading

- [Folio: Recoverable Multi-Resolution Context Folding for Long-Horizon Language Agents](https://arxiv.org/abs/2611.16627)
- [Context Has a Price: Adding and Removing Context for LLM Coding Agents under Prefix Caching](https://arxiv.org/abs/2611.22238)
- [The Missing Memory Hierarchy: Demand Paging for LLM Context Windows](https://arxiv.org/abs/2603.09023)
- [Masking Stale Observations Helps Search Agents — Until It Doesn't: A Regime Map and Its Mechanism](https://arxiv.org/abs/2606.00408)
- [How Fast Do Agents Rot? An Empirical Study of Long-Horizon Degradation in LLM Agents for Production Decision-Making](https://arxiv.org/abs/2609.01660)
- [What Are We Actually Measuring? A Harness Sensitivity Audit (HSA) for Agent Benchmarks](https://arxiv.org/abs/2612.06911)
