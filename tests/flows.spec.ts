import { test, expect, type Page } from "@playwright/test";
import { groups, pathFor, homes, roles } from "../src/catalog";
const url = process.env.PREVIEW_URL || "http://127.0.0.1:3000";
test.use({
  channel: "chrome",
  viewport: { width: 390, height: 844 },
  serviceWorkers: "block",
});
async function switchRole(page: Page, role: string) {
  await page.getByRole("button", { name: "Profile and switch role" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: role, exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
test("walk-in, service, checkout, refund and guest booking", async ({
  page,
}) => {
  const visit = async (path: string) => {
    await page.goto(url + path);
    await page.locator("main h1,main h2").first().waitFor();
  };
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const fill = (key: string, value: string) =>
    page.getByLabel(key, { exact: true }).first().fill(value);

  await visit("/");

  await page.setViewportSize({ width: 390, height: 844 });

  await click("Walk-in");
  await fill("Name", "Demo Client");
  await click("Get token");
  await click("Call client");

  await visit("/12-appointment-management/create-appointment");
  await fill("Name", "Alice");
  await page.getByRole("checkbox").check();
  await click("Confirm appointment");
  await click("Start service");
  await click("Complete service");
  await click("Create bill");
  await click("Continue to checkout");
  await click("Record demo payment");
  await click("Refund");
  await fill("Amount", "50");
  await fill("Reason", "Adjustment");
  await click("Record demo refund");
  await expect(page.getByText(/Refunded ₹50/)).toBeVisible();

  await click("Profile and switch role");
  await click("Customer");
  await click("Book a visit");
  for (let i = 0; i < 3; i++) await click("Continue");
  await fill("Name", "Diya");
  await fill("Phone", "9000000000");
  await page.getByRole("checkbox").check();
  await click("Confirm appointment");
  await click("Manage appointments");
  await expect(page.getByText(/Diya ·/)).toBeVisible();
});
test("staff cannot view owner records and can request leave", async ({
  page,
}) => {
  await page.goto(url);
  await switchRole(page, "Staff");
  await page.goto(url + pathFor(14));
  await expect(page.getByText("Access denied")).toBeVisible();
  await page.goto(url + pathFor(46, 3));
  await page.getByLabel("Date", { exact: true }).fill("2032-05-04");
  await page.getByLabel("Reason").fill("Family event");
  await page.getByRole("button", { name: "Request leave" }).click();
  await expect(page.getByText("Pending")).toBeVisible();
  await switchRole(page, "Owner");
  await page.goto(url + pathFor(11, 6));
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Approved")).toBeVisible();
});
test("conflicting reservation is rejected", async ({ page }) => {
  await page.goto(url + pathFor(12, 3));
  const choose = async () =>
    page
      .getByRole("combobox", { name: "Stylist" })
      .selectOption({ label: "Ananya Roy" });
  await choose();
  await page.getByLabel("Name", { exact: true }).fill("First booking");
  await page.getByLabel("Start time").fill("13:00");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Confirm appointment" }).click();
  await expect(page.getByText("First booking")).toBeVisible();
  await page.goto(url + pathFor(12, 3));
  await choose();
  await page.getByLabel("Name", { exact: true }).fill("Test");
  await page.getByLabel("Start time").fill("13:00");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Confirm appointment" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("No availability");
});
for (const [role, home] of homes.entries()) {
  test(roles[role] + " route sweep", async ({ page }) => {
    test.setTimeout(180000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url);
    await switchRole(page, roles[role]);
    await expect(page).toHaveURL(url + pathFor(home));
    for (let group = 0; group < groups.length; group++) {
      const owner =
        group === 0
          ? 3
          : group <= 26 || group >= 57
            ? 0
            : group <= 41
              ? 2
              : group <= 47
                ? 1
                : group === 54
                  ? 5
                  : 4;
      if (owner !== role) continue;
      for (let view = 1; view < groups[group].length; view++) {
        const path = pathFor(group, view);
        await page.goto(url + path, { waitUntil: "domcontentloaded" });
        await expect(page.locator("main h1"), path).toBeVisible();
        await expect(
          page.locator("main h2").filter({ hasText: /^Access denied$/ }),
          path,
        ).toHaveCount(0);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          path,
        ).toBeTruthy();
        expect(errors, path).toEqual([]);
      }
    }
  });
}
