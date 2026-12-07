import { test, expect } from "@playwright/test";

// Shop -> add to cart -> log in -> checkout -> demo payment -> order confirmed.
test("a shopper can buy a plant with the demo payment", async ({ page }) => {
  await page.goto("/shop");
  await page.getByRole("button", { name: "Add Snake Plant to cart" }).click();
  await page.getByRole("button", { name: "Add Desert Rose to cart" }).click();

  await page.goto("/cart");
  await expect(page.getByText("Snake Plant").first()).toBeVisible();
  await page.getByRole("link", { name: "Proceed to checkout" }).first().click();

  await expect(page.getByRole("heading", { name: "Please log in to check out" })).toBeVisible();
  await page.getByRole("link", { name: "Log in to continue" }).click();

  await page.getByLabel("Email address").fill("shopper@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password-123");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page).toHaveURL(/\/checkout$/);
  await page.getByLabel("Full name").fill("Test Shopper");
  await page.getByLabel("Email address").fill("shopper@example.com");
  await page.getByLabel("Phone").fill("+1 555 010 0100");
  await page.getByLabel("Shipping address").fill("12 Greenhouse Lane, Springfield");
  await page.getByRole("button", { name: "Place Order" }).click();

  await expect(page).toHaveURL(/\/checkout\/pay\//);
  await page.getByRole("button", { name: /Pay \$65\.00 \(demo\)/ }).click();

  await expect(page).toHaveURL(/\/order\/success\//);
  await expect(page.getByRole("heading", { name: "Thank you, Test!" })).toBeVisible();

  await page.goto("/orders");
  await expect(page.getByText(/\$65\.00/).first()).toBeVisible();
});
