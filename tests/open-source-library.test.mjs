import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

test('bundled content assets match every original manifest checksum', () => {
  const manifest = JSON.parse(readFileSync('cdn-assets.json', 'utf8'));
  assert.ok(manifest.assets.length > 0);
  for (const asset of manifest.assets) {
    const bytes = readFileSync(join('public/content-assets', asset.path));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path);
    assert.equal(bytes.length, asset.bytes, asset.path);
  }
});
