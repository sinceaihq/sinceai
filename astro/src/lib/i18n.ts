/**
 * Languages on sinceai.ai (#149), bound to the shared locale contract (locale/contract.json — the nine
 * languages are read from there, never listed twice) and the translation registry
 * (src/i18n/registry.json). The rules live in src/lib/i18n-core.ts and docs/migration/I18N-ROUTING.md.
 */
import { DEFAULT_LOCALE, EVENT_TIME_ZONE, LOCALES, LOCALE_INFO, localeInfo, isLocale, type Locale, type LocaleInfo } from "../../../locale/negotiate";
import registry from "../i18n/registry.json";
import ui from "../i18n/ui.json";
import shell from "../i18n/shell.json";
import { createI18n, type TranslationRegistry } from "./i18n-core";

export { DEFAULT_LOCALE, EVENT_TIME_ZONE, LOCALES, LOCALE_INFO, localeInfo, isLocale, type Locale, type LocaleInfo };

export const SITE = "https://sinceai.ai";

export const i18n = createI18n({ site: SITE, defaultLocale: DEFAULT_LOCALE, locales: LOCALES, registry: registry as unknown as TranslationRegistry });

export type UiStrings = (typeof ui)["en"];

/** The selector's, offer's and draft notice's words in `locale`. */
export function uiStrings(locale: string): UiStrings {
  return (ui as unknown as Record<string, UiStrings>)[locale] ?? ui.en;
}

export type ShellStrings = (typeof shell)["en"];

/** The site shell's words (header, menu, footer, cookie banner, wrap-up card) in `locale`. */
export function shellStrings(locale: string): ShellStrings {
  return (shell as unknown as Record<string, ShellStrings>)[locale] ?? shell.en;
}

/** "{legalName} is …" with its {placeholders} filled in. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}

/** The current route of a request or prerendered page: its language and English path. */
export function routeOf(url: URL): { locale: Locale; path: string } {
  const { locale, path } = i18n.splitPath(url.pathname);
  return { locale: isLocale(locale) ? locale : DEFAULT_LOCALE, path };
}
