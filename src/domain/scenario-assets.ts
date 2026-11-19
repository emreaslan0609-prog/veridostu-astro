import { contentPreviewEnabled } from './routes';
import { contentAssetUrl } from './content-assets';

/** Local covers use Astro's asset pipeline; covers absent locally fall back to the CDN. */
export function scenarioCoverUrl(path: string, bundledUrl: string | undefined, status: string) {
  if (status === 'published' || (status === 'candidate' && contentPreviewEnabled())) {
    return bundledUrl ?? contentAssetUrl(`scenarios/${path}`);
  }
  return undefined;
}
