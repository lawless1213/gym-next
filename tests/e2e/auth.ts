import { expect, type APIRequestContext, type Page } from "@playwright/test";

type Credentials = { email: string; password: string };

/** Signs in through the app's login modal and waits until the app shows the signed-in state. */
export async function login(page: Page, user: Credentials) {
  await page.goto("/home");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.getByPlaceholder("Email").fill(user.email);
  await page.getByPlaceholder("Password").fill(user.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Logout" })).toBeVisible();
}

/** An ID token straight from the Auth emulator (custom claims included), for calling server actions directly. */
export async function idTokenOf(request: APIRequestContext, user: Credentials): Promise<string> {
  const res = await request.post(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key`,
    { data: { email: user.email, password: user.password, returnSecureToken: true } },
  );
  expect(res.ok()).toBe(true);
  return ((await res.json()) as { idToken: string }).idToken;
}
