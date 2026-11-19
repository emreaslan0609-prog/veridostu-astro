import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

test('the operator CLI rejects retired MDX scenarios without writing content', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigo-retired-mdx-'));
  const scenarioRoot = join(work, 'scenarios');
  const input = join(work, 'input.json');
  try {
    writeFileSync(
      input,
      JSON.stringify({
        format: 'mdx',
        locale: 'en',
        title: 'Retired format',
        slug: 'retired-format',
        summary: 'This input must not become content.',
        category: { primary: 'Work', secondary: 'Notes' },
        toolIds: ['missing-tool'],
        body: '## Retired',
      }),
    );
    const result = spawnSync(
      'npm',
      ['run', '--silent', 'content', '--', 'scenario', 'create', '--input', input, '--scenario-root', scenarioRoot],
      { encoding: 'utf8' },
    );
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /format.*structured|Invalid input/);
    assert.equal(existsSync(join(scenarioRoot, 'retired-format')), false);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
