# Twiggy Genie status

## Verified locally

| Phase | Delivered | Observed verification |
|---|---|---|
| 1 | npm workspaces, Prisma migration, authentication, profiles, discovery and cart | PostgreSQL 19, idempotent 120 restaurant and 3,000 dish seed, six cities and 40 intents |
| 2 | Authenticated Streamable HTTP, 11 tools, evaluation tokens, confirmation and simulator | Official SDK round trips, Inspector R001, real transactions and concurrent checkout |
| 3 | Responsive UI, Gemini streaming, traces, cart and review | Live Chromium checkout and Gemini quantity plus replacement test |
| 4 | Evaluation runner, separate retry, adversarial cases, SSE and QA | 29 Vitest tests, four Playwright cases, all five persisted delivery states |
| 5 | Private Docker Compose deployment, walkthrough and operator documentation | Node 24 and PostgreSQL 17 healthy, private remote SDK cancellation, SSE and browser suite passed |

## Results and limitations

* Final Gemini run completed all 40 turns on one revision. 35 passed, up from the historical 25/40. Ten failures were resolved with zero regressions and zero detected cart safety violations. See [observed results](evals/report.md) and [all answers and scores](evals/results.json).
* IDs 5, 15, 20, 29 and 34 failed because the requested biryani or eligible dessert did not exist in the delivery city. The app retained all restrictions and asked about alternatives. These remain scored failures.
* The final build, 29 Vitest cases, four Chromium cases, SDK contract, Docker health checks and all five live delivery states passed locally. Gemini quota and transient provider errors can still affect future runs. Free-text extraction can miss unusual allergy wording. Structured preferences are authoritative.
* Cuisine imagery is illustrative. Order delivery and cancellation are simulated. One active chat per user and rate counters are local to one process. SSE snapshots read from PostgreSQL every second. Browser checks cover Chromium desktop and mobile viewports. No formal accessibility certification or production load test has been performed.
* The brief includes an evaluation checklist. No separate scoring screenshot was found in the project. The supplied UI reference and dataset README were reviewed.
* Optional voice, group ordering and learned preference memory were deferred. Chat has recent history and a Hinglish language instruction. No separate Hinglish quality score was measured.


## Public submission

The public repository is [SuprabhatKumar99/twiggy-genie](https://github.com/SuprabhatKumar99/twiggy-genie). The Vercel build includes an HTTPS MCP client and persisted order transitions after idle periods. The local bundle, 29 backend tests and four browser checks passed.
