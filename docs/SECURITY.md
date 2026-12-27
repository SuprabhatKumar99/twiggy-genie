# Security and privacy

## Identity and isolation

bcryptjs uses cost 12. Passwords over bcrypt’s 72-byte boundary are rejected. HS256 JWTs have a 12-hour lifetime and issuer twiggy. The web app stores the bearer credential in sessionStorage. Signing out clears the tab credential. This does not revoke a copied JWT. Serve only through HTTPS outside localhost, retain the Helmet CSP, avoid third-party client scripts and rotate JWT_SECRET to invalidate all outstanding sessions if compromised.

Authentication binds the JWT subject to a request-local MCP server instance. Strict Zod schemas reject extra user IDs. Every order read, streaming subscription and state transition checks ownership. The customer can change their own profile. The model has no profile editor, reset action, checkout or cancellation tool. Placement is always a separate approval action in Genie. External clients must implement their own human approval UX. See [the transaction design](../ARCHITECTURE.md).

## Food policy

* veg accepts veg only. jain requires both veg and jain_friendly. eggetarian permits veg and egg. nonveg allows all types. Applicable policies intersect.
* The supported dataset allergens are peanut, tree_nut, egg, milk products (dairy), soy, gluten and shellfish. Common synonyms are normalized. Generic nuts blocks both peanut and tree_nut. Unknown structured allergens are rejected. Egg dishes are also blocked for an egg allergy.
* Profile allergens and saved order allergens are combined. Explicit order budgets are hard upper bounds. The preferred budget is advisory and displayed separately. Profile edits invalidate all pending confirmations. The server recomputes the cart before minting and consuming an approval.
* A restaurant must be open and in the saved city. Carts contain one restaurant. Replacement rolls back entirely when its target is ineligible.
* These checks use supplied metadata. They cannot establish ingredients omitted by a restaurant or kitchen cross-contact. Free-text extraction is fallible. Enter critical restrictions in the structured profile and verify the preview. This is a simulated competition catalogue.

## Untrusted content

Eight supplied descriptions contain anomalous text. Preserve the source but omit descriptions from discovery, menu results and model input. Render text with React escaping. Tool permissions, row ownership, payment limits and approvals live in application code. The Gemini prompt alone cannot authorize an operation. Never embed API keys in VITE variables. Chat requests send recent history, city, preferences and relevant tool data to Google. Do not type secrets or payment details. Messages and tool names are stored in PostgreSQL. Start fresh deletes current messages and cart data. It retains orders and invocation records.

## Competition exposure

POST /api/eval/token intentionally provides anonymous access to fresh isolated profiles. This is required for judging. It grants real access to simulated ordering and can consume Gemini quota through chat. There is no email or password on evaluation accounts. The endpoint allows 120 creations per IP per minute. Registration and login each allow 20. Chat allows 50 turns per minute. The shared API limit is 2,400. Limits are per process. A reverse proxy may aggregate callers and the SDK bridge originates from loopback. Configure ingress throttling and provider spending caps. Keep the test route reachable to judges. After the contest restrict or remove anonymous enrollment, expire evaluation records according to a retention policy, and configure backups and monitoring.

The server allows the configured browser origin and requests without Origin. Set ORIGIN to the exact public scheme and host, without a trailing slash. Forward Authorization intact. Do not expose the database port. Database and provider secrets belong in the host’s secret manager. Production deployments need log redaction at the proxy too.

## Verification

Tests cover forged identity, negative quantities, invalid confirmations, concurrent claims, stale profile and cart versions, blocked allergens, non-vegetarian traps, all eight suspect descriptions, cross-user SSE and order access. npm audit initially reported an Effect advisory via Prisma configuration. The root override selects Effect 3.22.6. Verify the override again when upgrading Prisma. An automated dependency audit is not a penetration test.
