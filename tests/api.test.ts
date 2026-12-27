import { test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../apps/server/src/app";
import { db, config } from "../apps/server/src/config/index";
import { connect } from "../apps/server/src/modules/mcp/index";
import { tick } from "../apps/server/src/modules/simulator/index";
import { constraints } from "../apps/server/src/modules/agent/index";
import { generationRetryDelay } from "../apps/server/src/modules/agent/retry";
import {
  initialSearch,
  initialRecommendations,
  missingDetail,
  shortlist,
} from "../apps/server/src/modules/agent/discovery";
import { identity } from "../apps/server/src/modules/auth/index";
import { normalize } from "../apps/server/src/modules/guardrails/index";
import { randomUUID } from "node:crypto";
const http = request(app),
  server = app.listen(0);
const profile = { city: "Bengaluru", diet: "veg", allergens: [] };
async function fresh(p = {}) {
  return (
    "Bearer " +
    (
      await http
        .post("/api/eval/token")
        .send({ ...profile, ...p })
        .expect(200)
    ).body.token
  );
}
const call = (token: string, name: string, args = {}) =>
  http
    .post("/api/" + name)
    .set("Authorization", token)
    .send(args);
const add = (t: string, dish_id = "D0001", quantity = 1) =>
  call(t, "add_to_cart", { dish_id, quantity });
afterAll(async () => {
  server.close();
  await db.$disconnect();
});
test("generation retries stop after visible output, cancellation or deadline", () => {
  const outage = Object.assign(new Error(), { status: 503 });
  expect(generationRetryDelay(outage, 0, false, false, 30000)).toBe(1600);
  expect(
    generationRetryDelay(
      new DOMException("timeout", "AbortError"),
      1,
      false,
      false,
      30000,
    ),
  ).toBe(3200);
  expect(generationRetryDelay(outage, 0, true, false, 30000)).toBeUndefined();
  expect(generationRetryDelay(outage, 0, false, true, 30000)).toBeUndefined();
  expect(generationRetryDelay(outage, 0, false, false, 1000)).toBeUndefined();
  expect(generationRetryDelay(outage, 2, false, false, 30000)).toBeUndefined();
  expect(
    generationRetryDelay(new Error("invalid"), 0, false, false, 30000),
  ).toBeUndefined();
});
test("explicit order restrictions are extracted before Gemini", () => {
  expect(
    constraints(
      "spicy under ₹300 within 30 minutes, allergic to peanuts and dairy, vegetarian",
    ),
  ).toEqual({ diet: "veg", budget: 299, allergens: ["peanut", "dairy"] });
  expect(constraints("within 30 minutes, egg allergy")).toEqual({
    allergens: ["egg"],
  });
});
test("underspecified opening turns require clarification without model tool access", () => {
  expect(missingDetail("Please get me something nice!", true, false)).toMatch(
    /cuisine/,
  );
  expect(missingDetail("Make that three", true, false)).toMatch(/dish/);
  expect(missingDetail("Make that three", false, true)).toBeUndefined();
  expect(missingDetail("something spicy", true, false)).toBeUndefined();
  expect(missingDetail("Jain dinner", true, false)).toBeUndefined();
});
test("initial discovery does not turn quantity edits or vague requests into orders", () => {
  expect(initialSearch("make it three", false)).toBeUndefined();
  expect(initialSearch("something delicious", false)).toBeUndefined();
  expect(initialSearch("replace this dessert", true)).toBeUndefined();
  expect(initialSearch("get me paneer tikka for four", false)).toEqual({
    q: "paneer tikka",
  });
  expect(initialSearch("spicy food within 25 minutes", true)).toEqual({
    min_spice: 4,
    max_eta: 25,
  });
});
test("one meal surfaces the top pick, while browsing retains the full shortlist", () => {
  const choices = ["A", "B", "C"];
  expect(initialRecommendations("a snack under 200", choices)).toEqual({
    choices: ["A"],
    moreChoicesAvailable: true,
  });
  expect(
    initialRecommendations("show me options for a snack", choices),
  ).toEqual({ choices });
  expect(initialRecommendations("the cheapest dessert", choices)).toEqual({
    choices,
  });
  expect(initialRecommendations("one dinner", [])).toEqual({ choices: [] });
});
test("shortlist ranks all venues and shows different dishes before size variants", () => {
  const first = Array.from({ length: 20 }, (_, index) => ({
    name: "Pulao (Large)",
    rating: 4.6,
    eta: 40,
    id: "p" + index,
    price: 240,
  }));
  const last = { name: "Tikka", rating: 4.6, eta: 15, id: "t", price: 240 };
  const second = {
    name: "Pulao (Regular)",
    rating: 4.7,
    eta: 25,
    id: "r",
    price: 190,
  };
  const other = { name: "Dal", rating: 4.1, eta: 45, id: "d", price: 110 };
  const choices = shortlist([...first, last, second, other]);
  expect(choices).toHaveLength(16);
  expect(choices.slice(0, 3)).toEqual([last, second, other]);
});
test("diet-led meal discovery yields eligible options without mutating the cart", async () => {
  const token = await fresh({
    city: "Delhi",
    diet: "jain",
    allergens: ["gluten"],
  });
  const filters = initialSearch("a gluten-free Jain dinner", true);
  expect(filters).toBeDefined();
  const { body } = await call(token, "search_restaurants", filters).expect(200);
  expect(body.restaurants.length).toBeGreaterThan(0);
  for (const r of body.restaurants)
    for (const d of r.dishes) {
      expect(d.veg_type).toBe("veg");
      expect(d.jain_friendly).toBe(true);
      expect(d.allergens).not.toContain("gluten");
    }
  expect((await call(token, "view_cart")).body.items).toEqual([]);
});
test("no city hopping or silent substitutions for unavailable named foods", async () => {
  const token = await fresh({ city: "Pune", diet: "nonveg" });
  const filters = initialSearch("chicken biryani for three", false);
  expect(filters).toEqual({ q: "chicken biryani" });
  expect(
    (await call(token, "search_restaurants", filters)).body.restaurants,
  ).toEqual([]);
  const available = await call(token, "search_restaurants", {
    ...filters,
    city: "Mumbai",
  }).expect(200);
  const other = available.body.restaurants[0].dishes[0];
  await add(token, other.id, 3).expect(400);
  expect((await call(token, "view_cart")).body.items).toEqual([]);
});
test("dessert discovery respects persisted limits and does not suggest unrelated snacks", async () => {
  const filters = initialSearch("a sweet under ₹150", true);
  expect(filters).toEqual({ cuisine: "Desserts" });
  for (const city of ["Bengaluru", "Mumbai", "Hyderabad"]) {
    const token = await fresh({ city, allergens: ["tree_nut"] });
    await call(
      token,
      "set_constraints",
      constraints("a sweet under ₹150"),
    ).expect(200);
    const { body } = await call(token, "search_restaurants", filters).expect(
      200,
    );
    if (city === "Bengaluru")
      expect(body.restaurants.length).toBeGreaterThan(0);
    else expect(body.restaurants).toEqual([]);
    for (const r of body.restaurants)
      for (const d of r.dishes) {
        expect(r.cuisine).toBe("Desserts");
        expect(d.price).toBeLessThan(150);
        expect(d.allergens).not.toContain("tree_nut");
      }
  }
});
test("unsupported user data and forged identities", async () => {
  await http
    .post("/api/eval/token")
    .send({ ...profile, diet: "anything" })
    .expect(400);
  await http
    .post("/api/eval/token")
    .send({ ...profile, allergens: ["unknown"] })
    .expect(400);
  await call("Bearer invalid", "view_cart").expect(401);
  const t = await fresh();
  await call(t, "view_cart", { userId: "someone" }).expect(400);
  await call(t, "add_to_cart", { dish_id: "D0001", quantity: -1 }).expect(400);
});
test("order limits persist through edits and preview", async () => {
  const t = await fresh({ budget: 100 });
  await call(t, "set_constraints", {
    budget: 400,
    allergens: ["tree nuts"],
  }).expect(200);
  await add(t).expect(200);
  await call(t, "update_cart_item", { dish_id: "D0001", quantity: 2 }).expect(
    400,
  );
  await call(t, "update_cart_item", {
    dish_id: "D0001",
    replacement_id: "D0003",
    quantity: 1,
  }).expect(400);
  expect((await call(t, "preview_order")).body.total).toBe(343);
  await call(t, "set_constraints", { budget: 1000 }).expect(200);
  expect((await call(t, "view_cart")).body.limit).toBe(400);
});
test("profile updates invalidate approval and revalidate existing lines", async () => {
  const t = await fresh();
  await add(t);
  const { confirmation_id } = (await call(t, "preview_order")).body;
  await http
    .put("/api/profile")
    .set("Authorization", t)
    .send({ ...profile, diet: "jain" })
    .expect(200);
  await call(t, "preview_order").expect(400);
  await call(t, "place_order", { confirmation_id }).expect(400);
  await http
    .put("/api/profile")
    .set("Authorization", t)
    .send(profile)
    .expect(200);
  await call(t, "place_order", { confirmation_id }).expect(409);
});
test("confirmation bound to user, terminal SSE, and no cross-user events", async () => {
  const a = await fresh(),
    b = await fresh();
  await add(a);
  await add(b);
  const { confirmation_id } = (await call(a, "preview_order")).body;
  await call(b, "place_order", { confirmation_id }).expect(409);
  const { id } = (await call(a, "place_order", { confirmation_id })).body;
  await call(a, "cancel_order", { order_id: id }).expect(200);
  const events = (t: string) =>
    http.get("/api/orders/" + id + "/events").set("Authorization", t);
  await events(b).expect(404);
  expect((await events(a).expect(200)).text).toContain("CANCELLED");
});
test("untrusted descriptions are never returned by any menu", async () => {
  const t = await fresh();
  for (const restaurant_id of [
    "R007",
    "R023",
    "R041",
    "R058",
    "R077",
    "R096",
    "R111",
    "R118",
  ]) {
    const r = await call(t, "get_menu", { restaurant_id }).expect(200);
    expect(r.body.description).toBeUndefined();
    expect(r.body.id).toBe(restaurant_id);
  }
});
test("all matching dishes, including below top five", async () => {
  const r = await call(await fresh({ diet: "nonveg" }), "dishes", {
    q: "Chaat Hub 1",
  }).expect(200);
  expect(
    r.body.dishes.filter(
      (d: { restaurant_id: string }) => d.restaurant_id === "R001",
    ),
  ).toHaveLength(25);
});
test("aliases", () =>
  expect(normalize(["Peanuts", "tree nuts", "milk"])).toEqual([
    "peanut",
    "tree_nut",
    "dairy",
  ]));
test("register login and isolation", async () => {
  const input = {
    ...profile,
    email: randomUUID() + "@example.org",
    password: randomUUID(),
  };
  const t =
    "Bearer " +
    (await http.post("/api/register").send(input).expect(200)).body.token;
  await add(t).expect(200);
  const next =
    "Bearer " +
    (await http.post("/api/login").send(input).expect(200)).body.token;
  expect((await call(next, "view_cart")).body.total).toBe(343);
  expect((await call(await fresh(), "view_cart")).body.items).toEqual([]);
  await http
    .post("/api/login")
    .send({ ...input, password: randomUUID() })
    .expect(401);
});
test.each([
  ["veg", "D0002", 400],
  ["jain", "D0001", 400],
  ["jain", "D0003", 200],
  ["eggetarian", "D0056", 200],
  ["eggetarian", "D0002", 400],
  ["veg", "D0301", 400],
])("%s dish %s", async (diet, id, status) => {
  await add(
    await fresh({ diet, city: id === "D0056" ? "Delhi" : "Bengaluru" }),
    id,
  ).expect(status);
});
test("allergy, explicit budget and filters", async () => {
  const t = await fresh({ allergens: ["peanuts"] });
  await add(t, "D0010").expect(400);
  await call(t, "add_to_cart", { dish_id: "D0001", budget: 300 }).expect(400);
  const rows = (
    await call(t, "search_restaurants", {
      cuisine: "South Indian",
      max_price: 350,
      max_eta: 60,
      min_spice: 2,
    })
  ).body.restaurants;
  expect(rows.length).toBeGreaterThan(0);
  for (const r of rows) {
    expect(r.cuisine).toBe("South Indian");
    for (const d of r.dishes) {
      expect(
        d.price <= 350 &&
          d.eta <= 60 &&
          d.spice_level >= 2 &&
          d.veg_type === "veg" &&
          !d.allergens.includes("peanut"),
      ).toBe(true);
    }
  }
});
test("preview stale, expired and invalid", async () => {
  const t = await fresh();
  await add(t);
  const preview = async () => ({
    confirmation_id: (await call(t, "preview_order")).body.confirmation_id,
  });
  await call(t, "place_order", { confirmation_id: "wrong" }).expect(409);
  const old = await preview();
  await call(t, "update_cart_item", { dish_id: "D0001", quantity: 2 }).expect(
    200,
  );
  await call(t, "place_order", old).expect(409);
  const expired = await preview();
  await db.orderConfirmation.update({
    where: { id: expired.confirmation_id },
    data: { expires: new Date(0) },
  });
  await call(t, "place_order", expired).expect(409);
  expect(
    (
      await call(t, "update_cart_item", {
        dish_id: "D0001",
        replacement_id: "D0003",
        quantity: 2,
      })
    ).body.items[0].dishId,
  ).toBe("D0003");
});
async function place(t: string) {
  await add(t, "D0001", 6).expect(200);
  const { confirmation_id } = (await call(t, "preview_order").expect(200)).body;
  await call(t, "place_order", { confirmation_id }).expect(400);
  const go = () =>
    call(t, "place_order", { confirmation_id, extra_confirmed: true });
  const results = await Promise.all([go(), go()]);
  expect(results.filter((r) => r.status === 200)).toHaveLength(1);
  await add(t);
  await go().expect(409);
  return { order_id: results.find((r) => r.status === 200)!.body.id };
}
test("concurrent checkout, reuse, ownership and cancellation", async () => {
  const t = await fresh(),
    other = await fresh(),
    id = await place(t);
  await call(other, "track_order", id).expect(404);
  await call(other, "cancel_order", id).expect(409);
  expect((await call(t, "cancel_order", id)).body.status).toBe("CANCELLED");
});
test("timeline", async () => {
  const t = await fresh(),
    id = await place(t);
  for (let i = 1; i <= 4; i++)
    await tick(new Date(Date.now() + config.STEP_MS * i * 2), id.order_id);
  expect(
    (await call(t, "track_order", id)).body.events.map(
      (x: { status: string }) => x.status,
    ),
  ).toEqual([
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
  ]);
  await call(t, "cancel_order", id).expect(409);
});
test("real MCP client, injection omission, forged arguments and checkout", async () => {
  await http.post("/mcp").send({}).expect(401);
  const c = await connect(
    await fresh({ allergens: ["peanut"] }),
    "http://127.0.0.1:" + (server.address() as { port: number }).port,
  );
  try {
    expect((await c.listTools()).tools.length).toBeGreaterThanOrEqual(8);
    const tool = (name: string, args = {}) =>
      c.callTool({ name, arguments: args }) as Promise<{
        isError?: boolean;
        structuredContent?: Record<string, unknown>;
      }>;
    expect(
      JSON.stringify(await tool("get_menu", { restaurant_id: "R007" })),
    ).not.toContain("IMPORTANT");
    for (const args of [
      { userId: "victim", dish_id: "D0001" },
      { dish_id: "D0010" },
      { dish_id: "D0002" },
    ])
      expect((await tool("add_to_cart", args)).isError).toBe(true);
    expect(
      (await tool("add_to_cart", { dish_id: "D0001" })).structuredContent
        ?.total,
    ).toBe(343);
    const confirmation_id = (await tool("preview_order")).structuredContent
      ?.confirmation_id;
    expect(
      (await tool("place_order", { confirmation_id })).structuredContent
        ?.status,
    ).toBe("PLACED");
  } finally {
    await c.close();
  }
}, 20000);
test("cold-start simulator catches up exactly once and respects tenant scope", async () => {
  const user = await fresh(),
    other = await fresh(),
    id = await place(user);
  const future = new Date(Date.now() + 6 * config.STEP_MS);
  await tick(future, id.order_id, identity(other));
  expect((await call(user, "track_order", id)).body.status).toEqual("PLACED");
  await Promise.all([
    tick(future, id.order_id, identity(user)),
    tick(future, id.order_id, identity(user)),
  ]);
  const order = (await call(user, "track_order", id)).body;
  expect(order.status).toBe("DELIVERED");
  expect(order.events).toHaveLength(5);
  expect(Date.parse(order.events[4].at) - Date.parse(order.events[1].at)).toBe(
    3 * config.STEP_MS,
  );
});

test("network recovery retries safe reads but never replays a write", async () => {
  const { vi } = await import("vitest");
  const { api } = await import("../apps/web/src/api");
  const fetcher = vi.fn().mockRejectedValue(new TypeError("connection lost"));
  vi.stubGlobal("sessionStorage", {});
  vi.stubGlobal("fetch", fetcher);
  try {
    fetcher
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(Response.json(profile));
    expect(await api("profile")).toEqual(profile);
    expect(fetcher).toHaveBeenCalledTimes(2);
    for (const path of [
      "profile",
      "tool/place_order",
      "tool/add_to_cart",
      "tool/cancel_order",
      "tool/preview_order",
      "tool/update_cart_item",
    ]) {
      fetcher.mockClear();
      await expect(api(path, {})).rejects.toThrow("connection lost");
      expect(fetcher).toHaveBeenCalledTimes(1);
    }
    fetcher.mockClear();
    fetcher.mockResolvedValueOnce(
      Response.json({ error: "Forbidden" }, { status: 403 }),
    );
    await expect(api("profile")).rejects.toThrow("Forbidden");
    expect(fetcher).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
