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

### Production verification, 27 December 2026

[Public app](https://twiggy-genie-fawn-three.vercel.app/) runs revision c6774c4. The database was migrated and seeded with 120 restaurants and 3,000 dishes. The operator must claim the temporary hosted database before expiry to retain service.

* The public health check and anonymous evaluation token request returned HTTP 200. The token response contained only the token field. Unauthenticated MCP returned 401.
* The official MCP SDK listed 11 tools and passed checks covering all four diets, cart isolation, allergy rejection, invalid confirmation, checkout, tracking and cancellation. A separate order streamed all five states through DELIVERED.
* Live Gemini in Chromium passed the tool trace, human approval, placement and ACCEPTED event checks on retry. One prior run stalled after viewing the cart.
* Hosted Chromium checks remain intermittent. Each of the four scenarios passed individually across runs, including profile protection after saving an address. One standard suite run passed three of four, with a timeout loading the profile after refresh. Other runs stalled during checkout. The local suite passed four of four. Investigate hosted request latency and repeat the browser suite before claiming reliable browser performance.
* The last standard hosted rerun passed 1/4. Desktop approval passed, desktop shopping and both mobile scenarios failed. A subsequent contract spot check returned 200 and exactly one token field with the official example, and 401 for unauthenticated MCP.

## Browser reliability follow-up

On 27 December 2026 the redeployed app reduced duplicate discovery and order requests, protected cancellation from stale events, bounded read retries and reduced the food image transfer to 527 kB. Writes and confirmations are never automatically retried. Build, 30 Vitest tests and all four local browser tests passed.

The unchanged hosted Playwright suite passed 4/4 three consecutive times on [Ubuntu](https://github.com/SuprabhatKumar99/twiggy-genie/actions/runs/52133415595) and 4/4 three consecutive times on [Windows](https://github.com/SuprabhatKumar99/twiggy-genie/actions/runs/52133664181). The developer workstation still saw intermittent stalls on the public URL, with 3/4 in its last run. The remote MCP contract passed.

On 1 January 2027 the public homepage returned 200 but /health returned 500 and the hosted database connection failed. The temporary database claim deadline has passed. Verify database retention with the owner before replacing any data. Restore a persistent database and rerun the contract and hosted workflow before advertising a live demo.
