import { test, expect } from "@playwright/test";

// #134: the confirmed 2027 facts are visible where a visitor looks for the next event.
for (const path of ["/", "/events"]) {
  test(`${path} shows Since AI Hackathon 2027 on 15–17 October 2027 and links to pre-registration`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText("15–17 October 2027").first()).toBeVisible();
    const cta = page.locator('a[href="https://sinceai.app/events/since-ai-2027"]:visible').first();
    await expect(cta).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/6–8 November 2027|November 2027/);
  });
}

test("the homepage states Turku and the €50,000 cash prizes for 2027", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-next-event]").first()).toContainText("Turku, Finland");
  await expect(page.locator("[data-next-event]").first()).toContainText("€50,000 in cash prizes");
});
