import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { structuredScenarioLocale } from './fixtures/structured-scenario.mjs';

const project = new URL('..', import.meta.url).pathname;
function content(args) {
  return execFileSync('npm', ['run', '--silent', 'content', '--', ...args], { cwd: project, encoding: 'utf8' });
}

function createTool(work, contentRoot, key, website) {
  const input = join(work, `${key}.json`);
  writeFileSync(
    input,
    JSON.stringify({
      website,
      category: 'Research',
      name: key,
      summary: `${key} summary.`,
      facts: [
        {
          key: 'platform',
          value: 'Web',
          source: `${website}/docs`,
          sourceTitle: `${key} docs`,
          verifiedAt: '2026-09-12',
        },
      ],
      pricingPlans: [],
    }),
  );
  return JSON.parse(content(['tool', 'create', '--input', input, '--content-root', contentRoot])).id;
}

test('operator can create and render a structured scenario with two referenced tools on its formal route', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-scenario-'));
  const toolRoot = join(work, 'tools');
  const scenarioRoot = join(work, 'scenarios');
  const previewRoot = join(work, 'preview');
  try {
    const first = createTool(work, toolRoot, 'First Tool', 'https://first.example');
    const second = createTool(work, toolRoot, 'Second Tool', 'https://second.example');
    const input = join(work, 'scenario.json');
    writeFileSync(
      input,
      JSON.stringify({
        locale: 'en',
        format: 'structured',
        title: 'Turn meeting notes into an action list',
        slug: 'meeting-notes-to-action-list',
        summary: 'A practical path from rough notes to checked actions.',
        seo: {
          description: 'A practical path from rough notes to checked actions.',
        },
        hero: {
          title: [
            {
              parts: [{ text: 'Turn meeting notes into an ' }, { text: 'action list', highlight: true }],
            },
          ],
          summary: 'Turn rough notes into an action list you can verify.',
          cta: { label: 'Get started', target: '#getting-started' },
        },
        category: { primary: 'Productivity', secondary: 'Meetings' },
        audience: 'People turning their own meeting notes into follow-up work.',
        toolIds: [first, second],
        inputPreparation: ['Use notes you are allowed to process.', 'Remove secrets and mark uncertain names.'],
        primaryApproach: {
          toolIds: [first],
          steps: [
            'Paste the notes with the meeting goal.',
            'Ask for decisions, owners, and due dates.',
            'Compare every action with the source notes.',
          ],
          resultChecks: ['No owner or deadline is invented.', 'Every action maps to a source note.'],
          trial: {
            evidence: 'operator-submitted',
            testedAt: '2026-09-12',
            inputSummary: 'Synthetic meeting notes with decisions and missing owners.',
            outputSummary: 'An editable action list with uncertainties marked.',
            checks: ['Compared all actions against the synthetic notes.'],
          },
        },
        alternatives: [
          {
            toolId: second,
            bestFor: 'People already using its workspace.',
            differences: 'A different editing and export workflow.',
            switchWhen: 'Workspace integration matters more than the primary flow.',
          },
        ],
        recommendations: [
          {
            toolId: first,
            choiceReason: 'Direct drafting workflow.',
            applicability: 'People with prepared notes.',
            limitation: 'Requires review.',
            workflowRole: 'Create the first draft.',
            startingCheck: 'Confirm the notes are complete.',
            comparisonValues: {},
          },
          {
            toolId: second,
            choiceReason: 'Fits an existing workspace.',
            applicability: 'Teams already using its workspace.',
            limitation: 'Requires review.',
            workflowRole: 'Keep the draft with project documents.',
            startingCheck: 'Confirm workspace access.',
            comparisonValues: {},
          },
        ],
        limitations: ['Human review is required before sharing actions.'],
        blocks: [
          {
            id: 'getting-started',
            type: 'Checklist',
            title: 'Before you start',
            navLabel: 'Start',
            items: ['Confirm the notes are complete.'],
          },
          {
            id: 'options',
            type: 'QuickPicks',
            title: 'Two starting points',
            items: [
              { toolId: first, label: 'Direct', reason: 'Create the first draft.' },
              { toolId: second, label: 'Workspace', reason: 'Keep work together.' },
            ],
          },
        ],
      }),
    );
    const scenario = JSON.parse(
      content(['scenario', 'create', '--input', input, '--scenario-root', scenarioRoot, '--content-root', toolRoot]),
    );
    assert.equal(scenario.status, 'candidate');
    assert.equal(scenario.locale, 'en');
    assert.equal(scenario.toolCount, 2);

    content([
      'scenario',
      'render',
      '--id',
      scenario.id,
      '--scenario-root',
      scenarioRoot,
      '--content-root',
      toolRoot,
      '--output',
      previewRoot,
    ]);
    const page = readFileSync(
      join(previewRoot, 'scenarios/productivity/meeting-notes-to-action-list/index.html'),
      'utf8',
    );
    assert.match(page, /Turn meeting notes into an action list/);
    assert.match(page, /Confirm the notes are complete/);
    assert.match(page, /First Tool/);
    assert.match(page, /Second Tool/);
    assert.match(page, /name="robots" content="noindex, follow"/);
    assert.equal(existsSync(join(previewRoot, 'scenarios/productivity/meeting-notes-to-action-list/index.html')), true);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('scenario validation accepts omitted trials and rejects unknown tools, blocks, and misleading counts', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-scenario-invalid-'));
  const toolRoot = join(work, 'tools');
  const scenarioRoot = join(work, 'scenarios');
  try {
    const tool = createTool(work, toolRoot, 'Only Tool', 'https://only.example');
    const base = {
      ...structuredScenarioLocale({
        title: 'Complete a checked task',
        slug: 'checked-task',
        summary: 'A complete scenario.',
        toolIds: [tool],
        trial: {
          evidence: 'operator-submitted',
          testedAt: '2026-09-12',
          inputSummary: 'Synthetic input.',
          outputSummary: 'Checked output.',
          checks: ['Checked output.'],
        },
      }),
      category: { primary: 'Productivity', secondary: 'Tasks' },
      toolIds: [tool],
    };
    const attempt = (name, value, expected) => {
      const file = join(work, `${name}.json`);
      writeFileSync(file, JSON.stringify(value));
      assert.throws(
        () =>
          content(['scenario', 'create', '--input', file, '--scenario-root', scenarioRoot, '--content-root', toolRoot]),
        expected,
      );
    };
    const noTrial = join(work, 'no-trial.json');
    writeFileSync(
      noTrial,
      JSON.stringify({
        ...base,
        slug: 'checked-task-without-trial',
        primaryApproach: { ...base.primaryApproach, trial: undefined },
      }),
    );
    const preflight = JSON.parse(
      content([
        'scenario',
        'create',
        '--input',
        noTrial,
        '--scenario-root',
        scenarioRoot,
        '--content-root',
        toolRoot,
        '--dry-run',
      ]),
    );
    assert.equal(preflight.saved, false);
    const createdWithoutTrial = JSON.parse(
      content(['scenario', 'create', '--input', noTrial, '--scenario-root', scenarioRoot, '--content-root', toolRoot]),
    );
    const reviewWithoutTrial = JSON.parse(
      content([
        'scenario',
        'review',
        '--id',
        createdWithoutTrial.id,
        '--scenario-root',
        scenarioRoot,
        '--content-root',
        toolRoot,
      ]),
    );
    assert.ok(!reviewWithoutTrial.gaps.some((gap) => gap.includes('trial')));
    attempt(
      'tool',
      { ...base, toolIds: ['missing-tool'], primaryApproach: { ...base.primaryApproach, toolIds: ['missing-tool'] } },
      /Unknown tool/,
    );
    attempt('block', { ...base, blocks: [{ id: 'mystery', type: 'UnknownBlock' }] }, /Invalid input/);
    attempt(
      'count',
      {
        ...base,
        title: 'Top 10 tools to complete a checked task',
        hero: {
          ...base.hero,
          title: [{ parts: [{ text: 'Top 10 tools to complete a checked task', highlight: true }] }],
        },
      },
      /title count 10 does not match 1 referenced tool/,
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('legacy synthetic test trials remain valid without becoming a publication requirement', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-synthetic-scenario-'));
  const toolRoot = join(work, 'tools');
  const scenarioRoot = join(work, 'scenarios');
  try {
    const tool = createTool(work, toolRoot, 'Test Tool', 'https://test.example');
    const input = join(work, 'scenario.json');
    writeFileSync(
      input,
      JSON.stringify({
        ...structuredScenarioLocale({
          title: 'Draft a test workflow',
          slug: 'draft-test-workflow',
          summary: 'A clearly marked synthetic test candidate.',
          toolIds: [tool],
          trial: {
            evidence: 'synthetic-test',
            testedAt: '2026-09-12',
            inputSummary: 'Synthetic test input.',
            outputSummary: 'Synthetic test output.',
            checks: ['Clearly labelled.'],
            note: 'Created solely to exercise the candidate-content pipeline.',
          },
        }),
        category: { primary: 'Testing', secondary: 'Synthetic' },
        toolIds: [tool],
      }),
    );
    const created = JSON.parse(
      content(['scenario', 'create', '--input', input, '--scenario-root', scenarioRoot, '--content-root', toolRoot]),
    );
    assert.equal(created.status, 'candidate');
    const review = JSON.parse(
      content(['scenario', 'review', '--id', created.id, '--scenario-root', scenarioRoot, '--content-root', toolRoot]),
    );
    assert.ok(!review.gaps.includes('synthetic-test-trial'));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
