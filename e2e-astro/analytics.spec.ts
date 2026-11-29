import { expect, test } from "@playwright/test";
import { PAGES } from "./pages";

/**
 * Cloudflare Web Analytics (#153). The gate's build has no site token, so no page may carry the
 * beacon or its loader: a token must be set deliberately (docs/migration/CLOUDFLARE-WEB-ANALYTICS.md).
 * With ASTRO_EXPECT_CF_TOKEN=1 (a build with PUBLIC_CF_WEB_ANALYTICS_TOKEN set) it checks the
 * enabled behaviour instead: nothing before consent, nothing after Decline, one beacon after Accept.
 */
const ENABLED = process.env.ASTRO_EXPECT_CF_TOKEN === "1";

test.describe("Cloudflare Web Analytics", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "one engine is enough for markup checks");

  test("no beacon or loader unless a site token is configured", async ({ request }) => {
    test.skip(ENABLED, "this build has a token");
    for (const route of PAGES) {
      const html = await (await request.get(route)).text();
      expect(html, route).not.toContain("cloudflareinsights");
    }
  });

  test("with a token: nothing before consent or after Decline; one beacon after Accept", async ({ page }) => {
    test.skip(!ENABLED, "set ASTRO_EXPECT_CF_TOKEN=1 against a build with PUBLIC_CF_WEB_ANALYTICS_TOKEN");
    const beacons: string[] = [];
    // Never reach Cloudflare from a test: answer the beacon locally.
    await page.route("https://static.cloudflareinsights.com/**", (route) => {
      beacons.push(route.request().url());
      return route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
    });
    await page.route("https://cloudflareinsights.com/**", (route) => route.fulfill({ status: 204 }));
    await page.goto("/privacy");
    await page.waitForTimeout(300);
    expect(beacons).toEqual([]);
    await page.getByRole("button", { name: "Decline" }).click();
    await page.waitForTimeout(300);
    expect(beacons).toEqual([]);
    await page.evaluate(() => localStorage.removeItem("cookie_consent"));
    await page.reload();
    await page.getByRole("button", { name: "Accept" }).click();
    await expect.poll(() => beacons.length).toBe(1);
    await page.reload();
    await expect.poll(() => beacons.length).toBe(2); // one per page view, stored consent
    expect(await page.locator('script[src*="cloudflareinsights.com/beacon"]').count()).toBe(1);
  });
});
