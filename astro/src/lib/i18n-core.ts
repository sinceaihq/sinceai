/**
 * Languages on sinceai.ai (#149): which page exists in which language, and what search engines and
 * the language selector are told about it. Pure and dependency-free (it is handed the contract's
 * locales and the registry), so `node --test` runs it as is; src/lib/i18n.ts binds it to
 * locale/contract.json and src/i18n/registry.json. The rules: docs/migration/I18N-ROUTING.md.
 *
 * - English is the source and keeps every URL unprefixed; another language lives under /<code>/.
 * - A page exists in a language only when the registry lists that translation.
 * - A translation is `draft` (AI-drafted, served with noindex, outside hreflang and the sitemap) until a
 *   named native speaker marks it `reviewed` (reviewedBy). Only then is it published.
 * - hreflang lists the published versions with x-default -> English, and only when there are at least
 *   two of them: a page with no published translation keeps the head it has today.
 */

export type TranslationStatus = "draft" | "reviewed";

export interface TranslationEntry {
  status: TranslationStatus;
  /** Who reviewed it (a native speaker). Required for `reviewed`, null for `draft`. */
  reviewedBy: string | null;
}

export interface TranslationRegistry {
  /** English path ("/faq") -> locale code -> status. English itself is implicit (the source). */
  pages: Record<string, Record<string, TranslationEntry>>;
}

export interface I18nConfig {
  /** Origin without a trailing slash, e.g. https://sinceai.ai. */
  site: string;
  defaultLocale: string;
  /** In display order (the contract's order). */
  locales: readonly string[];
  registry: TranslationRegistry;
}

/** One language version of a page. */
export interface PageVersion {
  locale: string;
  /** Its URL path, e.g. /de/faq (English: /faq). */
  path: string;
  /** Absolute URL: its self-referencing canonical. */
  url: string;
  status: "source" | TranslationStatus;
  reviewedBy: string | null;
  /** Indexable: English, or a translation a named reviewer has marked `reviewed`. */
  published: boolean;
}

export interface AlternateLink {
  hreflang: string;
  href: string;
}

export interface SelectorOption {
  locale: string;
  href: string;
  /** False when this page has no version in that language and the link goes elsewhere (with a note). */
  translated: boolean;
  current: boolean;
}

/** The fields of a Next.js MetadataRoute.Sitemap entry that the site uses, plus alternates. */
export interface SitemapEntry {
  url: string;
  lastModified?: string | Date;
  changeFrequency?: string;
  priority?: number;
  alternates?: AlternateLink[];
}

/** A built page's URL path as a route: no .html (build.format "file"), no /index, no trailing slash. */
export function normalizePath(pathname: string): string {
  return pathname.replace(/(\/index)?\.html$/, "").replace(/\/+$/, "") || "/";
}

/** Problems with a registry (unknown locale, a `reviewed` entry without a reviewer …); empty when valid. */
export function validateRegistry(registry: TranslationRegistry, locales: readonly string[], defaultLocale: string): string[] {
  const errors: string[] = [];
  for (const [path, translations] of Object.entries(registry.pages ?? {})) {
    if (!path.startsWith("/") || (path !== "/" && path.endsWith("/"))) errors.push(`${path}: a page is its English path, e.g. /faq`);
    const first = path.split("/")[1];
    if (locales.includes(first)) errors.push(`${path}: use the English path, not a localised one`);
    for (const [locale, entry] of Object.entries(translations)) {
      if (!locales.includes(locale)) errors.push(`${path} ${locale}: not a locale in locale/contract.json`);
      if (locale === defaultLocale) errors.push(`${path} ${locale}: English is the source, not a translation`);
      if (entry.status !== "draft" && entry.status !== "reviewed") errors.push(`${path} ${locale}: status must be draft or reviewed`);
      if (entry.status === "reviewed" && !(typeof entry.reviewedBy === "string" && entry.reviewedBy.trim())) {
        errors.push(`${path} ${locale}: reviewed needs reviewedBy (the native speaker who reviewed it)`);
      }
      if (entry.status === "draft" && entry.reviewedBy !== null) errors.push(`${path} ${locale}: a draft has reviewedBy null`);
    }
  }
  return errors;
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/**
 * sitemap.xml as Next.js serialises app/sitemap.ts, plus <xhtml:link> alternates. The xhtml namespace
 * is declared only when an entry has alternates: until a translation is reviewed, the file is byte for
 * byte the one the Next.js site serves.
 */
export function renderSitemap(entries: readonly SitemapEntry[]): string {
  const withAlternates = entries.some((u) => u.alternates?.length);
  const urls = entries.map((u) => {
    const parts = [`<loc>${xml(u.url)}</loc>`];
    for (const a of u.alternates ?? []) parts.push(`<xhtml:link rel="alternate" hreflang="${xml(a.hreflang)}" href="${xml(a.href)}"/>`);
    if (u.lastModified) parts.push(`<lastmod>${new Date(u.lastModified).toISOString()}</lastmod>`);
    if (u.changeFrequency) parts.push(`<changefreq>${u.changeFrequency}</changefreq>`);
    if (u.priority !== undefined) parts.push(`<priority>${u.priority}</priority>`);
    return `<url>\n${parts.join("\n")}\n</url>`;
  });
  const ns = withAlternates ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : "";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${ns}>\n${urls.join("\n")}\n</urlset>\n`;
}

export function createI18n(config: I18nConfig) {
  const { site, defaultLocale, locales, registry } = config;
  const errors = validateRegistry(registry, locales, defaultLocale);
  if (errors.length) throw new Error(`src/i18n/registry.json:\n  ${errors.join("\n  ")}`);

  /** The URL path of `path` (an English path) in `locale`. */
  function localizedPath(path: string, locale: string): string {
    if (locale === defaultLocale) return path;
    return path === "/" ? `/${locale}` : `/${locale}${path}`;
  }

  /** "/de/faq" -> { locale: "de", path: "/faq" }; "/faq" -> { locale: "en", path: "/faq" }. */
  function splitPath(pathname: string): { locale: string; path: string } {
    const p = normalizePath(pathname);
    const [, first, ...rest] = p.split("/");
    if (first && first !== defaultLocale && locales.includes(first)) return { locale: first, path: rest.length ? `/${rest.join("/")}` : "/" };
    return { locale: defaultLocale, path: p };
  }

  const absolute = (path: string) => (path === "/" ? site : `${site}${path}`);

  /** Every version of a page that exists, English first, then the contract's order. */
  function versions(path: string): PageVersion[] {
    const translations = registry.pages[path] ?? {};
    const out: PageVersion[] = [{ locale: defaultLocale, path, url: absolute(path), status: "source", reviewedBy: null, published: true }];
    for (const locale of locales) {
      const entry = translations[locale];
      if (!entry || locale === defaultLocale) continue;
      const localized = localizedPath(path, locale);
      out.push({
        locale,
        path: localized,
        url: absolute(localized),
        status: entry.status,
        reviewedBy: entry.reviewedBy,
        published: entry.status === "reviewed" && !!entry.reviewedBy,
      });
    }
    return out;
  }

  function version(path: string, locale: string): PageVersion | undefined {
    return versions(path).find((v) => v.locale === locale);
  }

  /** The translations of a page that exist (drafts included): what `[lang]` routes build. */
  function translatedLocales(path: string): string[] {
    return versions(path)
      .filter((v) => v.locale !== defaultLocale)
      .map((v) => v.locale);
  }

  /** Self-referencing canonical of a version. */
  function canonical(path: string, locale: string): string {
    return absolute(localizedPath(path, locale));
  }

  /**
   * hreflang for a page: every published version plus x-default -> English. Empty when English is the
   * only published version (nothing to point at) — so pages without a reviewed translation are unchanged.
   */
  function hreflang(path: string): AlternateLink[] {
    const published = versions(path).filter((v) => v.published);
    if (published.length < 2) return [];
    return [...published.map((v) => ({ hreflang: v.locale, href: v.url })), { hreflang: "x-default", href: absolute(path) }];
  }

  /** What a version's <head> carries: robots for a draft, and its hreflang cluster when published. */
  function head(path: string, locale: string): { robots?: string; alternates: AlternateLink[] } {
    const v = version(path, locale);
    if (v && !v.published) return { robots: "noindex, follow", alternates: [] };
    return { alternates: hreflang(path) };
  }

  /**
   * The sitemap: the English entries as given, each followed by its published translations, and every
   * entry of a page with published translations carrying the alternates. Drafts never appear.
   */
  function sitemap(entries: readonly SitemapEntry[]): SitemapEntry[] {
    const out: SitemapEntry[] = [];
    for (const entry of entries) {
      const url = new URL(entry.url);
      if (url.origin !== new URL(site).origin) {
        out.push(entry);
        continue;
      }
      const path = normalizePath(url.pathname);
      const alternates = hreflang(path);
      if (!alternates.length) {
        out.push(entry);
        continue;
      }
      out.push({ ...entry, alternates });
      for (const v of versions(path)) {
        if (v.locale !== defaultLocale && v.published) out.push({ ...entry, url: v.url, alternates });
      }
    }
    return out;
  }

  /**
   * The language selector's links for the page at `path`, shown in `current`: that page in each
   * language when it exists; otherwise that language's home with a "not translated yet" note; and when
   * the language has no home yet either, this page in English (with the same note).
   */
  function selectorOptions(path: string, current: string): SelectorOption[] {
    return locales.map((locale) => {
      const isCurrent = locale === current;
      if (version(path, locale)) return { locale, href: localizedPath(path, locale), translated: true, current: isCurrent };
      if (version("/", locale)) return { locale, href: localizedPath("/", locale), translated: false, current: isCurrent };
      return { locale, href: path, translated: false, current: isCurrent };
    });
  }

  /**
   * A link in the site shell (header, footer, wrap-up card) from a page in `locale` to the English path
   * `path` (a #fragment is kept): that page in this language when the registry has it, otherwise the
   * English page, marked hreflang="en" so it is clear the link leads to English. On English pages the
   * link is exactly `path`, so their output does not change. Never a page the registry does not list.
   */
  function shellLink(path: string, locale: string): { href: string; hreflang?: string } {
    if (locale === defaultLocale) return { href: path };
    const hashAt = path.indexOf("#");
    const page = hashAt === -1 ? path : path.slice(0, hashAt);
    const hash = hashAt === -1 ? "" : path.slice(hashAt);
    const translated = version(page, locale);
    return translated ? { href: translated.path + hash } : { href: path, hreflang: defaultLocale };
  }

  return { defaultLocale, locales, localizedPath, splitPath, versions, version, translatedLocales, canonical, hreflang, head, sitemap, selectorOptions, shellLink };
}

export type I18n = ReturnType<typeof createI18n>;
