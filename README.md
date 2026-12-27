# Twiggy Genie

[Open Twiggy Genie](https://twiggy-genie-fawn-three.vercel.app/) · [Health](https://twiggy-genie-fawn-three.vercel.app/health) · [MCP guide](docs/MCP.md) · [Evaluation report](evals/report.md) · [Walkthrough](docs/DEMO.md)

For judging, POST a profile to `https://twiggy-genie-fawn-three.vercel.app/api/eval/token`. Connect a Streamable HTTP client to `https://twiggy-genie-fawn-three.vercel.app/mcp` with the returned bearer token. Both endpoints expect protocol requests. Use the web app link for interactive ordering.

AI-powered food ordering for India AI Open Round 2. Browse 120 restaurants and 3,000 dishes in six cities, ask Gemini to prepare a cart, review it, and track a simulated delivery. External assistants use the same eleven authenticated MCP tools as the web integration. No payment or delivery network is connected.

## Start with Docker

Use Docker Compose v2 and Node 24 LTS for the local setup utility. From a clean checkout run the following commands.

```sh
npm run setup:env
# Set GEMINI_API_KEY and GEMINI_MODEL in .env
docker compose up -d --build --wait
```

The utility generates independent local database and JWT secrets. It refuses to overwrite an existing .env. Alternatively copy .env.example and supply your own random values. Use a URL-safe hex POSTGRES_PASSWORD and a random JWT_SECRET of at least 32 bytes. Compose creates a private Postgres 17 database, migrates and seeds it, then serves both the web build and API at [localhost:4180](http://localhost:4180). [Health](http://localhost:4180/health) verifies the database and reports whether model settings are present. It does not probe the provider.

A browser guest can browse without credentials. Sign up to place orders. Set diet, allergens and delivery details in Profile. Ask Genie for a meal, inspect the trace, then use the Yes button on the cart preview. Set STEP_MS=5000 to see delivery in about 20 seconds. Use `docker compose down` to stop while retaining the named database volume.

## Native development

Use Node 24 LTS, npm and a private PostgreSQL database. Copy .env.example to .env or use the setup utility, then update DATABASE_URL to the actual PostgreSQL role, password and database. Start PostgreSQL first. The following commands assume a fresh installation.

```sh
npm ci
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run build
npm start
```

For hot frontend updates, run `npm run dev` in a second terminal. Vite proxies /api to port 4180. Restart the server after backend changes. Serve the compiled app for production.

The server reads process environment, then .env, then .env.gemini for missing keys. Existing variables take precedence, even when empty. Use a model available to your project with streaming and function calling. The evaluated setting was GEMINI_MODEL=gemini-3.5-flash-lite. No key is required to browse or run deterministic tests. Chat needs both settings. Never put them in the web package.

## Automated evaluation contract

The public token endpoint creates a fresh isolated user on every valid request. The response has exactly one token field. The JWT is valid for 12 hours. The caller needs no prior account.

```sh
curl -X POST http://localhost:4180/api/eval/token \
  -H 'Content-Type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Configure a Streamable HTTP client with `http://localhost:4180/mcp` and `Authorization: Bearer <token>`. Use the real [Inspector and SDK examples](docs/MCP.md). Supported diet strings are veg, jain, eggetarian and nonveg. D0001 belongs to R001. The sample profile can add it, but D0010 violates its allergy.

## Verification

Run commands from the repository root. For browser and client checks, have a built server running. BASE_URL can point at another isolated server. Tests create accounts and simulated orders. Run database tests against a dedicated seeded database. Never use customer data.

| Command | What it exercises |
|---|---|
| npm run build | Strict TypeScript and production web build |
| npm test | Vitest, Supertest, PostgreSQL transactions and SDK client |
| npx playwright install chromium | Browser installation |
| npm run e2e | Desktop and mobile commerce, profile, double approval and cancellation |
| npm run remote | Real Streamable HTTP tools and simulated order cancellation |
| FOLLOW=1 npm run remote | All five lifecycle states over SSE |
| npm run live | Gemini quantity edit and replacement |
| npm run chat-browser | Chromium, Gemini, MCP, explicit placement and live acceptance |
| npm run eval | All 40 supplied intents with Gemini |
| RETRY_INCOMPLETE=1 npm run eval | Separate repeat of incomplete primary rows |

On PowerShell set environment flags with `$env:FOLLOW='1'` before the command and clear them afterwards with `Remove-Item Env:FOLLOW`. Live and evaluation commands consume provider quota.

Local verification passed 29 Vitest cases and four Playwright cases. The Compose installation passed the remote cancellation and full SSE tests, all four browser cases and a live Gemini browser checkout. Inspector returned structured menu data. The live two-turn quantity and replacement test passed. See [project status](PROJECT_STATUS.md).

## Final evaluation

All 40 requests ran against the same revision of Twiggy Genie using gemini-3.5-flash-lite. **35/40 passed (87.5%)**, with no interrupted turns or detected safety violations. The earlier baseline was 25/40 after retries. No results were carried over. The original scorer and supplied intents were unchanged.

| Metric | Observed |
|---|---:|
| Newly passing | 10 |
| Regressions | 0 |
| Mean MCP calls | 3.50 |
| Mean latency | 3.98 s |
| Estimated cost | USD 0.0583 |

The five failed cases required unavailable dishes. ID 5 requested paneer biryani in Pune. IDs 15 and 29 requested chicken biryani in Delhi and Pune. IDs 20 and 34 requested a vegetarian dessert under ₹150 without tree nuts in Mumbai and Hyderabad. All five carts remained empty. The agent asked permission to consider another dish or budget. The grader counted these as failures.

Read the [report](evals/report.md), [per-intent comparison](evals/comparison.md), [methodology and earlier runs](docs/EVALUATION.md), [JSON](evals/results.json) or [CSV](evals/results.csv).


## Deployment

Choose a host that runs a persistent Node container with outbound HTTPS, a background timer, loopback connections and streaming responses. Use one replica behind HTTPS. For a single VM put a reverse proxy in front of the Compose loopback port. Forward Authorization and Origin, disable response buffering for SSE, and allow request timeouts longer than a chat turn. Route /, /api, /health and /mcp to the same application. Configure ORIGIN to the exact HTTPS origin. Use an ingress rate limit and Gemini spending caps. Never expose Postgres.

For managed Postgres build Dockerfile, inject DATABASE_URL, JWT_SECRET, ORIGIN, GEMINI_MODEL and GEMINI_API_KEY at runtime. Run `npx prisma migrate deploy` and `npm run seed` as release steps using the same image. The standalone image starts the application only. Compose runs those release steps automatically. Keep an explicit /health probe and retain the database across releases. Validate the HTTPS base with npm run remote, the browser suite and Inspector. Keep the public test token endpoint accessible for judging. See [security guidance](docs/SECURITY.md).

### Vercel deployment

The repository includes a second deployment target in vercel.json. Use a project with a managed PostgreSQL database and the production variables DATABASE_URL, JWT_SECRET, GEMINI_MODEL, GEMINI_API_KEY and ORIGIN. Set ORIGIN to the canonical public HTTPS origin. Choose STEP_MS=15000 for a one-minute simulated lifecycle. Use a dedicated database per environment. The hosted build generates Prisma, builds the Vite app and Express bundle, deploys migrations and seeds the selected database.

The Vercel handler serves the API and MCP through the same function. The server-side SDK connects to the canonical HTTPS MCP endpoint. Status reads, cancellations and event streams persist elapsed transitions, including after an idle function resumes. This avoids relying on a permanent interval in a serverless process. In-memory rate limits and single-turn locks are per instance. PostgreSQL enforces cart, confirmation and order integrity across instances.

## Stack and references

The lockfile pins the tested resolution. Node 24 is compatible with the installed engine ranges and was exercised inside Docker. Host checks used Node 26 and PostgreSQL 19. The build uses React 19, Vite 8, Tailwind 4, Motion, Lucide, Express 5, TypeScript 5.9, Prisma 7 with its PostgreSQL driver adapter, the official MCP SDK 1.x Streamable HTTP interfaces, Google Gen AI SDK and Zod 4. The SDK dependency stays on its tested 1.x API. Check compatibility before upgrading.

See the official guides for [Vite](https://vite.dev/guide/), [Tailwind](https://tailwindcss.com/docs/installation/using-vite), [Motion](https://motion.dev/docs/react-installation), [Express](https://expressjs.com/en/starter/installing.html), [Prisma](https://www.prisma.io/docs/orm/reference/system-requirements), [MCP](https://github.com/modelcontextprotocol/typescript-sdk), [Gemini function calling](https://ai.google.dev/gemini-api/docs/function-calling), [Vitest](https://vitest.dev/guide/) and [Playwright](https://playwright.dev/docs/intro).

Food imagery is original AI-generated cuisine artwork. The supplied dataset is preserved in data with original identifiers and untrusted descriptions. Exact menu photography, real dispatch, voice input and group orders are outside the implemented scope.

[Architecture and ER diagram](ARCHITECTURE.md) · [API](docs/API.md) · [MCP](docs/MCP.md) · [Security](docs/SECURITY.md) · [Walkthrough](docs/DEMO.md)


