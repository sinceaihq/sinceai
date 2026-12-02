/**
 * `sinceai:static-asset` on the Cloudflare target (astro.config.ts aliases it): a file the build wrote
 * to dist/client, fetched from the Worker's static assets through the ASSETS binding (declared by
 * @astrojs/cloudflare; no new resource).
 */
import { env } from "cloudflare:workers";

/** The bytes of `assetPath` (a path the caller chose from an allowlist), or undefined if not built. */
export async function readStaticAsset(assetPath: string, request: Request): Promise<Uint8Array | undefined> {
  const res = await env.ASSETS.fetch(new URL(assetPath, request.url));
  // not_found_handling would answer a missing file with the 404 page (status 404).
  if (res.status !== 200) return undefined;
  return new Uint8Array(await res.arrayBuffer());
}
