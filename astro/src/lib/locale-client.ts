/**
 * Browser side of the language choice (#149). The `sinceai_locale` cookie is a functional preference:
 * written only when the visitor picks a language (the selector or the offer's link), never for an
 * automatic choice, so it needs no consent. Nothing here ever moves the visitor by itself.
 */
import { LOCALE_COOKIE, PREFERENCE_MAX_AGE_SECONDS, isLocale, type Locale } from "../../../locale/negotiate";

export function savedLocale(): Locale | null {
  const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]*)`));
  const value = m ? decodeURIComponent(m[1]) : null;
  return isLocale(value) ? value : null;
}

export function saveLocale(locale: string): void {
  if (!isLocale(locale)) return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${PREFERENCE_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
}

/** Any link marked data-locale-choice is an explicit choice: remember it. */
export function rememberChoices(onSamePage?: (link: HTMLAnchorElement) => void): void {
  document.addEventListener("click", (e) => {
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[data-locale-choice]") : null;
    if (!link) return;
    saveLocale(link.dataset.localeChoice ?? "");
    // A link to the page already open (this language, or a language this page has no version in yet):
    // the choice is saved, nothing to load.
    if (link.pathname === location.pathname.replace(/\.html$/, "") && onSamePage) {
      e.preventDefault();
      onSamePage(link);
    }
  });
}
