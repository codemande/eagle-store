import { test, expect } from "@playwright/test";

// Floating support chat: visitors are asked to log in; shoppers can chat.
test("the support chat asks visitors to log in, then lets a shopper send a message", async ({ page }) => {
  await page.goto("/about");
  const launcher = page.getByRole("button", { name: /chat with support/i });
  await launcher.click();

  const chat = page.getByRole("dialog", { name: "Eagle Store Support" });
  await expect(chat.getByRole("heading", { name: "Log in to chat with our support team" })).toBeVisible();
  await chat.getByRole("button", { name: "Log in" }).click();

  await page.getByLabel("Email address").fill("shopper@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password-123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/about$/);

  await page.getByRole("button", { name: /chat with support/i }).click();
  const box = chat.getByRole("textbox", { name: "Message" });
  await box.fill("Hi! Do you ship plants in winter?");
  await box.press("Enter");
  await expect(chat.getByRole("log").getByText("Hi! Do you ship plants in winter?")).toBeVisible();
  await expect(box).toHaveValue("");

  await page.keyboard.press("Escape");
  await expect(chat).toBeHidden();

  // The same conversation is in the full inbox.
  await page.goto("/messages");
  await expect(page.getByText("Hi! Do you ship plants in winter?").first()).toBeVisible();
});
