/** Resolve public URLs for directory-format hosting at a domain root or Pages base. */
export function sitePath(path = '/', base = import.meta.env?.BASE_URL || '/') {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(path)) return path;
  const prefix = '/' + base.replace(/^\/+|\/+$/g, '');
  const cleanPrefix = prefix === '/' ? '' : prefix;
  const suffix = path.match(/[?#].*$/)?.[0] || '';
  let pathname = suffix ? path.slice(0, -suffix.length) : path;
  if (!(cleanPrefix && (pathname === cleanPrefix || pathname.startsWith(cleanPrefix + '/')))) {
    pathname = cleanPrefix + '/' + pathname.replace(/^\/+/, '');
  }
  if (!pathname.endsWith('/') && !pathname.split('/').at(-1)?.includes('.')) pathname += '/';
  return pathname + suffix;
}
export function absoluteSiteUrl(path: string, site: URL | string = 'https://veridostu.com') {
  return new URL(sitePath(path), site).href;
}
