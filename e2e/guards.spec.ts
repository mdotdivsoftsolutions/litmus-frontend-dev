import { test, expect } from "@playwright/test";

const PROTECTED = ["/admin/dashboard", "/admin/bookings", "/admin/users", "/admin/tests", "/admin/settings"];

for (const route of PROTECTED) {
  test(`logged-out visit to ${route} redirects to login`, async ({ page }) => {
    await page.goto(route);
    await expect(page).toHaveURL(/\/admin\/login/, { timeout: 15_000 });
  });
}

test("wrong credentials show an error and stay on login", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByPlaceholder("Email address").fill("nobody@example.com");
  await page.getByPlaceholder("Password").fill("wrong-password-123");
  await page.getByRole("button", { name: /Sign in/i }).click();
  await expect(page.getByText(/invalid|incorrect|not found|failed|wrong/i).first()).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("admin login works with real credentials (set E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD)", async ({ page }) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;
  test.skip(!email || !password, "admin credentials not provided");
  await page.goto("/admin/login");
  await page.getByPlaceholder("Email address").fill(email!);
  await page.getByPlaceholder("Password").fill(password!);
  await page.getByRole("button", { name: /Sign in/i }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/, { timeout: 20_000 });
  for (const p of ["bookings", "users", "laboratories", "tests", "packages", "payments", "reviews", "analytics", "settings"]) {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`/admin/${p}`);
    await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
    await expect(page).toHaveURL(new RegExp(`/admin/${p}`));
    expect(errors, `JS errors on /admin/${p}`).toEqual([]);
  }
});
