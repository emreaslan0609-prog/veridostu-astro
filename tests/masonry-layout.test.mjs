import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

function loadMasonry() {
  return {
    planMasonry: (heights, columns, seed) =>
      JSON.parse(
        execFileSync(
          'node_modules/.bin/tsx',
          [
            '--eval',
            `import { planMasonry } from './src/client/masonry.ts'; console.log(JSON.stringify(planMasonry(${JSON.stringify(heights)}, ${columns}, ${seed})));`,
          ],
          { encoding: 'utf8' },
        ),
      ),
  };
}

test('a partial first masonry row starts at the left edge', async () => {
  const { planMasonry } = await loadMasonry();
  assert.deepEqual(
    Array.from(planMasonry([320], 3, 9).placements, (item) => item.column),
    [0],
  );
  assert.deepEqual(
    Array.from(planMasonry([320, 280], 3, 9).placements, (item) => item.column),
    [0, 1],
  );
});

test('later masonry cards still choose the shortest available column', async () => {
  const { planMasonry } = await loadMasonry();
  const plan = planMasonry([320, 200, 280, 120], 3, 9);
  assert.deepEqual(
    Array.from(plan.placements, (item) => item.column),
    [0, 1, 2, 1],
  );
});
