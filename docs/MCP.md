# Remote MCP integration

Use Streamable HTTP at /mcp with Authorization: Bearer TOKEN on every request. The server is stateless. POST supports initialization, notifications, tools/list and tools/call. Standalone GET event streams and DELETE sessions are unsupported and return 405. The separate order event stream uses the commerce API.

## Inspector in PowerShell

Run from a trusted terminal. The token is a temporary credential. Avoid shared shell logs.

```powershell
$base = 'http://localhost:4180'
$profile = '{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}'
$token = (Invoke-RestMethod -Method Post -Uri "$base/api/eval/token" -ContentType 'application/json' -Body $profile).token
npx --yes @modelcontextprotocol/inspector --cli "$base/mcp" --transport http --header "Authorization: Bearer $token" --method tools/list
npx --yes @modelcontextprotocol/inspector --cli "$base/mcp" --transport http --header "Authorization: Bearer $token" --method tools/call --tool-name get_menu --tool-arg restaurant_id=R001
```

For an executable client run `npm run remote`. Set BASE_URL for another deployment. The script obtains its own token and uses the official TypeScript SDK to place and cancel one simulated order. FOLLOW=1 watches delivery instead. The Inspector CLI returned structured R001 menu data locally.

## Tool reference

All inputs are JSON objects. The canonical schemas are in apps/server/src/modules/mcp/spec.ts and are discoverable with tools/list. Errors from business rules return isError with text. Success includes structuredContent and matching JSON text.

| Tool | Arguments | Result |
|---|---|---|
| search_restaurants | optional city, cuisine, q, price_band, is_open, filters | restaurants with up to five matching dishes each |
| get_menu | restaurant_id and optional filters | restaurant and full eligible dishes |
| add_to_cart | dish_id, optional quantity and constraints | updated cart |
| view_cart | {} | lines, total, restrictions, issues and ETA |
| update_cart_item | dish_id, absolute quantity, optional replacement_id | updated cart |
| remove_from_cart | dish_id | updated cart |
| set_constraints | diet, allergens or budget | tightened limits and current issues |
| preview_order | optional constraints | cart, confirmation_id, expires, requires_extra_confirmation |
| place_order | confirmation_id and extra_confirmed when required | new order and events |
| track_order | order_id | current owned order and events |
| cancel_order | order_id | cancelled order if eligible |

Filters include diet, allergens, budget, q, jain_friendly, max_price, min_rating, min_spice, max_spice and max_eta. Spice ranges from 0 through 5. Ratings filter both restaurants and dishes. Search defaults to open restaurants in the saved city. Use is_open false to inspect closed venues. Search filters are read-only. Persist hard order constraints using set_constraints or pass them with add_to_cart. An existing budget can only decrease. Explicit constraints expire on checkout or an authenticated Start fresh reset.

## Approval protocol

For the example user, D0001 at R001 costs ₹343. D0010 contains peanut and must be rejected. Call add_to_cart with {"dish_id":"D0001","quantity":1}, then preview_order with {}. Display all lines, destination, total and ETA. Ask for approval and wait. Above ₹2,000 ask a second time. Submit {"confirmation_id":"<returned value>"} only after approval, adding "extra_confirmed":true for the higher amount. Use the returned id as order_id. A stale preview requires a new review. Never blindly retry a placement.

The server validates possession and state of the confirmation and any required flag. It cannot verify whether an external assistant actually asked a human. An external client is responsible for that interaction.
