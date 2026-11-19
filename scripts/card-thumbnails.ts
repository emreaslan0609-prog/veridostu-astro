import { mkdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { cardImageAssets, cardImagePath, cardImageWidths } from '../src/domain/card-images';

export async function generateCardThumbnails(publicDir: string) {
  for (const asset of cardImageAssets) {
    const source = join(publicDir, 'content-assets', asset.path);
    const sourceInfo = await stat(source).catch(() => undefined);
    if (!sourceInfo) continue;
    for (const width of asset.path.startsWith('scenarios/') ? cardImageWidths : [64]) {
      const output = join(publicDir, cardImagePath(asset.path, width));
      const outputInfo = await stat(output).catch(() => undefined);
      if (outputInfo && outputInfo.mtimeMs >= sourceInfo.mtimeMs) continue;
      await mkdir(dirname(output), { recursive: true });
      const resized = sharp(source).resize({ width, withoutEnlargement: true });
      await (
        asset.path.startsWith('scenarios/') ? resized.avif({ quality: 60 }) : resized.webp({ quality: 80 })
      ).toFile(output);
    }
  }
}
