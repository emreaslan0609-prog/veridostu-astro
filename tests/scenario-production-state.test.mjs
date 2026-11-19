import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const project = new URL('..', import.meta.url).pathname;
const script = join(project, 'scripts/scenario-production-state.mjs');

test('Scenario production state locks a registered title candidate and rejects unregistered titles', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-production-state-'));
  try {
    const catalog = join(work, 'catalog.json');
    const stateRoot = join(work, 'state');
    writeFileSync(
      catalog,
      JSON.stringify([
        {
          source_record_id: 'p1-row-1',
          title_style: 'hybrid',
          year_strategy: 'optional',
          title_candidates: [{ variant: 1, en: 'Best AI Tools for Meeting Notes in 2026' }],
        },
      ]),
    );
    const args = [
      script,
      'init',
      '--scenario-id',
      'meeting-notes',
      '--source-record-id',
      'p1-row-1',
      '--title',
      'Best AI Tools for Meeting Notes in 2026',
      '--title-variant',
      '1',
      '--title-style',
      'hybrid',
      '--year-strategy',
      'optional',
      '--tool-count',
      '6',
      '--count-rationale',
      'Six distinct workflows are available.',
      '--catalog',
      catalog,
      '--state-root',
      stateRoot,
    ];
    execFileSync('node', args, { cwd: project, stdio: 'pipe' });
    const state = JSON.parse(readFileSync(join(stateRoot, 'meeting-notes.json'), 'utf8'));
    assert.equal(state.titleScheme.variant, 1);
    assert.equal(state.titleScheme.selectedTitle, 'Best AI Tools for Meeting Notes in 2026');
    assert.equal(state.scenario.sourceRecordId, 'p1-row-1');

    const unregisteredArgs = args.map((value) => {
      if (value === 'meeting-notes') return 'meeting-notes-unregistered';
      if (value === 'Best AI Tools for Meeting Notes in 2026') return 'An invented ninth title';
      return value;
    });
    assert.throws(
      () => execFileSync('node', unregisteredArgs, { cwd: project, stdio: 'pipe' }),
      /Title must match source record/,
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
