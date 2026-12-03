/** Consent Mode v2 helpers for the browser — same key and payload as components/CookieConsent.tsx and lib/gtag.ts. */
export const COOKIE_CONSENT_KEY = "cookie_consent";

type ConsentValue = "granted" | "denied";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function updateConsent(state: ConsentValue): void {
  // Other consent-aware loaders (Cloudflare Web Analytics, #153) listen for the choice.
  window.dispatchEvent(new CustomEvent("sinceai:consent", { detail: state }));
  if (typeof window.gtag !== "function") return;
  window.gtag("consent", "update", {
    ad_storage: state,
    ad_user_data: state,
    ad_personalization: state,
    analytics_storage: state,
  });
}

/** "Manage cookie preferences": forget the choice and show the banner again. */
export function resetConsent(): void {
  try {
    localStorage.removeItem(COOKIE_CONSENT_KEY);
  } catch {
    /* nothing stored */
  }
  window.location.reload();
}
