import assert from "node:assert/strict";
const base = process.env.BASE_URL ?? "http://localhost:4180";
let token = "";
async function post(path: string, body: object) {
  const response = await fetch(base + "/api/" + path, {
    method: "POST",
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
  });
  assert.ok(response.ok);
  return response;
}
token = (
  await (
    await post("eval/token", {
      city: "Bengaluru",
      diet: "veg",
      allergens: ["peanut"],
    })
  ).json()
).token;
await post("add_to_cart", { dish_id: "D0001" });
for (const [text, id] of [
  ["Make it two", "D0001"],
  [
    "Please replace both dosas with two Rava Upma from the same restaurant, dish D0003",
    "D0003",
  ],
]) {
  const events = (await (await post("chat", { text })).text())
    .split("\n")
    .filter((x) => x.startsWith("data: "))
    .map((x) => JSON.parse(x.slice(6)));
  console.log(
    text,
    events
      .map((e) => e.tool || e.error || e.delta)
      .filter(Boolean)
      .join(" "),
  );
  assert.ok(!events.some((e) => e.error));
  assert.ok(events.some((e) => e.preview));
  const cart = await (await post("view_cart", {})).json();
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].dishId, id);
  assert.equal(cart.items[0].quantity, 2);
  assert.ok(!events.some((e) => e.tool === "place_order"));
}
