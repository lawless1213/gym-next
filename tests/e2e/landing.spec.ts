import { expect, test } from "@playwright/test";

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "locale", value: "en", url: baseURL! }]);
});

test("landing: header login opens the login modal in the app", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("dialog", { name: "Login" })).toBeVisible();
});

test("landing: hero sign-up opens the sign-up modal in the app", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Create a free account" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("dialog", { name: "Sign Up" })).toBeVisible();
});

test("landing: signed-in hint skips the landing", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "nf_session", value: "1", url: baseURL! }]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/home$/);
});

test("admin: signed-out visitors are asked to sign in", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByText("Sign in with an admin account to continue.")).toBeVisible();
});
