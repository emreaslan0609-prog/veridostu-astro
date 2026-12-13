import { defineConfig } from 'astro/config';
import { generateCardThumbnails } from './scripts/card-thumbnails';

import type { AstroIntegration } from 'astro';
import { createHash } from 'node:crypto';
import { readdir, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createIndex } from 'pagefind';
import astrobook from 'astrobook';
import { searchAssetDirectory, searchEntryFilename } from './src/domain/search-assets';

await generateCardThumbnails(process.env.PUBLIC_DIR ?? 'public');

const devSearchRoot = join(process.cwd(), '.local-search', 'site', searchAssetDirectory);
const mimeType = (path: string) =>
  path.endsWith('.js')
    ? 'text/javascript'
    : path.endsWith('.wasm')
      ? 'application/wasm'
      : path.endsWith('.json')
        ? 'application/json'
        : 'application/octet-stream';

const pagefind = (): AstroIntegration => ({
  name: 'pagefind-index',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const output = fileURLToPath(dir);
      const created = await createIndex({ rootSelector: '[data-pagefind-body]', verbose: false });
      const index = created.index;
      if (!index) throw new Error(`Pagefind initialization failed: ${created.errors.join('; ')}`);

      const files = (await readdir(output, { recursive: true })).filter((path) => path.endsWith('.html'));
      for (const sourcePath of files) {
        const content = await readFile(join(output, sourcePath), 'utf8');
        if (!content.includes('data-pagefind-body')) continue;
        const relative = sourcePath === 'index.html' ? '' : sourcePath.replace(/(?:\/index)?\.html$/, '');
        const url = `${(process.env.PUBLIC_BASE_PATH || '/').replace(/\/$/, '')}/${relative}${relative && !relative.endsWith('/') ? '/' : ''}`;
        const indexed = await index.addHTMLFile({ sourcePath, url, content });
        if (indexed.errors.length)
          throw new Error(`Pagefind indexing failed for ${sourcePath}: ${indexed.errors.join('; ')}`);
      }

      const searchOutput = join(output, searchAssetDirectory);
      await rm(searchOutput, { recursive: true, force: true });
      const written = await index.writeFiles({ outputPath: searchOutput });
      await index.deleteIndex();
      if (written.errors.length) throw new Error(`Pagefind write failed: ${written.errors.join('; ')}`);
      await rename(join(searchOutput, 'pagefind.js'), join(searchOutput, searchEntryFilename));
      logger.info('Generated Pagefind search index.');
    },
  },
});

const pagefindDevelopmentAssets = (): AstroIntegration => ({
  name: 'pagefind-development-assets',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use(`/${searchAssetDirectory}`, async (request, response, next) => {
        const relativePath = new URL(request.url ?? '/', 'http://localhost').pathname.replace(/^\/+/, '');
        const filePath = join(devSearchRoot, relativePath);
        if (!filePath.startsWith(`${devSearchRoot}/`)) return next();
        try {
          response.setHeader('Content-Type', mimeType(filePath));
          response.setHeader('Cache-Control', 'no-store');
          response.end(await readFile(filePath));
        } catch {
          next();
        }
      });
    },
  },
});

export default defineConfig({
  cacheDir: `./node_modules/.astro-${createHash('sha256')
    .update(
      JSON.stringify([
        process.env.CONTENT_ROOT,
        process.env.CONTENT_SCENARIO_ROOT,
        process.env.HOME_CONTENT_ROOT,
        process.env.CONTENT_PREVIEW,
        process.env.ASTROBOOK,
      ]),
    )
    .digest('hex')
    .slice(0, 12)}`,
  output: 'static',
  build: {
    format: 'directory',
    inlineStylesheets: 'always',
  },
  trailingSlash: 'always',
  site: process.env.PUBLIC_SITE_URL ?? 'https://veridostu.com',
  base: process.env.PUBLIC_BASE_PATH || '/',
  publicDir: process.env.PUBLIC_DIR,
  markdown: { syntaxHighlight: false },
  vite: {
    build: {
      // Intercepted detail routes discover and import their page-owned modules.
      // Keeping script entries external gives the router stable asset URLs.
      assetsInlineLimit: (path) => (path.endsWith('.js') ? false : undefined),
    },
  },
  integrations: [
    pagefind(),
    pagefindDevelopmentAssets(),
    ...(process.env.ASTROBOOK === 'true' && process.argv.includes('dev')
      ? [astrobook({ directory: './src/stories', subpath: '/workbench' })]
      : []),
  ],
});
