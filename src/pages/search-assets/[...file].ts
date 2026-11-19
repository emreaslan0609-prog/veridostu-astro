import type { APIRoute } from 'astro';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { searchAssetDirectory } from '../../domain/search-assets';

// Local preview index only. Release builds generate their own index after Astro.
export async function getStaticPaths() {
  if (!import.meta.env.DEV) return [];
  const base = `.local-search/site/${searchAssetDirectory}`;
  const names = await readdir(base, { recursive: true, withFileTypes: true }).catch(() => []);
  return names
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const filePath = join(entry.parentPath, entry.name);
      return { params: { file: filePath.slice(base.length + 1) }, props: { filePath } };
    });
}
export const GET: APIRoute = async ({ props }) => {
  const type = props.filePath.endsWith('.js')
    ? 'text/javascript'
    : props.filePath.endsWith('.wasm')
      ? 'application/wasm'
      : props.filePath.endsWith('.json')
        ? 'application/json'
        : 'application/octet-stream';
  return new Response(new Uint8Array(await readFile(props.filePath)), {
    headers: { 'Content-Type': type, 'Cache-Control': 'no-store' },
  });
};
