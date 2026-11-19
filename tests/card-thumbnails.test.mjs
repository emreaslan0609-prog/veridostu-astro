import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';

test('card thumbnails preserve originals, resize images, and reuse unchanged output', async () => {
  const root = await mkdtemp(join(tmpdir(), 'aigotools-thumbnails-'));
  try {
    const manifest = JSON.parse(await readFile('cdn-assets.json', 'utf8'));
    const cover = manifest.assets.find((asset) => asset.path.startsWith('scenarios/')).path;
    const icon = manifest.assets.find((asset) => asset.path.endsWith('/favicon.webp')).path;
    const input = await sharp({ create: { width: 1200, height: 600, channels: 3, background: '#abc' } })
      .webp()
      .toBuffer();
    for (const path of [cover, icon]) {
      const file = join(root, 'content-assets', path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, input);
    }
    const generate = () =>
      execFileSync('node_modules/.bin/tsx', [
        '--eval',
        `import { generateCardThumbnails } from './scripts/card-thumbnails.ts'; generateCardThumbnails(${JSON.stringify(root)});`,
      ]);
    generate();
    for (const [path, widths] of [
      [cover, [480, 768, 960]],
      [icon, [64]],
    ]) {
      assert.deepEqual(await readFile(join(root, 'content-assets', path)), input);
      for (const width of widths) {
        const image = await sharp(
          join(root, 'content-thumbnails', `${path}.${width}${path === cover ? '-q60.avif' : '-q80.webp'}`),
        ).metadata();
        assert.equal(image.width, width);
        assert.equal(image.height, width / 2);
      }
    }
    const output = join(root, 'content-thumbnails', `${cover}.480-q60.avif`);
    const before = (await stat(output)).mtimeMs;
    generate();
    assert.equal((await stat(output)).mtimeMs, before);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
