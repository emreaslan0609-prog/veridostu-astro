import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectIcoDimensions } from '../scripts/ico-metadata.mjs';

function icon(sizes) {
  const start = 6 + sizes.length * 16;
  const bytes = Buffer.alloc(start + sizes.length * 8);
  bytes.writeUInt16LE(1, 2);
  bytes.writeUInt16LE(sizes.length, 4);
  sizes.forEach((size, i) => {
    const offset = 6 + i * 16;
    bytes[offset] = bytes[offset + 1] = size === 256 ? 0 : size;
    bytes.writeUInt32LE(8, offset + 8);
    bytes.writeUInt32LE(start + i * 8, offset + 12);
  });
  return bytes;
}

test('selects largest ICO image regardless of directory order', () => {
  for (const sizes of [[16, 32, 256], [256, 16, 32], [32]])
    assert.deepEqual(inspectIcoDimensions(icon(sizes)), { width: Math.max(...sizes), height: Math.max(...sizes) });
});

test('rejects malformed ICO directories and out-of-bounds payloads', () => {
  const valid = icon([16, 32]);
  for (const length of [0, 5, 8, valid.length - 1])
    assert.equal(inspectIcoDimensions(valid.subarray(0, length)), undefined);
  const overlap = icon([16]);
  overlap.writeUInt32LE(6, 18);
  assert.equal(inspectIcoDimensions(overlap), undefined);
  assert.equal(inspectIcoDimensions(Buffer.alloc(6)), undefined);
});
