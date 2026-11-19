import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

const project = new URL('..', import.meta.url).pathname;

test('Scenario covers use bundled assets or the local public asset path by default', async () => {
  const vite = await createServer({ root: project, server: { middlewareMode: true } });
  try {
    const { scenarioCoverUrl } = await vite.ssrLoadModule('/src/domain/scenario-assets.ts');

    assert.equal(
      scenarioCoverUrl(
        'development-code-review/cover-mu54z59q-2fbacb1e.webp',
        '/bundled/development-code-review.webp',
        'published',
      ),
      '/bundled/development-code-review.webp',
    );
    assert.equal(
      scenarioCoverUrl('writing-blog-writing/cover-mu46t95b-7047d261.webp', undefined, 'published'),
      '/content-assets/scenarios/writing-blog-writing/cover-mu46t95b-7047d261.webp',
    );
  } finally {
    await vite.close();
  }
});
