import { parse, serialize, type DefaultTreeAdapterMap } from 'parse5';
import { turkish, translatePublicJson } from './turkish';
type Node = DefaultTreeAdapterMap['node'];
const textAttributes = new Set(['title', 'alt', 'placeholder', 'aria-label', 'aria-description']);
export function localizeHtml(html: string) {
  const document = parse(html, { scriptingEnabled: false });
  const walk = (node: Node, blocked = false) => {
    const tag = 'tagName' in node ? node.tagName : '';
    if ('attrs' in node) {
      if (tag === 'html') {
        const lang = node.attrs.find((a) => a.name === 'lang');
        if (lang) lang.value = 'tr';
        else node.attrs.push({ name: 'lang', value: 'tr' });
      }
      for (const attr of node.attrs) if (textAttributes.has(attr.name)) attr.value = turkish(attr.value);
      if (tag === 'meta') {
        const key = node.attrs.find((a) => a.name === 'name' || a.name === 'property')?.value || '';
        const content = node.attrs.find((a) => a.name === 'content');
        if (content) {
          if (
            [
              'description',
              'og:title',
              'og:description',
              'og:image:alt',
              'twitter:title',
              'twitter:description',
              'twitter:image:alt',
            ].includes(key)
          )
            content.value = turkish(content.value);
          if (key === 'og:locale') content.value = 'tr_TR';
        }
      }
      if (
        tag === 'script' &&
        node.attrs.some((a) => a.name === 'type' && a.value === 'application/ld+json') &&
        'childNodes' in node
      ) {
        for (const child of node.childNodes)
          if ('value' in child) {
            try {
              child.value = JSON.stringify(translatePublicJson(JSON.parse(child.value))).replace(/</g, '\\u003c');
            } catch {
              /* Preserve non-JSON scripts verbatim. */
            }
          }
      }
    }
    const skip = blocked || ['script', 'style', 'code', 'pre', 'svg', 'math'].includes(tag);
    if (node.nodeName === '#text' && 'value' in node && !skip) node.value = turkish(node.value);
    if ('childNodes' in node) for (const child of node.childNodes) walk(child, skip);
  };
  walk(document);
  return serialize(document);
}
