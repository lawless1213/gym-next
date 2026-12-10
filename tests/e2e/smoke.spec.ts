import { expect, test } from "@playwright/test";
import { E2E_EXERCISE_NAME, E2E_ROUTINE_NAME, E2E_USER } from "./fixtures";
import { seedEmulators } from "./seed";

test.beforeEach(async ({ context, baseURL }) => {
  await seedEmulators();
  // English UI for stable selectors.
  await context.addCookies([{ name: "locale", value: "en", url: baseURL! }]);
});

test("login → workout → history → stats", async ({ page }) => {
  await page.goto("/home");

  // Login
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.getByPlaceholder("Email").fill(E2E_USER.email);
  await page.getByPlaceholder("Password").fill(E2E_USER.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Logout" })).toBeVisible();

  // Today's routine is scheduled for every day of the week by the seed.
  await expect(page.getByText(E2E_ROUTINE_NAME).first()).toBeVisible();
  await page.getByRole("button", { name: "Start workout" }).click();

  // Workout: complete one set and finish.
  await expect(page.getByText(E2E_EXERCISE_NAME).first()).toBeVisible();
  // "Complete set" needs reps > 0; weight may be 0 (bodyweight). A comma decimal must survive typing.
  const firstSet = page.getByRole("group", { name: "Set 1" }).first();
  // Role, not getByLabel: label matching is by substring and would also hit "Increase weight"/"Decrease weight".
  const weight = firstSet.getByRole("textbox", { name: "Weight" });
  await expect(firstSet.getByRole("button", { name: "Complete set" })).toBeDisabled();
  await weight.fill("62,5");
  await firstSet.getByRole("button", { name: "Increase reps" }).click();
  await weight.blur();
  await expect(weight).toHaveValue("62.5");
  await firstSet.getByRole("button", { name: "Complete set" }).click();
  await page.getByRole("button", { name: /Finish Workout/ }).click();
  await page.getByRole("button", { name: "Yes" }).click();

  // History shows the finished session (client-side navigation keeps the pending write alive).
  await page.getByRole("link", { name: /history/i }).click();
  await expect(page).toHaveURL(/\/history/);
  await expect(page.getByText(E2E_ROUTINE_NAME).first()).toBeVisible();

  // Stats page renders for a premium user.
  await page.getByRole("link", { name: /stat/i }).click();
  await expect(page).toHaveURL(/\/stats/);
  await expect(page.getByRole("heading", { name: "Stats" })).toBeVisible();
});
