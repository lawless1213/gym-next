import { devices, expect, test, type Browser } from "@playwright/test";
import { E2E_ADMIN, E2E_FREE_USER, E2E_USER } from "./fixtures";
import { idTokenOf, login } from "./auth";
import { seedEmulators } from "./seed";

// Roadmap 5.7: the admin panel opens only for the `admin` claim, admin server actions refuse everyone else on the
// server (the /admin gate is only UX), and a Premium granted in the panel reaches the user.

test.beforeEach(async ({ context, baseURL }) => {
  await seedEmulators();
  await context.addCookies([{ name: "locale", value: "en", url: baseURL! }]);
});

/** A separate browser (another person's device): same phone as the project, English UI, empty storage. */
async function newDevice(browser: Browser, baseURL: string) {
  const context = await browser.newContext({ ...devices["Pixel 7"] });
  await context.addCookies([{ name: "locale", value: "en", url: baseURL }]);
  return context;
}

test("admin: an account without the admin claim doesn't get the panel", async ({ page }) => {
  await login(page, E2E_USER);
  await page.goto("/admin");
  await expect(page.getByText("This account doesn't have access to the admin panel.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Overview" })).toHaveCount(0);
});

test("admin: the overview opens for an admin and lists the newest users", async ({ page }) => {
  await login(page, E2E_ADMIN);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(page.getByRole("link", { name: E2E_FREE_USER.email })).toBeVisible();
});

test("admin: server actions refuse non-admin tokens", async ({ page, request, baseURL }) => {
  await login(page, E2E_ADMIN);

  // Capture the users-list server action the page calls, then replay it with other tokens. Only the server check
  // (requireAdmin) stands between a signed-in user and this data, so it is tested directly, not through the UI.
  const listCall = page.waitForRequest((req) => {
    if (req.method() !== "POST" || !req.headers()["next-action"]) return false;
    try {
      const args = JSON.parse(req.postData() ?? "") as unknown;
      return (
        Array.isArray(args) &&
        args.length === 2 &&
        typeof args[1] === "object" &&
        args[1] !== null &&
        "filter" in args[1]
      );
    } catch {
      return false;
    }
  });
  await page.goto("/admin/users");
  const captured = await listCall;
  const [, input] = JSON.parse(captured.postData()!) as [string, unknown];

  const callWith = async (idToken: string) => {
    const res = await request.post(captured.url(), {
      headers: {
        "next-action": captured.headers()["next-action"],
        "content-type": "text/plain;charset=UTF-8",
        accept: "text/x-component",
        origin: baseURL!,
      },
      data: JSON.stringify([idToken, input]),
    });
    expect(res.ok()).toBe(true);
    return res.text();
  };

  // Control: the replayed call returns users for an admin, so the refusals below aren't just a broken request.
  expect(await callWith(await idTokenOf(request, E2E_ADMIN))).toContain(E2E_FREE_USER.email);

  const asUser = await callWith(await idTokenOf(request, E2E_USER));
  expect(asUser).toContain("FORBIDDEN");
  expect(asUser).not.toContain(E2E_FREE_USER.email);

  const asNobody = await callWith("not-a-token");
  expect(asNobody).toContain("INVALID_SESSION");
  expect(asNobody).not.toContain(E2E_FREE_USER.email);
});

test("admin: Premium granted in the panel reaches the user", async ({ page, browser, baseURL }) => {
  const banner = (p: typeof page) => p.getByText("Unlock Premium.");

  // Before: the free account sees the Premium banner (also proves the selector below matches it).
  const before = await newDevice(browser, baseURL!);
  const userBefore = await before.newPage();
  await login(userBefore, E2E_FREE_USER);
  await expect(banner(userBefore)).toBeVisible();
  await before.close();

  await login(page, E2E_ADMIN);
  await page.goto("/admin/subscriptions");
  await page.getByLabel("User's email").fill(E2E_FREE_USER.email);
  await page.getByRole("button", { name: "Grant Premium" }).click();
  await expect(page.getByText("Premium granted")).toBeVisible();

  // After, on a fresh device (no cached profile). While the profile loads the app assumes no plan and shows the
  // banner, so "hidden" passes only once the granted subscription has loaded.
  const after = await newDevice(browser, baseURL!);
  const userAfter = await after.newPage();
  await login(userAfter, E2E_FREE_USER);
  await expect(banner(userAfter)).toBeHidden();
  await after.close();
});
