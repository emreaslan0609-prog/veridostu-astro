import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('retired MDX content is rejected while registered RichText keeps safe Markdown', () => {
  const source = String.raw`
    import { scenarioBlockSchema, scenarioLocaleSchema } from './src/domain/scenario';
    const markdown = scenarioBlockSchema.safeParse({ id: 'context', type: 'RichText', markdown: 'Text **bold**.' });
    if (!markdown.success) throw markdown.error;
    const html = scenarioBlockSchema.safeParse({ id: 'context', type: 'RichText', markdown: '<div>HTML</div>' });
    if (html.success) throw new Error('RichText accepted executable page markup');
    const mdx = scenarioLocaleSchema.safeParse({ locale: 'en', format: 'mdx' });
    if (mdx.success || !/structured/.test(mdx.error.message)) throw new Error('Retired MDX format was accepted');
  `;
  assert.doesNotThrow(() => execFileSync('node_modules/.bin/tsx', ['--eval', source], { encoding: 'utf8' }));
});
