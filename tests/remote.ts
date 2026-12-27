import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const base = process.env.BASE_URL ?? "http://localhost:4180";
const endpoint = new URL("/mcp", base);
assert.equal(
  (
    await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    })
  ).status,
  401,
);
async function fresh(diet: string) {
  const token = await fetch(base + "/api/eval/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      diet,
      allergens: ["peanut"],
      city: "Bengaluru",
      budget: 500,
    }),
  });
  assert.equal(token.status, 200);
  const body = await token.json();
  assert.deepEqual(Object.keys(body), ["token"]);
  assert.ok(typeof body.token === "string" && body.token.length > 0);
  return { Authorization: "Bearer " + body.token };
}
async function connect(headers: { Authorization: string }) {
  const c = new Client({ name: "competition-check", version: "1.0.0" });
  await c.connect(
    new StreamableHTTPClientTransport(endpoint, {
      requestInit: { headers },
    }),
  );
  return c;
}
const headers = await fresh("veg");
const c = await connect(headers);
const tool = async (name: string, args = {}) => {
  const r = await c.callTool({ name, arguments: args });
  assert.ok(!r.isError, name);
  return r.structuredContent as Record<string, unknown>;
};
try {
  const list = (await c.listTools()).tools;
  assert.ok(list.every((t) => t.outputSchema && t.inputSchema));
  for (const name of [
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
  ])
    assert.ok(
      list.some((t) => t.name === name),
      name,
    );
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
  for (const diet of ["veg", "jain", "eggetarian", "nonveg"]) {
    const next = await fresh(diet);
    assert.ok(
      headers.Authorization !== next.Authorization,
      "Expected an isolated token",
    );
    const other = await connect(next);
    try {
      const cart = await other.callTool({ name: "view_cart", arguments: {} });
      assert.equal((cart.structuredContent as { total: number }).total, 0);
      const profile = await fetch(new URL("/api/profile", base), {
        headers: next,
      });
      assert.equal(profile.status, 200);
      const saved = await profile.json();
      assert.equal(saved.diet, diet);
      assert.equal(saved.city, "Bengaluru");
      assert.equal(saved.budget, 500);
      assert.deepEqual(saved.allergens, ["peanut"]);
    } finally {
      await other.close();
    }
  }
  console.log(
    "Token response shape, four diets, authenticated MCP and cart isolation passed",
  );
  assert.equal(
    (
      await c.callTool({
        name: "place_order",
        arguments: { confirmation_id: "invalid" },
      })
    ).isError,
    true,
  );
  const { confirmation_id } = await tool("preview_order");
  assert.ok(typeof confirmation_id === "string" && confirmation_id.length > 0);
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
