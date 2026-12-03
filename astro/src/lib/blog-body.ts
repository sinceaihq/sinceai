/**
 * Renders a blog post's MDX body to static HTML at build time, through the same pipeline the
 * Next.js site uses: @mdx-js/mdx with no plugins (compiled by the sinceai-blog-mdx Vite plugin in
 * astro.config.ts, as next.config.ts does with createMDX({})) and the site's own component mapping
 * (mdx-components.tsx), so headings, ids, anchors and classes are identical. No React reaches the
 * browser.
 */
import type { ComponentType } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useMDXComponents } from "../../../mdx-components";

type MdxBody = ComponentType<{ components?: Record<string, unknown> }>;
const BODIES = import.meta.glob<MdxBody>("../../../content/blog/*.mdx", { import: "default", eager: true });

export function renderPostBody(slug: string): string {
  const Body = BODIES[`../../../content/blog/${slug}.mdx`];
  if (!Body) throw new Error(`No MDX body for blog post "${slug}"`);
  // Not a React hook despite the name: it only returns the mapping object.
  const components = useMDXComponents({});
  return renderToStaticMarkup(createElement(Body, { components }));
}
