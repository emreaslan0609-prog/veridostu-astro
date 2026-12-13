import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sitePath, absoluteSiteUrl } from '../src/domain/site.ts';
const read = (name) => JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url), 'utf8'));
test('base paths preserve external links, fragments and already-prefixed URLs', () => {
  for (const base of ['/', '/veridostu-astro', '/veridostu-astro/']) {
    const prefix = base === '/' ? '' : '/veridostu-astro';
    assert.equal(sitePath('/modeller', base), prefix + '/modeller/');
    assert.equal(sitePath('data/tools-cards.json', base), prefix + '/data/tools-cards.json');
    assert.equal(sitePath(prefix + '/tools/test', base), prefix + '/tools/test/');
    for (const path of ['https://example.org/a', 'mailto:bilgi@veridostu.com', '#compare', '//example.org/img'])
      assert.equal(sitePath(path, base), path);
  }
  assert.equal(absoluteSiteUrl('/modeller', 'https://veridostu.com'), 'https://veridostu.com/modeller/');
  assert.equal(absoluteSiteUrl('/sitemap.xml', 'https://veridostu.com'), 'https://veridostu.com/sitemap.xml');
});
test('Turkish catalogue has stable Hugo slugs, unique URLs and real descriptions', () => {
  const tools = read('catalogue.json');
  assert.equal(tools.length, 812);
  assert.equal(new Set(tools.map((t) => t.url)).size, tools.length);
  assert.equal(new Set(tools.map((t) => t.id)).size, tools.length);
  for (const t of tools) {
    assert.match(t.id, /^[a-z0-9-]+-[a-f0-9]{8}$/);
    assert.match(t.url, /^https?:\/\//);
    assert.ok(t.description.length > 3);
    assert.ok(t.category);
  }
  assert.equal(tools.find((t) => t.url === 'https://chatgpt.com/').description, 'OpenAI sohbet asistanı');
});
test('snapshots retain dated attribution and distinguish unknown from free', () => {
  const models = read('models.json');
  assert.ok(Date.parse(models.updated));
  assert.ok(models.models.length > 0);
  for (const m of models.models) {
    assert.ok(m.context > 0);
    assert.ok(m.input_price >= 0);
    if (m.free) {
      assert.equal(m.input_price, 0);
      assert.equal(m.output_price, 0);
    }
  }
  const prices = read('prices.json');
  assert.equal(prices.license, 'CC-BY-4.0');
  assert.ok(prices.attribution.includes('AGIPicks'));
  assert.ok(prices.tools.some((t) => t.plans.some((p) => p.monthly === null)));
});
