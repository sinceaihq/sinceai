/**
 * Languages on sinceai.ai (#149), bound to the shared locale contract (locale/contract.json — the nine
 * languages are read from there, never listed twice) and the translation registry
 * (src/i18n/registry.json). The rules live in src/lib/i18n-core.ts and docs/migration/I18N-ROUTING.md.
 */
import { DEFAULT_LOCALE, LOCALES, LOCALE_INFO, localeInfo, isLocale, type Locale, type LocaleInfo } from "../../../locale/negotiate";
import registry from "../i18n/registry.json";
import ui from "../i18n/ui.json";
import { createI18n, type TranslationRegistry } from "./i18n-core";

export { DEFAULT_LOCALE, LOCALES, LOCALE_INFO, localeInfo, isLocale, type Locale, type LocaleInfo };

export const SITE = "https://sinceai.ai";

export const i18n = createI18n({ site: SITE, defaultLocale: DEFAULT_LOCALE, locales: LOCALES, registry: registry as unknown as TranslationRegistry });

export type UiStrings = (typeof ui)["en"];

/** The selector's, offer's and draft notice's words in `locale`. */
export function uiStrings(locale: string): UiStrings {
  return (ui as unknown as Record<string, UiStrings>)[locale] ?? ui.en;
}

/** The current route of a request or prerendered page: its language and English path. */
export function routeOf(url: URL): { locale: Locale; path: string } {
  const { locale, path } = i18n.splitPath(url.pathname);
  return { locale: isLocale(locale) ? locale : DEFAULT_LOCALE, path };
}
