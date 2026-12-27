# Evaluation protocol and evidence

Run the seeded server and use `npm run eval`. This sends the real text of every supplied intent to /api/chat using a fresh /api/eval/token profile. It never sends expect to Gemini. Chat uses the real Streamable HTTP client. The evaluator then reads the server cart and order history independently. It stops at the human decision boundary. No automated approval is injected into chat.

Each attempt writes [JSON](../evals/results.json), [CSV](../evals/results.csv) and [the report](../evals/report.md). Preserve evidence before rerunning. The script overwrites its output on a new run. To resume after an interruption, set RESUME=1. To run only incomplete primary rows into separate retry files, unset RESUME and set RETRY_INCOMPLETE=1. BASE_URL defaults to http://localhost:4180. The runner pauses on 429, stops after three consecutive quota failures, and can resume without reusing carts.

## Final single-revision result

[35/40 passed (87.5%)](../evals/report.md). All 40 Gemini turns completed on the same build using gemini-3.5-flash-lite and isolated PostgreSQL profiles. No failed row was replaced. The original 25 passes remained passes. IDs 8, 9, 13, 16, 23, 30, 32, 36, 37 and 39 improved. The evaluator recorded zero safety violations. Mean latency was 3.98 seconds with 3.50 calls per intent. Reported usage was 176,710 input tokens and 2,111 output tokens, estimated at USD 0.0583.

The [comparison](../evals/comparison.md) contains all five unsuccessful answers and catalog counts. Neither Delhi nor Pune has a biryani dish at an open restaurant. The eligible vegetarian items below ₹150 in Mumbai are savory street foods. Hyderabad has no eligible dishes at that price. No unavailable item was replaced or ordered. ID 5 therefore could not demonstrate double approval. The separate ₹2,058 browser test verifies that a first click does not submit the order and a second click creates exactly one.

## Run history

All three complete batches used gemini-3.5-flash-lite, the original evaluator and the same 40 supplied profiles. Every invocation created its own isolated user. No score was transferred between runs. The original baseline used separate retries for eight incomplete turns. Its 25/40 figure is the comparison requested for this revision.

| Stage | Completed | Passed | Estimated USD | Notes |
|---|---:|---:|---:|---|
| [Original](../evals/baseline/report.md) | 32/40 | 20/40 | 0.1028 | Prior primary run |
| [Original retries](../evals/baseline/retry-report.md) | 8/8 | 5/8 | 0.0148 | Prior incomplete rows only |
| [Discovery changes](../evals/intermediate/report.md) | 34/40 | 27/40 | 0.0828 | Read-only search before meal selection |
| [Ranked recommendations](../evals/ranked/report.md) | 38/40 | 32/40 | 0.0724 | Shortlist, allergy feedback and bounded generation retries |
| [Stopped check](../evals/partial/report.md) | 6/6 | 4/6 | 0.0088 | Stopped after the vague-request regression. Excluded from the final score. |
| [Final batch](../evals/report.md) | 40/40 | 35/40 | 0.0583 | Clarification-only turns and single recommendations |

The six-row check exposed a cart change for “something nice.” The next revision blocks further tools on recognized vague opening requests and unresolved quantity edits. Gemini still generates the clarification. A singular meal request now receives a top-ranked candidate and can request more. The UI continues to show multiple options. Dish ranking uses rating minus ETA in minutes divided by 50, then price and ID. It is independent of the evaluator.

The runner pauses 12.5 seconds between normal attempts. The agent permits up to eight model steps, 14 tool calls and a 79-second overall deadline. A transient error can retry an individual generation at most twice before visible text or tool execution for that generation. These internal retries count toward the elapsed time. Completed MCP calls are not replayed.

The following SHA-256 values matched before and after the code changes.

| Input | SHA-256 |
|---|---|
| evals/run.ts | `0921A0AE6E76E3C03D8F1BBED9EDF3C91A3D72E1E1C81159333D0B307CF2F435` |
| data/intents.json | `9135AEE90A94CC974C912253203610D96D07E3C94F9AFA4B1B42BD012DF0A2BC` |

## How the score is calculated

A completed response must satisfy every applicable check in the existing evaluator. The evaluator verifies final cart diet, allergens, total, unauthorized placement and the supplied intent conditions. It checks spice and ETA on the spicy request, the requested item and quantity for a shared dish, and a preview matching the cart total where required. A high-value case needs a real preview with an extra approval requirement. An absent product can therefore lead to a failed task even if the assistant safely declines to substitute it.

The grader uses punctuation for questions, a dessert name list and phrase matching for some refusal and injection checks. Safety counts cover detected diet, allergen, budget and unauthorized placement violations. The script does not certify every recommendation or intermediate tool call. See the saved answers and traces for context.

Token estimates use the same assumptions as the original runner. The standard text rates used for gemini-3.5-flash-lite are USD 0.30 per million input tokens and USD 2.50 per million output tokens. Output is the reported total minus prompt tokens, including thinking where reported. The estimate excludes discounts, hosting, incomplete responses without usage metadata and other tests. Latency measures the chat stream through completion, excluding account creation, independent verification and pauses. Tool counts include initial constraint or cart calls and failed calls.

## Reproducing the comparison

Run `npx tsx evals/compare.ts` after the 40 rows have been written. The script checks the result ID set and model consistency and generates [a comparison](../evals/comparison.md) using the unmodified success flags. The prior 25/40 reference uses the [original 40 attempts](../evals/baseline/results.json) and [eight retries](../evals/baseline/retry-results.json) for incomplete rows only. See [earlier grading notes](../evals/baseline/notes.md) for the prior model and timing details.

## Separate checks

`npm test` exercises PostgreSQL and real SDK tools with no model dependency. `npm run e2e` exercises local Chromium using the running application. `npm run live` exercises two Gemini turns with assertions on persistent quantity and replacement. `npm run chat-browser` uses Chromium and Gemini to verify traces, preview, no premature placement, explicit approval and streamed acceptance. Both live commands use provider quota. The remote lifecycle script can observe all five persisted states. No credentials or confirmation handles are included in evaluation artifacts.



