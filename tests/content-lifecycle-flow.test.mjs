import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import YAML from 'yaml';
import { structuredScenarioLocale } from './fixtures/structured-scenario.mjs';

const project = new URL('..', import.meta.url).pathname;
function content(args) {
  return execFileSync('npm', ['run', '--silent', 'content', '--', ...args], { cwd: project, encoding: 'utf8' });
}
function json(work, name, value) {
  const path = join(work, `${name}.json`);
  writeFileSync(path, JSON.stringify(value));
  return path;
}

function fixtures(work) {
  const toolRoot = join(work, 'tools');
  const scenarioRoot = join(work, 'scenarios');
  execFileSync('mkdir', ['-p', join(toolRoot, 'tool-one'), join(scenarioRoot, 'meeting-actions')]);
  const review = {
    revision: 1,
    seo: { status: 'index', rationale: 'Useful.' },
    independentValue: 'Useful.',
    approvedAt: '2026-09-12T00:00:00.000Z',
  };
  writeFileSync(
    join(toolRoot, 'tool-one/_shared.yml'),
    YAML.stringify({
      id: 'tool-one',
      website: 'https://tool.example',
      category: 'Research',
      factGroups: [{ id: 'features' }],
      facts: [
        {
          id: 'export',
          groupId: 'features',
          key: 'export',
          value: 'CSV',
          source: 'https://tool.example/docs/export',
          sourceTitle: 'Export docs',
          verifiedAt: '2026-09-10',
        },
      ],
      pricingPlans: [],
      editorialNotes: [{ id: 'note-one', text: 'Keep wording factual.', author: 'operator' }],
      workflow: { status: 'published', revision: 1 },
      review,
      publishedAt: '2026-09-12T00:00:00.000Z',
    }),
  );
  writeFileSync(
    join(toolRoot, 'tool-one/en.yml'),
    YAML.stringify({
      locale: 'en',
      name: 'Tool One',
      slug: 'tool-one',
      summary: 'Exports task data.',
      factGroups: [{ id: 'features', label: 'Features' }],
      factLabels: [{ id: 'export', label: 'Export' }],
      faq: [{ id: 'export', question: 'What can Tool One export?', factIds: ['export'] }],
    }),
  );
  writeFileSync(
    join(scenarioRoot, 'meeting-actions/_shared.yml'),
    YAML.stringify({
      id: 'meeting-actions',
      category: { primary: 'Work', secondary: 'Meetings' },
      toolIds: ['tool-one'],
      workflow: { status: 'published', revision: 1 },
      review,
      publishedAt: '2026-09-12T00:00:00.000Z',
    }),
  );
  writeFileSync(
    join(scenarioRoot, 'meeting-actions/en.yml'),
    YAML.stringify(
      structuredScenarioLocale({
        title: 'Create meeting actions',
        slug: 'meeting-actions',
        summary: 'A task workflow.',
        toolIds: ['tool-one'],
        trial: {
          evidence: 'operator-submitted',
          testedAt: '2026-09-12',
          inputSummary: 'Notes',
          outputSummary: 'Actions',
          checks: ['Checked'],
        },
        primaryApproach: {
          toolIds: ['tool-one'],
          steps: ['Keep this operator-written step unchanged.'],
          resultChecks: ['Check actions'],
          trial: {
            evidence: 'operator-submitted',
            testedAt: '2026-09-12',
            inputSummary: 'Notes',
            outputSummary: 'Actions',
            checks: ['Checked'],
          },
        },
        blocks: [
          {
            id: 'guide',
            type: 'Steps',
            items: [{ heading: 'Draft', body: 'Keep this operator-written step unchanged.' }],
          },
        ],
      }),
    ),
  );
  return { toolRoot, scenarioRoot };
}

test('published Tool facts use the normal in-place revision and approval flow', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-tool-revise-'));
  try {
    const { toolRoot, scenarioRoot } = fixtures(work);
    const revision = json(work, 'revision', {
      shared: {
        facts: [
          {
            id: 'export',
            groupId: 'features',
            key: 'export',
            value: 'CSV and JSON',
            source: 'https://tool.example/docs/export-v2',
            sourceTitle: 'Export docs v2',
            verifiedAt: '2026-09-12',
          },
        ],
      },
    });
    const candidate = JSON.parse(
      content(['tool', 'revise', '--id', 'tool-one', '--input', revision, '--content-root', toolRoot]),
    );
    assert.equal(candidate.revision, 2);
    assert.equal(candidate.status, 'candidate');
    const saved = YAML.parse(readFileSync(join(toolRoot, 'tool-one/_shared.yml'), 'utf8'));
    assert.equal(saved.facts[0].value, 'CSV and JSON');
    assert.equal(saved.review, undefined);
    assert.equal(saved.publishedAt, undefined);
    assert.equal(
      YAML.parse(readFileSync(join(scenarioRoot, 'meeting-actions/en.yml'), 'utf8')).primaryApproach.steps[0],
      'Keep this operator-written step unchanged.',
    );

    const approval = json(work, 'approval', {
      revision: 2,
      seo: { status: 'index', rationale: 'Still a useful product profile.' },
      independentValue: 'Updated official export facts.',
    });
    content(['tool', 'approve', '--id', 'tool-one', '--input', approval, '--content-root', toolRoot]);
    content(['tool', 'publish', '--id', 'tool-one', '--revision', '2', '--content-root', toolRoot]);
    assert.equal(YAML.parse(readFileSync(join(toolRoot, 'tool-one/_shared.yml'), 'utf8')).workflow.status, 'published');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('invalid Tool fact revisions fail atomically', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-tool-revise-invalid-'));
  try {
    const { toolRoot } = fixtures(work);
    const attempt = (name, facts, expected) =>
      assert.throws(
        () =>
          content([
            'tool',
            'revise',
            '--id',
            'tool-one',
            '--input',
            json(work, name, { shared: { facts } }),
            '--content-root',
            toolRoot,
          ]),
        expected,
      );
    attempt(
      'bad-source',
      [
        {
          id: 'export',
          groupId: 'features',
          key: 'export',
          value: 'JSON',
          source: 'not-a-url',
          sourceTitle: 'Claim',
          verifiedAt: '2026-09-12',
        },
      ],
      /source/,
    );
    attempt(
      'future',
      [
        {
          id: 'export',
          groupId: 'features',
          key: 'export',
          value: 'JSON',
          source: 'https://tool.example/docs',
          sourceTitle: 'Docs',
          verifiedAt: '2999-01-01',
        },
      ],
      /future/,
    );
    attempt(
      'break-faq',
      [
        {
          id: 'replacement',
          groupId: 'features',
          key: 'replacement',
          value: 'JSON',
          source: 'https://tool.example/docs',
          sourceTitle: 'Docs',
          verifiedAt: '2026-09-12',
        },
      ],
      /FAQ.*references unknown fact ID.*export/s,
    );
    const unchanged = YAML.parse(readFileSync(join(toolRoot, 'tool-one/_shared.yml'), 'utf8'));
    assert.equal(unchanged.workflow.status, 'published');
    assert.equal(unchanged.workflow.revision, 1);
    assert.equal(unchanged.facts[0].value, 'CSV');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
