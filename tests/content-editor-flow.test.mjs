import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const project = new URL('..', import.meta.url).pathname;

function content(args) {
  return execFileSync('npm', ['run', '--silent', 'content', '--', ...args], {
    cwd: project,
    encoding: 'utf8',
  });
}

function writeJson(path, value) {
  writeFileSync(path, JSON.stringify(value));
  return path;
}

function toolInput() {
  return {
    locale: 'en',
    website: 'https://editor.example',
    category: 'Research',
    name: 'Editor Tool',
    slug: 'editor-tool',
    summary: 'Turns permitted notes into a reviewable draft.',
    factGroups: [{ id: 'features', label: 'Features' }],
    facts: [
      {
        id: 'drafting',
        groupId: 'features',
        key: 'drafting',
        value: 'Creates a reviewable draft.',
        source: 'https://editor.example/docs',
        sourceTitle: 'Editor Tool documentation',
        verifiedAt: '2026-09-14',
      },
    ],
    factLabels: [{ id: 'drafting', label: 'Drafting' }],
    faq: [{ id: 'drafting', question: 'What does Editor Tool create?', factIds: ['drafting'] }],
    pricingPlans: [],
    relations: { alternatives: { strategy: 'co-occurrence', explicitToolIds: [], pinnedToolIds: [], limit: 4 } },
  };
}

function scenarioInput(toolId) {
  return {
    locale: 'en',
    format: 'structured',
    title: 'Turn meeting notes into checked actions',
    slug: 'checked-meeting-actions',
    summary: 'A structured workflow for converting notes into reviewed actions.',
    seo: {
      description: 'Create and review action items from meeting notes.',
    },
    hero: {
      eyebrow: 'Meeting workflow',
      title: [
        {
          parts: [{ text: 'Turn meeting notes into ' }, { text: 'checked actions', highlight: true }],
        },
      ],
      summary: 'Choose a tool, make the draft and verify every action.',
      cta: { label: 'Start with the steps', target: '#steps' },
    },
    category: { primary: 'Productivity', secondary: 'Meetings' },
    toolIds: [toolId],
    audience: 'Teams reviewing their own meeting notes.',
    inputPreparation: ['Prepare notes you are allowed to process.'],
    primaryApproach: {
      toolIds: [toolId],
      steps: ['Create a draft.', 'Review every action.'],
      resultChecks: ['Every action maps to the notes.'],
      trial: {
        evidence: 'synthetic-test',
        testedAt: '2026-09-14',
        inputSummary: 'Test notes.',
        outputSummary: 'A test action list.',
        checks: ['Compared against the test notes.'],
        note: 'Test workflow only.',
      },
    },
    alternatives: [],
    limitations: ['Review before sharing.'],
    layout: 'guide',
    recommendations: [
      {
        toolId,
        choiceReason: 'Keeps the draft easy to review.',
        applicability: 'Teams with prepared notes.',
        limitation: 'Requires human verification.',
        workflowRole: 'Draft the action list.',
        startingCheck: 'Confirm the notes are complete.',
        comparisonValues: {},
      },
    ],
    blocks: [
      {
        id: 'steps',
        type: 'Steps',
        title: 'Make the first draft',
        navLabel: 'Steps',
        variant: 'numbered',
        items: [{ heading: 'Draft', body: 'Turn notes into actions.' }],
      },
      {
        id: 'questions',
        type: 'FAQ',
        title: 'Questions',
        navLabel: 'FAQ',
        variant: 'expanded',
        items: [{ question: 'Should I review the result?', answer: 'Yes, compare it with the notes.' }],
      },
      {
        id: 'related-tools',
        type: 'RelatedTools',
        title: 'Related tools',
        variant: 'cards',
        strategy: 'scenario-tools',
        pinnedToolIds: [toolId],
        limit: 1,
      },
    ],
  };
}

test('operator creates and revises structured content before rendering it on formal routes', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-editor-flow-'));
  const toolRoot = join(work, 'tools');
  const scenarioRoot = join(work, 'scenarios');
  try {
    const createToolInput = writeJson(join(work, 'tool.json'), toolInput());
    const checkedTool = JSON.parse(
      content(['tool', 'create', '--input', createToolInput, '--content-root', toolRoot, '--dry-run']),
    );
    assert.equal(checkedTool.saved, false);
    assert.equal(checkedTool.validation.schema, 'valid');
    assert.equal(checkedTool.route, '/tools/research/editor-tool/');
    assert.equal(existsSync(join(toolRoot, checkedTool.id)), false);

    const createdTool = JSON.parse(content(['tool', 'create', '--input', createToolInput, '--content-root', toolRoot]));
    assert.equal(createdTool.saved, true);
    assert.ok(createdTool.diff.some((change) => change.field === 'locale.faq'));

    const faqInput = writeJson(join(work, 'faq.json'), {
      locale: {
        faq: [
          { id: 'drafting', question: 'What does Editor Tool create?', factIds: ['drafting'] },
          {
            id: 'review',
            question: 'Can I review the draft?',
            answer: 'Yes. Compare every action with the source notes.',
          },
        ],
      },
    });
    const checkedFaq = JSON.parse(
      content(['tool', 'revise', '--id', createdTool.id, '--input', faqInput, '--content-root', toolRoot, '--dry-run']),
    );
    assert.equal(checkedFaq.saved, false);
    assert.equal(checkedFaq.revision, 2);
    const revisedTool = JSON.parse(
      content(['tool', 'revise', '--id', createdTool.id, '--input', faqInput, '--content-root', toolRoot]),
    );
    assert.equal(revisedTool.saved, true);
    assert.ok(revisedTool.diff.some((change) => change.field === 'locale.faq'));

    const createScenarioInput = writeJson(join(work, 'scenario.json'), scenarioInput(createdTool.id));
    const checkedScenario = JSON.parse(
      content([
        'scenario',
        'create',
        '--input',
        createScenarioInput,
        '--scenario-root',
        scenarioRoot,
        '--content-root',
        toolRoot,
        '--dry-run',
      ]),
    );
    assert.equal(checkedScenario.saved, false);
    assert.equal(checkedScenario.route, '/scenarios/productivity/checked-meeting-actions/');
    assert.ok(checkedScenario.validation.publicationGaps.includes('approved-cover'));
    assert.equal(existsSync(join(scenarioRoot, checkedScenario.id)), false);

    const createdScenario = JSON.parse(
      content([
        'scenario',
        'create',
        '--input',
        createScenarioInput,
        '--scenario-root',
        scenarioRoot,
        '--content-root',
        toolRoot,
      ]),
    );
    assert.equal(createdScenario.saved, true);
    assert.ok(createdScenario.diff.some((change) => change.field === 'locale.blocks'));

    const revisedBlocks = scenarioInput(createdTool.id)
      .blocks.toReversed()
      .map((block) => (block.id === 'questions' ? { ...block, navLabel: 'Common questions', variant: 'flat' } : block));
    const reviseScenarioInput = writeJson(join(work, 'scenario-revise.json'), {
      shared: { category: { primary: 'Productivity', secondary: 'Meeting notes' }, toolIds: [createdTool.id] },
      locale: { blocks: revisedBlocks },
    });
    const revisedScenario = JSON.parse(
      content([
        'scenario',
        'revise',
        '--id',
        createdScenario.id,
        '--input',
        reviseScenarioInput,
        '--scenario-root',
        scenarioRoot,
        '--content-root',
        toolRoot,
      ]),
    );
    assert.equal(revisedScenario.saved, true);
    assert.ok(revisedScenario.diff.some((change) => change.field === 'shared.category'));
    assert.ok(revisedScenario.diff.some((change) => change.field === 'locale.blocks'));

    const output = join(work, 'site');
    const rendered = JSON.parse(
      content([
        'scenario',
        'render',
        '--id',
        createdScenario.id,
        '--output',
        output,
        '--scenario-root',
        scenarioRoot,
        '--content-root',
        toolRoot,
      ]),
    );
    assert.equal(rendered.route, '/scenarios/productivity/checked-meeting-actions/');
    assert.equal(rendered.output, join(output, 'scenarios/productivity/checked-meeting-actions/index.html'));
    const scenarioHtml = readFileSync(rendered.output, 'utf8');
    assert.match(scenarioHtml, /Turn meeting notes into/);
    assert.match(scenarioHtml, /Common questions/);
    assert.ok(scenarioHtml.indexOf('Common questions') < scenarioHtml.indexOf('Make the first draft'));

    const toolOutput = join(work, 'tool-site');
    const renderedTool = JSON.parse(
      content([
        'tool',
        'render',
        '--id',
        createdTool.id,
        '--output',
        toolOutput,
        '--content-root',
        toolRoot,
        '--scenario-root',
        scenarioRoot,
      ]),
    );
    assert.equal(renderedTool.route, '/tools/research/editor-tool/');
    assert.match(readFileSync(renderedTool.output, 'utf8'), /Can I review the draft\?/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('dry-run rejects unsafe or broken scenario edits without changing content', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-editor-invalid-'));
  const toolRoot = join(work, 'tools');
  const scenarioRoot = join(work, 'scenarios');
  try {
    const tool = JSON.parse(
      content([
        'tool',
        'create',
        '--input',
        writeJson(join(work, 'tool.json'), toolInput()),
        '--content-root',
        toolRoot,
      ]),
    );
    const secondToolInput = {
      ...toolInput(),
      website: 'https://second-editor.example',
      category: 'Research',
      name: 'Second Editor',
      slug: 'second-editor',
    };
    const secondTool = JSON.parse(
      content([
        'tool',
        'create',
        '--input',
        writeJson(join(work, 'second-tool.json'), secondToolInput),
        '--content-root',
        toolRoot,
      ]),
    );
    const brokenRelationInput = {
      ...toolInput(),
      website: 'https://broken-relation.example',
      category: 'Research',
      name: 'Broken Relation',
      slug: 'broken-relation',
      relations: {
        alternatives: { strategy: 'explicit', explicitToolIds: ['missing-tool'], pinnedToolIds: [], limit: 4 },
      },
    };
    assert.throws(
      () =>
        content([
          'tool',
          'create',
          '--input',
          writeJson(join(work, 'broken-relation.json'), brokenRelationInput),
          '--content-root',
          toolRoot,
          '--dry-run',
        ]),
      /references Alternative that is not display eligible: missing-tool/,
    );
    assert.equal(readdirSync(toolRoot).length, 2);
    const selfRelation = writeJson(join(work, 'self-relation.json'), {
      shared: {
        relations: { alternatives: { strategy: 'explicit', explicitToolIds: [tool.id], pinnedToolIds: [], limit: 4 } },
      },
    });
    assert.throws(
      () =>
        content(['tool', 'revise', '--id', tool.id, '--input', selfRelation, '--content-root', toolRoot, '--dry-run']),
      /cannot reference itself as an Alternative/,
    );
    const duplicateTool = {
      ...toolInput(),
      website: 'https://another-editor.example',
      category: 'Research',
      name: 'Another Editor',
      slug: 'editor-tool',
    };
    const duplicateToolInput = writeJson(join(work, 'duplicate-tool.json'), duplicateTool);
    assert.throws(
      () => content(['tool', 'create', '--input', duplicateToolInput, '--content-root', toolRoot, '--dry-run']),
      /Duplicate Tool slug "editor-tool"/,
    );
    assert.deepEqual(readdirSync(toolRoot).sort(), [tool.id, secondTool.id].sort());
    const toolLocalePath = join(toolRoot, tool.id, 'en.yml');
    const originalToolLocale = readFileSync(toolLocalePath, 'utf8');
    const invalidFaq = writeJson(join(work, 'invalid-faq.json'), {
      locale: { faq: [{ id: 'broken', question: 'Broken?', factIds: ['missing-fact'] }] },
    });
    assert.throws(
      () =>
        content(['tool', 'revise', '--id', tool.id, '--input', invalidFaq, '--content-root', toolRoot, '--dry-run']),
      /references unknown fact ID.*missing-fact/s,
    );
    assert.equal(readFileSync(toolLocalePath, 'utf8'), originalToolLocale);
    const unsafeTool = writeJson(join(work, 'unsafe-tool.json'), { locale: { clientCode: 'alert(1)' } });
    assert.throws(
      () =>
        content(['tool', 'revise', '--id', tool.id, '--input', unsafeTool, '--content-root', toolRoot, '--dry-run']),
      /Unrecognized key|Invalid input/i,
    );
    assert.equal(readFileSync(toolLocalePath, 'utf8'), originalToolLocale);
    const base = scenarioInput(tool.id);
    const cases = [
      ['locale', { ...base, locale: 'zh-CN' }, /locale.*en|expected.*en/i],
      [
        'missing-tool',
        {
          ...base,
          toolIds: ['missing-tool'],
          primaryApproach: { ...base.primaryApproach, toolIds: ['missing-tool'] },
          recommendations: [{ ...base.recommendations[0], toolId: 'missing-tool' }],
        },
        /missing Tool|Unknown tool/i,
      ],
      [
        'alternative-outside-shared',
        {
          ...base,
          alternatives: [
            {
              toolId: secondTool.id,
              bestFor: 'A second path.',
              differences: 'A different workflow.',
              switchWhen: 'The first path does not fit.',
            },
          ],
        },
        /alternatives references Tool outside shared\.toolIds/,
      ],
      ['duplicate-block', { ...base, blocks: [...base.blocks, base.blocks[0]] }, /Duplicate block id/],
      [
        'unknown-variant',
        {
          ...base,
          blocks: base.blocks.map((block) => (block.id === 'steps' ? { ...block, variant: 'carousel' } : block)),
        },
        /Invalid option/,
      ],
      [
        'unsafe-html',
        {
          ...base,
          blocks: [{ id: 'unsafe', type: 'RichText', markdown: '<script>alert(1)</script>' }, ...base.blocks],
        },
        /does not accept HTML/,
      ],
    ];
    for (const [name, value, expected] of cases) {
      const input = writeJson(join(work, `${name}.json`), value);
      assert.throws(
        () =>
          content([
            'scenario',
            'create',
            '--input',
            input,
            '--scenario-root',
            scenarioRoot,
            '--content-root',
            toolRoot,
            '--dry-run',
          ]),
        expected,
      );
      assert.equal(existsSync(join(scenarioRoot, base.slug)), false);
    }

    const created = JSON.parse(
      content([
        'scenario',
        'create',
        '--input',
        writeJson(join(work, 'valid-scenario.json'), base),
        '--scenario-root',
        scenarioRoot,
        '--content-root',
        toolRoot,
      ]),
    );
    const localePath = join(scenarioRoot, created.id, 'en.yml');
    const originalLocale = readFileSync(localePath, 'utf8');
    const wrongLocale = writeJson(join(work, 'wrong-revise-locale.json'), {
      locale: { locale: 'zh-CN', summary: 'Must not be saved.' },
    });
    assert.throws(
      () =>
        content([
          'scenario',
          'revise',
          '--id',
          created.id,
          '--input',
          wrongLocale,
          '--scenario-root',
          scenarioRoot,
          '--content-root',
          toolRoot,
          '--dry-run',
        ]),
      /locale.*en|expected.*en/i,
    );
    assert.equal(readFileSync(localePath, 'utf8'), originalLocale);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('repository metadata files do not participate in content identity or reference validation', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-editor-metadata-'));
  const toolRoot = join(work, 'tools');
  const scenarioRoot = join(work, 'scenarios');
  try {
    execFileSync('mkdir', ['-p', toolRoot, scenarioRoot]);
    writeFileSync(join(toolRoot, '.gitkeep'), '');
    writeFileSync(join(scenarioRoot, '.gitkeep'), '');
    const tool = JSON.parse(
      content([
        'tool',
        'create',
        '--input',
        writeJson(join(work, 'tool.json'), toolInput()),
        '--content-root',
        toolRoot,
      ]),
    );
    const scenario = JSON.parse(
      content([
        'scenario',
        'create',
        '--input',
        writeJson(join(work, 'scenario.json'), scenarioInput(tool.id)),
        '--scenario-root',
        scenarioRoot,
        '--content-root',
        toolRoot,
        '--dry-run',
      ]),
    );
    assert.equal(scenario.saved, false);
    assert.equal(scenario.validation.references, 'valid');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
