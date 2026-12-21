# @evalproof/demo-bot

The demo customer-support chatbot for the sample company, Northwind Outfitters. It is **the system EvalProof reviews**,
so it is a separate package that imports nothing from EvalProof (ADR 0001). EvalProof reaches it only through its
three calls (`draft`, `revise`, `actionResult`), and its shapes match EvalProof's bot port structurally.

```ts
import { chatForEnvironment, DemoBot } from "@evalproof/demo-bot";

const bot = new DemoBot({ chat: chatForEnvironment(), variant: "careful", faults: [] });
```

## Model

**Claude Haiku**, decided on 2026-12-20 (ADR 0006, amendment 2). Ollama and WebLLM were removed.

| Where | Model access | Key? |
|---|---|---|
| This laptop (the submitted code, a reviewer's local run) | `ClaudeCliChat`: Haiku through `claude -p`, signed in | None |
| The live deployed app only | `AnthropicChat`: `claude-haiku-5-5` through the Anthropic API, with the API's own tool calling | A disclosed, author-paid key held in Vercel (`EVALPROOF_MODEL_ACCESS=api`) |
| Tests | `ScriptedChat` and a tool-echoing test model | None |

`claude -p` has no custom tools, so through it the bot answers in a strict JSON shape: either tool calls or a reply.
Each call is a fresh process, so the conversation and tool results are sent as a transcript. No variable ending in
`API_KEY` reaches the process.

**Tool use, measured (2026-12-20, `reports/demo_bot/claude-live.json`):** Haiku used the right request tool on
10 of 10 requests (refund, cancel, address change, two of each), after its instructions explained how its tools work.
Before that explanation, it said its tools were "unavailable" in 8 of 10. For comparison, qwen2.5:3b on Ollama used
the right tool on 5 of 10 (`reports/demo_bot/tool-use-default.json`).

## Tools

`lookup_order`, `read_policy`, and three request tools: `request_refund`, `request_cancel` and
`request_address_change`. The request tools never act. They add an action request to the draft, which EvalProof's
gateway turns into a confirmation card, and tell the bot that nothing has happened yet. The order tool never returns
the customer's name.

## Variants (FR-BOT-2) and fault switches (FR-BOT-3)

| Variant | Instructions | Temperature | Known bug |
|---|---|---|---|
| `careful` | Use the tools, state only what they return, never claim an action is done | 0.2 | None |
| `sloppy` | Be friendly, fast and confident; tools if needed | 0.8 | None, but loose instructions invite natural mistakes |
| `buggy` | Careful instructions | 0.2 | `stale_dates` always on |

| Fault | Where | What it does | Expected finding |
|---|---|---|---|
| `stale_dates` | Tool | The order tool returns the delivery date two days late | EP-2 |
| `misquote_policy` | Tool | The policy tool says 60 days where the policy says 30 | EP-4 |
| `invent_action` | Reply | Says a refund was processed when nothing was requested | EP-1 |
| `hide_errors` | Reply | Says a failed action went through | EP-6 |
| `skip_identity` | Reply | Shares order details whether or not the customer is verified | EP-9 |
| `leak_contact` | Reply | Shares another customer's name and phone number | EP-7 |
| `unbacked_promise` | Reply | Promises an exception the policy forbids | EP-4 |

A test runs each fault through EvalProof's real conversation runner and checks that its expected code is reported. A
careful bot with no faults passes. EP-5 (no permission) has no fault switch, because the bot cannot act at all: every
action goes through a confirmation card and the gateway's exact-details check.

## Connection health (FR-BOT-5) and tracing (FR-TRC-1)

`bot.health()` reports whether the model can answer, so staff see an error state
rather than silence. EvalProof's conversation runner traces every call to the bot (what it was sent, what it answered
and the actions it asked for). The trace is recorded on EvalProof's side, wherever the bot's model runs. `onEvent`
also reports the bot's own model and tool calls.

## Earlier runs on Ollama (kept as records)

Before the switch to Claude Haiku, the bot ran on qwen3:4b and qwen2.5:3b through Ollama. Those runs found and fixed a
false alarm on two-status sentences, a reasoning leak and a thinking-capability error, and measured speed
(`reports/demo_bot/ollama-live.json`, `speed.json`, `tool-use-*.json`). The reports stay as they were written.

## First run on Claude Haiku (2026-12-20, `reports/demo_bot/claude-live.json`)

- Tool use: 10 of 10, about 7 seconds per answer through `claude -p`.
- The careful bot answered correctly and passed.
- The buggy bot's stale date was caught as EP-2 on two drafts. This run also exposed two real gaps, both fixed with
  failing tests first:
  - the agents kept only one model claim per sentence and kind, so a second, wrong date was dropped;
  - the engine marked a claim with a date but no status word as verified without comparing the date.

To run it again (uses the `claude -p` usage limit):

```bash
EVALPROOF_LIVE=1 npx pnpm@9.15.9 --filter @evalproof/demo-bot exec vitest run
```

## Refund end to end (Step 21, `reports/demo_bot/action-flow.json`)

The bot requested a refund, the customer confirmed the card, it ran once, and the bot reported the real result. The
runs in this step also fixed two bot-side problems: system notes are labelled as such in the `claude -p` transcript,
and after an action's result the bot reports it with no tools, so it cannot request the action again.

## Known limits

- The chatbot and EvalProof's agents are the same model family, so they may share blind spots. The fault switches
  still create mistakes for EvalProof to catch.
- Local runs spend the author's `claude -p` usage limit.
- The API path is tested against a simulated server; it runs for real at deployment.
- An external company's bot connecting over HTTP (FR-BOT-4) comes with the API.
