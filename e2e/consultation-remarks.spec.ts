import { test, expect, type Page } from "@playwright/test";

/**
 * UI flow for consultation Remarks with the API mocked (no real login or DB writes).
 * Covers: Actions menu → Remarks → save → shown in the details panel with who/when → edit.
 */
const LEAD = {
  _id: "64b7f0c2a1b2c3d4e5f60718",
  name: "Ravi Kumar",
  business: "Ravi Foods",
  email: "ravi@example.com",
  phone: "+91 90000 00000",
  date: "2026-12-10",
  time: "11:00",
  serviceName: "Shelf Life Study",
  source: "General",
  status: "Pending",
  createdAt: "2026-12-07T05:00:00.000Z",
};

async function mockApi(page: Page, permissions: string[] | "ADMIN") {
  let lead: Record<string, unknown> = { ...LEAD };
  const patches: unknown[] = [];
  const me =
    permissions === "ADMIN"
      ? { _id: "u1", role: "ADMIN", firstName: "Super", lastName: "Admin", email: "admin@litmus.test" }
      : { _id: "u2", role: "EMPLOYEE", firstName: "Asha", lastName: "Staff", email: "asha@litmus.test", permissions };

  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const json = (body: unknown) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

    if (url.pathname.endsWith("/auth/me")) return json({ success: true, data: me });
    if (url.pathname.endsWith(`/consultations/${LEAD._id}/remarks`) && req.method() === "PATCH") {
      const { remarks } = req.postDataJSON();
      patches.push(remarks);
      lead = {
        ...lead,
        remarks: remarks || undefined,
        remarksUpdatedAt: "2026-12-07T06:30:00.000Z",
        remarksUpdatedBy: { firstName: me.firstName, lastName: me.lastName, email: me.email },
      };
      return json({ success: true, data: lead, message: "Remarks saved" });
    }
    if (url.pathname.endsWith("/consultations") && req.method() === "GET") {
      return json({ success: true, data: [lead], total: 1, page: 1, limit: 10, totalPages: 1, sources: ["General"] });
    }
    return json({ success: true, data: [], total: 0 });
  });
  return patches;
}

async function openActions(page: Page) {
  await page.goto("/admin/consultations");
  await expect(page.getByText(LEAD.name).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Open menu" }).first().click();
}

test("staff can add and edit a remark from the Actions menu", async ({ page }) => {
  const patches = await mockApi(page, "ADMIN");
  await openActions(page);
  await page.getByRole("menuitem", { name: "Remarks" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Add Remarks" })).toBeVisible();
  await expect(dialog.getByText(`Internal note for ${LEAD.name}`)).toBeVisible();
  const save = dialog.getByRole("button", { name: "Save Remarks" });
  await expect(save).toBeDisabled();
  await dialog.getByLabel("Remarks").fill("  Called on Monday, wants a quote for 3 samples  ");
  await save.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(patches).toEqual(["Called on Monday, wants a quote for 3 samples"]);

  // Details panel shows the remark with who/when, and allows editing it.
  await page.getByText(LEAD.name).first().click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("Staff Remarks")).toBeVisible();
  await expect(sheet.getByText("Called on Monday, wants a quote for 3 samples")).toBeVisible();
  await expect(sheet.getByText(/Updated .* by Super Admin/)).toBeVisible();
  await sheet.getByRole("button", { name: "Edit remarks" }).click();

  const edit = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Edit Remarks" }) });
  await expect(edit.getByLabel("Remarks")).toHaveValue("Called on Monday, wants a quote for 3 samples");
  await edit.getByLabel("Remarks").fill("Quote sent on 7 Dec");
  await edit.getByRole("button", { name: "Save Remarks" }).click();
  await expect(edit).toBeHidden();
  expect(patches).toEqual(["Called on Monday, wants a quote for 3 samples", "Quote sent on 7 Dec"]);
  await expect(page.getByRole("dialog")).toHaveCount(1); // only the details panel is left
  await expect(page.locator("p", { hasText: "Quote sent on 7 Dec" })).toBeVisible();
});

test("employees without Manage Consultation cannot see the Remarks option", async ({ page }) => {
  await mockApi(page, []);
  await openActions(page);
  await expect(page.getByRole("menuitem", { name: "View Details" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Remarks" })).toHaveCount(0);
});
