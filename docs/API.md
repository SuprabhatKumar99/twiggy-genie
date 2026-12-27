# HTTP API

JSON requests use Content-Type application/json. Errors normally return {"error":"message"}. Validation is 400, authentication 401, forbidden origin 403, missing resources 404, conflicting state 409, oversized bodies 413, throttling 429 and unavailable model configuration 503. Responses include X-Request-ID. MCP has its own protocol errors.

## Public

| Method and path | Body or response |
|---|---|
| GET /health | Database connectivity and Gemini configuration presence |
| POST /api/register | email, password, city, diet, allergens and optional budget |
| POST /api/login | email and password |
| POST /api/eval/token | city, diet, allergens and optional budget |
| POST /api/catalog/search_restaurants | public discovery filters |
| POST /api/catalog/get_menu | restaurant_id and optional filters |

Authentication endpoints return {"token":"..."}. Send Authorization: Bearer TOKEN for the following operations.

## Authenticated

| Method and path | Purpose |
|---|---|
| GET /api/profile | Profile and delivery details |
| PUT /api/profile | Replace profile with city, diet, allergens, optional budget, line, lat and lng |
| POST /api/dishes | All matching dishes using search filters |
| POST /api/TOOL_NAME | Direct commerce operation with the corresponding tool body |
| POST /api/tool/TOOL_NAME | SDK bridge for browser tool actions |
| POST /api/reset | Clear cart, constraints, chat messages and invalidate previews |
| GET /api/history | Latest 60 conversation messages in order |
| POST /api/chat | {"text":"Find a vegetarian meal under ₹300"} |
| GET /api/orders | Latest 100 orders, newest first |
| GET /api/orders/ORDER_ID/events | Authenticated SSE snapshots until terminal status |

See [the tool reference](MCP.md) for exact restaurant, menu, cart, preview, placement, tracking and cancellation bodies. Send {} for argument-free tools. Example paths include /api/search_restaurants, /api/get_menu, /api/add_to_cart and /api/preview_order.

Passwords require 10 or more characters and at most 72 UTF-8 bytes. Supply both lat and lng or omit both. Amounts are whole INR and ETA is in minutes. A missing budget means no default. Allowed diets are veg, jain, eggetarian and nonveg.

## Streaming

Use fetch with a bearer header. Each event is a data line containing JSON followed by a blank line. Chat sends delta, tool with args and ok, choices, preview, error or usage. HTTP success opens the stream. A later error event indicates a partial turn. Check the cart before retrying. Order streams emit the complete order including its event history. Reconnect using the same URL to retrieve the latest state.
