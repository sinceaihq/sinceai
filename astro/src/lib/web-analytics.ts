/**
 * Cloudflare Web Analytics for sinceai.ai (#153) — off unless configured, and by default only after the
 * visitor accepts analytics. Free, cookieless and without cross-site identifiers, but still a request
 * to Cloudflare with the page path and referrer, so the privacy policy decides whether it needs
 * consent (docs/migration/CLOUDFLARE-WEB-ANALYTICS.md). It never reads query strings
 * (https://developers.cloudflare.com/web-analytics/faq/).
 *
 * The site token is public by design (it is in every page that uses the beacon); it is not an API
 * token, and no API token belongs in this repository.
 */
export const BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js";

/** A Web Analytics site token: 32 hex characters. Anything else disables the beacon. */
export function siteToken(value: string | undefined | null): string | null {
  const v = value?.trim().toLowerCase();
  return v && /^[0-9a-f]{32}$/.test(v) ? v : null;
}

/**
 * The inline loader. It adds the beacon once, when allowed:
 * - requireConsent: only once `cookie_consent` is "granted" (stored, or chosen on this page — the
 *   banner dispatches `sinceai:consent`); a "denied" or missing choice loads nothing.
 * - otherwise: on load.
 * A beacon already on the page (for example one injected by Cloudflare's automatic setup) is never
 * duplicated.
 */
export function beaconLoader(token: string, requireConsent: boolean): string {
  const config = JSON.stringify({ token, spa: false });
  return `(function () {
  var done = false;
  function load() {
    if (done || document.querySelector('script[src*="cloudflareinsights.com/beacon"]')) { done = true; return; }
    done = true;
    var s = document.createElement("script");
    s.defer = true;
    s.src = ${JSON.stringify(BEACON_SRC)};
    s.setAttribute("data-cf-beacon", ${JSON.stringify(config)});
    document.head.appendChild(s);
  }
  if (!${requireConsent ? "true" : "false"}) { load(); return; }
  var stored = null;
  try { stored = localStorage.getItem("cookie_consent"); } catch (e) { /* storage blocked: wait for a choice */ }
  if (stored === "granted") { load(); return; }
  window.addEventListener("sinceai:consent", function (e) { if (e && e.detail === "granted") load(); });
})();`;
}
