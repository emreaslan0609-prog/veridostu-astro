import { sitePath } from './site';
const defaultBaseUrl = '/content-assets';

const localAssetUrls = import.meta.glob<string>('../content-assets/**/*.{avif,gif,ico,jpeg,jpg,png,svg,webp}', {
  eager: true,
  import: 'default',
  query: '?url',
});

/** Resolve a content asset locally when bundled, with the content CDN as fallback. */
export function contentAssetUrl(path?: string) {
  if (!path) return undefined;
  const localUrl = localAssetUrls[`../content-assets/${path}`];
  if (localUrl) return localUrl;
  const baseUrl = (import.meta.env.PUBLIC_CDN_BASE_URL || defaultBaseUrl).replace(/\/$/, '');
  const url = `${baseUrl}/${path}`;
  return import.meta.env.PUBLIC_CDN_BASE_URL ? url : sitePath(url);
}
