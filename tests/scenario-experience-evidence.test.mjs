import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import YAML from 'yaml';
import { structuredScenarioLocale } from './fixtures/structured-scenario.mjs';

const project = new URL('..', import.meta.url).pathname;
function content(args) {
  return execFileSync('npm', ['run', '--silent', 'content', '--', ...args], { cwd: project, encoding: 'utf8' });
}

const transparentPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X2n6WQAAAABJRU5ErkJggg==',
  'base64',
);

test('browser task evidence records scope, checked output, provenance, and stays internal', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-experience-'));
  const scenarioRoot = join(work, 'scenarios');
  const evidenceRoot = join(work, 'evidence');
  const screenshot = join(work, 'result.png');
  try {
    writeFileSync(screenshot, transparentPng);
    const scenarioDir = join(scenarioRoot, 'checked-task');
    execFileSync('mkdir', ['-p', scenarioDir]);
    writeFileSync(
      join(scenarioDir, '_shared.yml'),
      YAML.stringify({
        id: 'checked-task',
        category: { primary: 'Work', secondary: 'Tasks' },
        toolIds: ['tool-one'],
        workflow: { status: 'candidate', revision: 1 },
      }),
    );
    writeFileSync(
      join(scenarioDir, 'en.yml'),
      YAML.stringify(
        structuredScenarioLocale({
          title: 'Complete a checked task',
          slug: 'checked-task',
          summary: 'Summary',
          toolIds: ['tool-one'],
          trial: {
            evidence: 'operator-submitted',
            testedAt: '2026-09-12',
            inputSummary: 'Input',
            outputSummary: 'Output',
            checks: ['Checked'],
          },
        }),
      ),
    );
    const input = join(work, 'evidence.json');
    writeFileSync(
      input,
      JSON.stringify({
        channel: 'browser-plugin',
        classification: 'task-run',
        account: { service: 'Example App', label: 'operator-designated test workspace', loginHandledBy: 'operator' },
        task: { objective: 'Turn supplied notes into actions', testDataScope: 'Synthetic notes only' },
        inputSummary: 'Synthetic notes with two decisions.',
        steps: [
          { action: 'Open the task view', observation: 'The editor loaded.' },
          { action: 'Generate actions', observation: 'Two actions were returned.' },
        ],
        outputSummary: 'Two actions with owners.',
        checks: ['Compared both actions with the supplied notes.'],
        capturedAt: '2026-09-12T03:00:00.000Z',
        requestedActions: [],
        authorizations: [],
        screenshots: [
          {
            path: screenshot,
            sourceUrl: 'https://app.example/tasks/123',
            capturedAt: '2026-09-12T03:01:00.000Z',
            pageTitle: 'Task result',
          },
        ],
      }),
    );
    const recorded = JSON.parse(
      content([
        'scenario',
        'evidence-record',
        '--id',
        'checked-task',
        '--input',
        input,
        '--scenario-root',
        scenarioRoot,
        '--evidence-root',
        evidenceRoot,
      ]),
    );
    assert.equal(recorded.status, 'task-complete');
    assert.equal(recorded.screenshotCount, 1);
    const stored = YAML.parse(readFileSync(recorded.record, 'utf8'));
    assert.equal(stored.account.loginHandledBy, 'operator');
    assert.equal(stored.task.testDataScope, 'Synthetic notes only');
    assert.equal(stored.screenshots[0].visibility, 'internal');
    assert.ok(existsSync(join(evidenceRoot, stored.screenshots[0].path)));

    const output = join(work, 'production');
    execFileSync('npm', ['run', '--silent', 'build', '--', '--outDir', output], {
      cwd: project,
      env: { ...process.env, CONTENT_SCENARIO_ROOT: scenarioRoot },
      stdio: 'pipe',
    });
    assert.equal(existsSync(join(output, '_experience-evidence')), false);
    assert.equal(existsSync(join(output, stored.screenshots[0].path)), false);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('interface-only evidence and browser gaps stay distinct, while sensitive actions require confirmation', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-experience-invalid-'));
  const scenarioRoot = join(work, 'scenarios');
  const evidenceRoot = join(work, 'evidence');
  try {
    const scenarioDir = join(scenarioRoot, 'checked-task');
    execFileSync('mkdir', ['-p', scenarioDir]);
    writeFileSync(
      join(scenarioDir, '_shared.yml'),
      YAML.stringify({
        id: 'checked-task',
        category: { primary: 'Work', secondary: 'Tasks' },
        toolIds: ['tool-one'],
        workflow: { status: 'candidate', revision: 1 },
      }),
    );
    writeFileSync(
      join(scenarioDir, 'en.yml'),
      YAML.stringify(
        structuredScenarioLocale({
          title: 'Task',
          slug: 'checked-task',
          summary: 'Summary',
          toolIds: ['tool-one'],
          trial: {
            evidence: 'operator-submitted',
            testedAt: '2026-09-12',
            inputSummary: 'Input',
            outputSummary: 'Output',
            checks: ['Checked'],
          },
        }),
      ),
    );
    const record = (name, value) => {
      const input = join(work, `${name}.json`);
      writeFileSync(input, JSON.stringify(value));
      return JSON.parse(
        content([
          'scenario',
          'evidence-record',
          '--id',
          'checked-task',
          '--input',
          input,
          '--scenario-root',
          scenarioRoot,
          '--evidence-root',
          evidenceRoot,
        ]),
      );
    };
    const attempt = (name, value, expected) => {
      const input = join(work, `${name}.json`);
      writeFileSync(input, JSON.stringify(value));
      assert.throws(
        () =>
          content([
            'scenario',
            'evidence-record',
            '--id',
            'checked-task',
            '--input',
            input,
            '--scenario-root',
            scenarioRoot,
            '--evidence-root',
            evidenceRoot,
          ]),
        expected,
      );
    };
    const common = {
      channel: 'browser-plugin',
      account: { service: 'Example', label: 'test', loginHandledBy: 'operator' },
      task: { objective: 'Task', testDataScope: 'Synthetic' },
      capturedAt: '2026-09-12T03:00:00.000Z',
      requestedActions: [],
      authorizations: [],
      screenshots: [],
    };
    assert.equal(
      record('interface', {
        ...common,
        classification: 'interface-check',
        inputSummary: 'Input',
        steps: [{ action: 'View page', observation: 'Visible' }],
        outputSummary: 'Screenshot',
        checks: ['Page visible'],
      }).status,
      'interface-observed',
    );
    assert.equal(
      record('unavailable', {
        ...common,
        channel: 'unavailable',
        classification: 'gap',
        gap: 'Browser plugin unavailable',
      }).status,
      'gap-recorded',
    );
    attempt(
      'sensitive',
      {
        ...common,
        classification: 'task-run',
        requestedActions: ['send-message'],
        inputSummary: 'Input',
        steps: [{ action: 'Send', observation: 'Sent' }],
        outputSummary: 'Sent',
        checks: ['Sent'],
      },
      /requires separate operator confirmation/,
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
