import { test, expect } from "@playwright/test";
test("extra approval, profile editing and dietary protection", async ({
  page,
  request,
}) => {
  const p = {
    city: "Bengaluru",
    diet: "veg",
    budget: 400,
    allergens: ["peanut"],
  };
  const { token } = await (
    await request.post("/api/eval/token", { data: p })
  ).json();
  const headers = { Authorization: "Bearer " + token };
  await page.addInitScript((t) => sessionStorage.setItem("token", t), token);
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Profile").click();
  await page.getByLabel("Address", { exact: true }).fill("Market Road");
  await button("Save profile").click();
  await expect(page.locator("h1")).toBeVisible();
  const saved = await (await request.get("/api/profile", { headers })).json();
  expect(saved.line).toBe("Market Road");
  expect(saved).toMatchObject(p);
  const denied = await request.post("/api/tool/add_to_cart", {
    headers,
    data: { dish_id: "D0010" },
  });
  expect(denied.status()).toBe(400);
  expect((await denied.json()).error).toMatch(/allergen/i);
  expect(
    (
      await request.post("/api/tool/add_to_cart", {
        headers,
        data: { dish_id: "D0001", quantity: 6 },
      })
    ).ok(),
  ).toBeTruthy();
  await page.reload();
  await button("Genie").click();
  await button("Review order").click();
  await expect(
    page.getByText("Above ₹2,000. Two approvals required."),
  ).toBeVisible();
  await button("Yes, place order").click();
  expect(
    await (await request.get("/api/orders", { headers })).json(),
  ).toHaveLength(0);
  await page.getByRole("button", { name: /Confirm again/ }).click();
  await expect(page.getByRole("heading", { name: "PLACED" })).toBeVisible();
  expect(
    await (await request.get("/api/orders", { headers })).json(),
  ).toHaveLength(1);
});
