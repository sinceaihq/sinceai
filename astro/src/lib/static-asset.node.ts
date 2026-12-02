/**
 * `sinceai:static-asset` on the Node target (astro.config.ts aliases it): a file the build wrote to
 * dist/client, read from disk. The client folder is found the way @astrojs/node finds it
 * (resolveClientDir): walk up from this chunk to the `server` output folder, then `../client`.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

let client: string | undefined;
function clientDir(): string {
  if (client) return client;
  let dir = path.dirname(fileURLToPath(import.meta.url));
  while (path.basename(dir) !== "server") {
    const up = path.dirname(dir);
    if (up === dir) throw new Error(`no "server" folder above ${fileURLToPath(import.meta.url)}`);
    dir = up;
  }
  return (client = path.join(path.dirname(dir), "client"));
}

/** The bytes of `assetPath` (a path the caller chose from an allowlist), or undefined if not built. */
export async function readStaticAsset(assetPath: string, _request: Request): Promise<Uint8Array | undefined> {
  const root = clientDir();
  const file = path.resolve(root, `.${assetPath}`);
  if (!file.startsWith(root + path.sep)) return undefined;
  try {
    return new Uint8Array(await readFile(file));
  } catch {
    return undefined;
  }
}
