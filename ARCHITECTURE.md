# Architecture

In the persistent deployment, one Node process owns the web build, HTTP API, Gemini client, MCP server and lifecycle timer. PostgreSQL is the only stateful dependency.

```mermaid
flowchart TD
 UI[React app] -->|chat SSE| Agent[Genie orchestrator]
 UI -->|catalog and cart| Bridge[Authenticated tool bridge]
 Agent <-->|function calls and results| Gemini[Gemini API]
 Agent --> Client[SDK Client]
 Bridge --> Client
 Client -->|loopback HTTP| MCP
 External[Inspector or external client] -->|Bearer /mcp| MCP[Stateless SDK server]
 MCP --> Execute[Commerce transaction]
 REST[REST endpoints] --> Execute
 Execute --> Guard[GuardrailService]
 Execute --> Prisma[(PostgreSQL via Prisma)]
 Timer[Simulator] --> Prisma
 Prisma --> SSE[Order SSE]
 SSE --> UI
```

Public browsing uses the same discovery service with a transient unrestricted profile. Authentication, profile changes, history and the explicit cart reset are application endpoints. Logged-in tool actions and Genie use the SDK over Streamable HTTP. No separate ordering implementation runs in the browser.

## Data relationships

```mermaid
erDiagram
 User ||--|| UserProfile : has
 User ||--|| Address : receives
 User ||--|| Cart : owns
 User ||--o{ Order : places
 User ||--|| Conversation : owns
 User ||--o{ ToolInvocation : authorizes
 Conversation ||--o{ Message : contains
 Cart ||--o{ OrderConfirmation : authorizes
 Cart ||--o{ CartItem : holds
 Restaurant ||--o{ Dish : serves
 Restaurant ||--o{ Order : prepares
 Dish ||--o{ CartItem : references
 Dish ||--o{ OrderItem : references
 Order ||--|{ OrderItem : snapshots
 Order ||--|{ OrderStatusEvent : records
```

Cart and profile use userId as their primary key. A cart line has a composite owner/dish key. Each order captures its destination, charge, quantity and unit prices. Prices in the supplied dataset are whole rupees. The database stores them as exact integers in INR. No fractions, fees or floating-point rounding enter totals. A line has at most 99 units. Original restaurant and dish IDs remain the primary keys.

## Request sequence

1. The server validates JWT issuer, signature, expiry and subject. The SDK exposes strict inputs and structured results. Caller-supplied ownership fields fail validation.
2. Each chat turn loads the latest twelve messages and reads the authenticated profile. Common order constraints are extracted locally before Gemini starts. The agent calls view_cart or set_constraints through MCP. Gemini can add tighter constraints.
3. A bounded streaming loop passes tool declarations, history and the current cart to Gemini. It runs requests sequentially, forwards tool names and arguments to the browser and sends structured results back to the model. It removes confirmation handles, destinations and user IDs. Restaurant descriptions never enter the tool payload. The agent exposes neither placement nor cancellation to Gemini.
4. Cart changes invoke policy checks in the transaction. A successful preview supplies the review panel. The orchestrator can finish from that preview without another model call. Affirmative chat text alone cannot submit an order. The separate Yes button calls place_order. Above ₹2,000 the UI asks twice.
5. The browser subscribes to the owned order with a bearer-authenticated fetch stream. Every second the server sends the latest snapshot until delivery or cancellation. The same component appears in chat while tracking a selected order.

## Meal selection and recovery

The agent checks for a vague opening request or a quantity edit with no cart line. When it recognizes either case, it asks Gemini for one clarification, withholds tool declarations and blocks subsequent calls in the dispatcher. The initial authenticated cart read still occurs. This language check covers common phrases and is not a general semantic classifier.

On a new cart, the agent can prefetch eligible options through search_restaurants. This read-only operation uses the same persisted constraints as subsequent tool calls. A named dish for several diners triggers a dish search. Allergy, cuisine, spice and time constraints narrow a broad meal search. The agent skips this step for existing carts to preserve the context for quantity and replacement edits.

A shortlist compares all returned dishes across venues before truncating. The ranking subtracts one rating point per 50 delivery minutes. Price and ID break ties. Different dish names appear before repeated sizes. The UI can show multiple alternatives. For a singular meal request the first model call receives the leading option and a flag saying more are available. Gemini can request a wider search or clarify. Only a tool call from the model can add that suggestion during chat. No orders are placed by ranking.

Tool traces stream as the calls finish. Brief replies are held until the first paragraph, 160 characters, or generation completion. A transient provider error may retry a single generation up to twice within a 79-second turn. A user-visible text fragment, disconnected request or expired deadline prevents that retry. Only complete generations can dispatch tool calls. Previous tool results stay in context. If a search produces no choices and the cart has allergen exclusions, the UI reports which exclusions remained active.

## Transaction boundaries

The executor locks the authenticated Cart row with PostgreSQL FOR UPDATE before reading lines. Profile changes and resets also update that row first. Valid edits increment the version. Failed cart changes roll back, including atomic replacements. A tightened constraint may leave an existing line blocked so the customer can remove it. Discovery, edits, preview and placement all evaluate the current profile and saved order restrictions.

A preview stores 32 random bytes encoded in hex, owner, cart version, total and a five-minute expiry. Placement recomputes eligibility, restaurant, quantities and charge. The conditional claim updates exactly one unused, matching, unexpired row. The same transaction inserts the order, lines and initial event, empties the cart, resets order-specific restrictions and advances its version. Racing requests serialize on the cart. If the connection drops after commit, check order history before another attempt.

The timer advances each due order by one state using a conditional update on the previous state. That update and its event share one transaction. Cancellation uses a competing conditional update limited to PLACED or ACCEPTED. A unique order/status pair prevents duplicate events. STEP_MS controls the demonstration clock independently of real-world ETA.

## Delivery estimates

Travel minutes equal ceil(60 × Haversine distance in km / SPEED), with radius 6,371 km and default speed 25 km/h. Dishes add their preparation minutes. An order uses the slowest dish, assuming parallel preparation at one restaurant. Discovery shows the fastest matching ETA. is_open is authoritative for this fixed dataset. open_hours is descriptive.

| Fallback city | Latitude | Longitude |
|---|---:|---:|
| Bengaluru | 12.9716 | 77.5946 |
| Mumbai | 19.0760 | 72.8777 |
| Delhi | 28.6139 | 77.2090 |
| Hyderabad | 17.3850 | 78.4867 |
| Chennai | 13.0827 | 80.2707 |
| Pune | 18.5204 | 73.8567 |

Coordinates apply only in the saved city. Cross-city discovery uses the target city centre. Orders require the delivery city to match.

## Operating limits

For the Docker deployment run one application replica. Chat locks and IP rate counters are process-local. The timer and checkout correctness rely on PostgreSQL. SSE polls the database per connected viewer. This deployment targets the competition dataset and modest concurrency. The simulator cannot dispatch real deliveries or charge a payment method.




## Hosted function deployment

Vercel serves the compiled frontend and routes /health, /api/* and /mcp to one Express handler. Server-side MCP clients use the configured HTTPS production origin. The handler advances overdue orders when they are read, cancelled or streamed, computing timestamps from the last persisted transition. Conditional updates ensure concurrent reads cannot advance the same step twice. The native process also ticks in the background. Only PostgreSQL stores durable commerce state. Per-instance rate counters and chat locks are best effort on autoscaled functions.
