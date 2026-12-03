/**
 * Stands in for `next/link` when the Astro build renders the site's own mdx-components.tsx (blog
 * bodies, src/lib/blog-body.ts). On the server, next/link renders a plain <a href> with the same
 * props; this does exactly that, without needing Next.js installed in astro/.
 */
import { createElement, type AnchorHTMLAttributes, type ReactNode } from "react";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  children?: ReactNode;
  // Next.js navigation options, meaningless in static HTML.
  prefetch?: boolean | null;
  replace?: boolean;
  scroll?: boolean;
};

export default function Link({ prefetch: _prefetch, replace: _replace, scroll: _scroll, ...props }: Props) {
  return createElement("a", props);
}
