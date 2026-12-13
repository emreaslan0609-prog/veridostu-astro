import { sitePath } from './site';
import manifest from '../../cdn-assets.json';

export const cardImageSizes = '(max-width: 740px) 100vw, (max-width: 1100px) 50vw, 33vw';
export const cardImageWidths = [480, 768, 960];
export const cardImageAssets = manifest.assets.filter(
  (asset) => asset.path.startsWith('scenarios/') || /\/favicon\.[^.]+$/.test(asset.path),
);
const bundledPaths = new Set(cardImageAssets.map((asset) => asset.path));
export const cardImagePath = (path: string, width: number) =>
  `/content-thumbnails/${path}.${width}${path.startsWith('scenarios/') ? '-q60.avif' : '-q80.webp'}`;

export function cardImageUrl(path: string | undefined, width: number) {
  return path && !import.meta.env.PUBLIC_CDN_BASE_URL && bundledPaths.has(path)
    ? sitePath(cardImagePath(path, width))
    : undefined;
}
