// Module types for the per-target static asset reader (astro.config.ts: vite.resolve.alias).

declare module "sinceai:static-asset" {
  /** src/lib/static-asset.node.ts or src/lib/static-asset.cloudflare.ts, by build target. */
  export function readStaticAsset(assetPath: string, request: Request): Promise<Uint8Array | undefined>;
}

// Only the part of Cloudflare's runtime module the Cloudflare reader uses (no @cloudflare/workers-types).
declare module "cloudflare:workers" {
  export const env: { ASSETS: { fetch(input: Request | URL | string): Promise<Response> } };
}
