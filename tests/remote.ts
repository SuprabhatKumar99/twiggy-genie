import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const base = process.env.BASE_URL ?? "http://localhost:4180";
const token = await fetch(base + "/api/eval/token", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    diet: "veg",
    allergens: ["peanut"],
    city: "Bengaluru",
    budget: 500,
  }),
});
assert.equal(token.status, 200);
const headers = { Authorization: "Bearer " + (await token.json()).token };
const c = new Client({ name: "competition-check", version: "1.0.0" });
await c.connect(
  new StreamableHTTPClientTransport(new URL("/mcp", base), {
    requestInit: { headers },
  }),
);
const tool = async (name: string, args = {}) => {
  const r = await c.callTool({ name, arguments: args });
  assert.ok(!r.isError, name);
  return r.structuredContent as Record<string, unknown>;
};
try {
  const list = (await c.listTools()).tools;
  assert.ok(list.every((t) => t.outputSchema && t.inputSchema));
  console.log(list.map((t) => t.name));
  await tool("search_restaurants", {
    city: "Bengaluru",
    cuisine: "South Indian",
  });
  await tool("get_menu", { restaurant_id: "R001" });
  assert.equal(
    (await c.callTool({ name: "add_to_cart", arguments: { dish_id: "D0010" } }))
      .isError,
    true,
  );
  await tool("add_to_cart", { dish_id: "D0001" });
  assert.equal((await tool("view_cart")).total, 343);
  const { confirmation_id } = await tool("preview_order");
  const { id } = await tool("place_order", { confirmation_id });
  assert.equal((await tool("track_order", { order_id: id })).status, "PLACED");
  if (!process.env.FOLLOW) {
    assert.equal(
      (await tool("cancel_order", { order_id: id })).status,
      "CANCELLED",
    );
  } else {
    const s = await fetch(base + "/api/orders/" + id + "/events", {
      headers,
      signal: AbortSignal.timeout(180000),
    });
    const states = [
      ...new Set(
        (await s.text())
          .split("\n")
          .filter((x) => x.startsWith("data: "))
          .map((x) => JSON.parse(x.slice(6)).status),
      ),
    ];
    console.log(states);
    assert.deepEqual(states, [
      "PLACED",
      "ACCEPTED",
      "PREPARING",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
    ]);
  }
  console.log("Remote checks passed");
} finally {
  await c.close();
}
