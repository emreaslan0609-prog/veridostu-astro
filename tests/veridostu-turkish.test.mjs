import test from 'node:test';
import assert from 'node:assert/strict';
import { localizeHtml } from '../src/domain/localize-html.ts';
import { turkish, translatePublicJson } from '../src/domain/turkish.ts';
import { parse } from 'parse5';

test('localization preserves structure, script code, attributes and technical IDs', () => {
  const original =
    '<html lang="en"><head><title>Features</title><style>.card{color:red}</style></head><body><main class="card" id="features" data-kind="tool"><h1>Features</h1><a href="/tools/writing/claude/" title="Search tools">Tools</a><code>const Tools = "Features";</code><script>window.Tools="Features";</script></main></body></html>';
  const result = localizeHtml(original);
  assert.match(result, /<html lang="tr">/);
  assert.match(result, /<title>Özellikler<\/title>/);
  assert.match(result, /<h1>Özellikler<\/h1>/);
  assert.match(result, /id="features" data-kind="tool"/);
  assert.match(result, /href="\/tools\/writing\/claude\/"/);
  assert.match(result, /const Tools = "Features";/);
  assert.match(result, /window.Tools="Features";/);
  const shape = (node) => [
    node.nodeName,
    ...('childNodes' in node ? node.childNodes.filter((c) => c.nodeName !== '#text').map(shape) : []),
  ];
  assert.deepEqual(shape(parse(result)), shape(parse(original)));
});
test('existing Turkish text, brands and model names are retained without round-trip translation', () => {
  for (const text of ['OpenAI sohbet asistanı', 'İşinize uygun aracı seçin.', 'ChatGPT', 'Claude', 'AGIPicks'])
    assert.equal(turkish(text), text);
  assert.equal(turkish('aigotools'), 'VeriDostu');
  assert.equal(turkish('Business'), 'İş dünyası');
  assert.equal(turkish('$14,99/month'), '$14,99 / ay');
});
test('public JSON translates descriptions but preserves search filters, URLs and currencies', () => {
  const input = {
    name: 'Claude',
    description: 'Features',
    kind: 'Tool',
    category: 'Writing',
    categorySlug: 'writing',
    url: '/tools/writing/claude/',
    currency: 'USD',
    inLanguage: 'en',
  };
  const result = translatePublicJson(input);
  assert.equal(result.description, 'Özellikler');
  assert.equal(result.inLanguage, 'tr-TR');
  for (const key of ['name', 'kind', 'category', 'categorySlug', 'url', 'currency'])
    assert.equal(result[key], input[key]);
});

import { catalogueCards, translatedPriceUnit } from '../src/domain/catalogue.ts';
test('billing notes are Turkish while numeric prices retain their source units', () => {
  assert.equal(translatedPriceUnit('per user'), 'kullanıcı başına');
  assert.equal(translatedPriceUnit('one-time purchase'), 'Tek seferlik satın alma');
  const cards = catalogueCards('prices');
  assert.ok(cards.length > 1000);
  for (const card of cards)
    assert.doesNotMatch(card.description, /\b(?:billed annually|billed monthly|per month|per year|contact sales)\b/i);
});
