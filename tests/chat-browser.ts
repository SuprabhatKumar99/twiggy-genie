import { chromium, expect } from "@playwright/test";
const baseURL = process.env.BASE_URL ?? "http://localhost:4180";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1280, height: 850 },
  });
  const { token } = await (
    await page.request.post("/api/eval/token", {
      data: {
        diet: "veg",
        city: "Bengaluru",
        allergens: ["peanut"],
        budget: 500,
      },
    })
  ).json();
  await page.addInitScript((t) => sessionStorage.setItem("token", t), token);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Profile" })).toBeVisible();
  const ask = page.getByRole("textbox", { name: "Ask Genie" });
  await ask.fill(
    "Add one Mysore Masala Dosa D0001 from Chaat Hub 1 R001 to my cart and show me the order preview.",
  );
  await ask.press("Enter");
  const approve = page.getByRole("button", { name: "Yes, place order" });
  await expect(approve).toBeEnabled({ timeout: 70000 });
  await expect(
    page.locator("summary").filter({ hasText: "preview order" }).first(),
  ).toBeVisible();
  const orders = async () =>
    (
      await page.request.get("/api/orders", {
        headers: { Authorization: "Bearer " + token },
      })
    ).json();
  expect(await orders()).toHaveLength(0);
  await approve.click();
  await expect(page.getByRole("heading", { name: "PLACED" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "ACCEPTED" })).toBeVisible({
    timeout: 40000,
  });
  expect(await orders()).toHaveLength(1);
  console.log(
    "Gemini, tool traces, approval gate, placement and live event passed",
  );
} finally {
  await browser.close();
}
