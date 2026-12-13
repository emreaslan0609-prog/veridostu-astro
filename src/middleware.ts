import { defineMiddleware } from 'astro:middleware';
import { sitePath } from './domain/site';
import { localizeHtml } from './domain/localize-html';
import { translatePublicJson } from './domain/turkish';

/** Legacy editorial templates use root paths. Keep them valid on project Pages too. */
export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json') && /\/(tool-data|data)\//.test(context.url.pathname)) {
    const data = translatePublicJson(await response.json());
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    return new Response(JSON.stringify(data), { status: response.status, headers });
  }
  if (!contentType.includes('text/html')) return response;
  let html = await response.text();
  html = html.replace(
    /\b(href|src|poster|action)=(['"])(\/(?!\/)[^'"\s]*)\2/g,
    (_, key, quote, value) => `${key}=${quote}${sitePath(value)}${quote}`,
  );
  html = html.replace(
    /\bsrcset=(['"])(.*?)\1/g,
    (_, quote, value: string) =>
      `srcset=${quote}${value.replace(/(^|,\s*)(\/(?!\/)[^\s,]+)/g, (_match, separator, path) => separator + sitePath(path))}${quote}`,
  );
  const site = context.site;
  if (site) {
    const origin = site.origin;
    const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    html = html.replace(new RegExp(escape(origin) + '(\\/[^\\s"<>]*)', 'g'), (_, path) => origin + sitePath(path));
  }
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(localizeHtml(html), { status: response.status, statusText: response.statusText, headers });
});
