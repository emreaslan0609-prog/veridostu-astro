import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import YAML from 'yaml';
import { structuredScenarioLocale } from './fixtures/structured-scenario.mjs';

const project = new URL('..', import.meta.url).pathname;
const toolRoot = join(project, 'tests/fixtures/content/tools');

test('production homepage does not link to candidate Scenarios without a generated detail route', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-scenario-visibility-'));
  const scenarioRoot = join(work, 'scenarios');
  const scenarioDir = join(scenarioRoot, 'candidate-scenario');
  const outDir = join(work, 'site');

  try {
    mkdirSync(scenarioDir, { recursive: true });
    writeFileSync(
      join(scenarioDir, '_shared.yml'),
      YAML.stringify({
        id: 'candidate-scenario',
        category: { primary: 'Research', secondary: 'Candidate checks' },
        toolIds: ['example-research-tool'],
        workflow: { status: 'candidate', revision: 1 },
      }),
    );
    writeFileSync(
      join(scenarioDir, 'en.yml'),
      YAML.stringify(
        structuredScenarioLocale({
          title: 'Candidate Scenario Must Stay Private',
          slug: 'candidate-scenario',
          toolIds: ['example-research-tool'],
        }),
      ),
    );

    execFileSync('npm', ['run', '--silent', 'build', '--', '--outDir', outDir], {
      cwd: project,
      env: {
        ...process.env,
        CONTENT_ROOT: toolRoot,
        CONTENT_SCENARIO_ROOT: scenarioRoot,
        CONTENT_PREVIEW: 'false',
      },
      encoding: 'utf8',
    });

    const homepage = readFileSync(join(outDir, 'index.html'), 'utf8');
    assert.doesNotMatch(homepage, /Candidate Scenario Must Stay Private|candidate-scenario/);
    assert.equal(existsSync(join(outDir, 'scenarios/research/candidate-scenario/index.html')), false);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
