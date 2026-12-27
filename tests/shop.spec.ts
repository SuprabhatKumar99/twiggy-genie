import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("browse, register, edit, approve, track, cancel and login", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await expect(page.locator(".card").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
  await button("Sign up").click();
  const email = randomUUID() + "@example.org",
    password = randomUUID();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(email);
  await dialog.getByLabel("Password").fill(password);
  await dialog.getByRole("button", { name: "Sign up" }).click();
  await expect(button("Profile")).toBeVisible();
  await button("Discover").click();
  await page.getByLabel("Search dishes or restaurants").fill("Chaat Hub 1");
  await page
    .locator(".card")
    .filter({ hasText: "Chaat Hub 1" })
    .first()
    .click();
  await page
    .locator(".dish")
    .filter({ hasText: "Mysore Masala Dosa" })
    .first()
    .getByText("Add to cart")
    .click();
  await button("Add one").click();
  await expect(dialog.getByText("Total · ₹686")).toBeVisible();
  await button("Review order").click();
  await button("Yes, place order").click();
  await expect(page.getByRole("heading", { name: "PLACED" })).toBeVisible();
  await button("Cancel order").click();
  await expect(page.getByRole("heading", { name: "CANCELLED" })).toBeVisible();
  await button("Profile").click();
  await button("Sign out").click();
  await button("Login").click();
  await dialog.getByLabel("Email").fill(email);
  await dialog.getByLabel("Password").fill(password);
  await dialog.getByRole("button", { name: "Login", exact: true }).click();
  await button("Genie").click();
  await expect(page.getByLabel("Ask Genie").first()).toBeVisible();
  expect(errors).toEqual([]);
});
