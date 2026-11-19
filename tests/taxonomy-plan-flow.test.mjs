import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import YAML from 'yaml';

const project = new URL('..', import.meta.url).pathname;
function content(args, options = {}) {
  return execFileSync('npm', ['run', '--silent', 'content', '--', ...args], {
    cwd: project,
    encoding: 'utf8',
    ...options,
  });
}

const catalog = {
  categories: [
    { name: 'Writing', subcategories: ['Writing'] },
    { name: 'Education', subcategories: ['Study'] },
  ],
  records: [
    {
      source_record_id: 'p1-row-2',
      source: { sheet: 'Taxonomy', row: 2 },
      phase: 'P1',
      category: 'Writing',
      subcategory: 'Writing',
      scenario: { en: 'article writing', 'zh-CN': '文章写作' },
      title_candidates: [{ variant: 1, en: 'Write articles with AI', 'zh-CN': '用 AI 写文章' }],
      recommended_count: 12,
      publication_status: 'candidate',
      import_assessment: { status: 'PENDING' },
    },
    {
      source_record_id: 'p1-row-3',
      source: { sheet: 'Taxonomy', row: 3 },
      phase: 'P1',
      category: 'Education',
      subcategory: 'Study',
      scenario: { en: 'study notes', 'zh-CN': '学习笔记' },
      title_candidates: [{ variant: 1, en: 'Turn material into study notes', 'zh-CN': '把材料整理成学习笔记' }],
      recommended_count: 7,
      publication_status: 'candidate',
      import_assessment: { status: 'PENDING' },
    },
  ],
};

test('operator can review a source-preserving launch proposal without approving content', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-plan-'));
  try {
    const catalogFile = join(work, 'catalog.json');
    const selectionFile = join(work, 'selection.json');
    const output = join(work, 'launch-proposal.yml');
    writeFileSync(catalogFile, JSON.stringify(catalog));
    writeFileSync(
      selectionFile,
      JSON.stringify({
        candidates: [
          { sourceRecordId: 'p1-row-2', rationale: 'Clear input and editable output.', riskDisposition: 'general' },
          {
            sourceRecordId: 'p1-row-3',
            rationale: 'Can verify against supplied material.',
            riskDisposition: 'education',
          },
        ],
      }),
    );

    const result = JSON.parse(
      content(['plan', 'propose', '--catalog', catalogFile, '--input', selectionFile, '--output', output]),
    );
    assert.equal(result.status, 'proposed');
    const proposal = YAML.parse(readFileSync(output, 'utf8'));
    assert.equal(proposal.approved, false);
    assert.equal(proposal.candidates.length, 2);
    assert.deepEqual(proposal.candidates[0].source, catalog.records[0].source);
    assert.deepEqual(proposal.candidates[0].titleCandidates, catalog.records[0].title_candidates);
    assert.equal(proposal.candidates[0].toolResearchStatus, 'pending');
    assert.equal('importAssessment' in proposal.candidates[0], false);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('statistics reports every primary category and prioritizes current work', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-statistics-'));
  try {
    const catalogFile = join(work, 'catalog.json');
    const proposalFile = join(work, 'proposal.yml');
    const scenarios = join(work, 'scenarios');
    writeFileSync(catalogFile, JSON.stringify(catalog));
    writeFileSync(
      proposalFile,
      YAML.stringify({ candidates: [{ sourceRecordId: 'p1-row-3' }, { sourceRecordId: 'p1-row-2' }] }),
    );
    for (const [id, sourceRecordId, category, secondary, status] of [
      ['article-writing', 'p1-row-2', 'Writing', 'Writing', 'published'],
      ['study-notes', 'p1-row-3', 'Education', 'Study', 'candidate'],
    ]) {
      const directory = join(scenarios, id);
      mkdirSync(directory, { recursive: true });
      writeFileSync(
        join(directory, '_shared.yml'),
        YAML.stringify({
          id,
          sourceRecordId,
          category: { primary: category, secondary },
          toolIds: ['example-tool'],
          workflow: { status, revision: 1 },
        }),
      );
    }

    const result = JSON.parse(
      content([
        'plan',
        'statistics',
        '--catalog',
        catalogFile,
        '--proposal',
        proposalFile,
        '--scenario-root',
        scenarios,
      ]),
    );
    assert.deepEqual(result.totals, { primaryCategories: 2, completed: 1, unfinished: 1 });
    assert.deepEqual(result.categories[0], {
      primaryCategory: 'Writing',
      completed: 1,
      unfinished: 0,
      nextCandidate: null,
    });
    assert.equal(result.categories[1].nextCandidate.sourceRecordId, 'p1-row-3');
    assert.equal(result.categories[1].nextCandidate.selection, 'in-progress');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('status dashboard recommends the first unwritten Scenario from every primary category', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-status-'));
  try {
    const catalogFile = join(work, 'catalog.json');
    const scenarios = join(work, 'scenarios');
    const tools = join(work, 'tools');
    const statusCatalog = {
      ...catalog,
      records: [
        ...catalog.records,
        {
          ...catalog.records[0],
          source_record_id: 'p1-row-4',
          source: { sheet: 'Taxonomy', row: 4 },
          scenario: { en: 'rewrite text', 'zh-CN': '改写文本' },
          title_candidates: [{ variant: 1, en: 'Rewrite text with AI', 'zh-CN': '用 AI 改写文本' }],
        },
        {
          ...catalog.records[1],
          source_record_id: 'p1-row-5',
          source: { sheet: 'Taxonomy', row: 5 },
          scenario: { en: 'exam review', 'zh-CN': '考试复习' },
          title_candidates: [{ variant: 1, en: 'Review for an exam with AI', 'zh-CN': '用 AI 复习考试' }],
        },
      ],
    };
    writeFileSync(catalogFile, JSON.stringify(statusCatalog));
    for (const [id, sourceRecordId, category, secondary, status, title] of [
      ['article-writing', 'p1-row-2', 'Writing', 'Writing', 'published', 'Article writing guide'],
      ['study-notes', 'p1-row-3', 'Education', 'Study', 'candidate', 'Study notes guide'],
    ]) {
      const directory = join(scenarios, id);
      mkdirSync(directory, { recursive: true });
      writeFileSync(
        join(directory, '_shared.yml'),
        YAML.stringify({
          id,
          sourceRecordId,
          category: { primary: category, secondary },
          toolIds: ['tool'],
          workflow: { status, revision: 1 },
        }),
      );
      writeFileSync(join(directory, 'en.yml'), YAML.stringify({ title }));
    }
    for (const [id, category, status, name] of [
      ['published-tool', 'Writing', 'published', 'Published Tool'],
      ['preview-tool', 'Education', 'candidate', 'Preview Tool'],
      ['approved-tool', 'Education', 'approved', 'Approved Tool'],
    ]) {
      const directory = join(tools, id);
      mkdirSync(directory, { recursive: true });
      writeFileSync(
        join(directory, '_shared.yml'),
        YAML.stringify({
          id,
          website: 'https://example.com',
          category,
          factGroups: [{ id: 'features' }],
          facts: [
            {
              id: 'capability',
              groupId: 'features',
              key: 'Capability',
              value: 'Supports the example task.',
              source: 'https://example.com/docs',
              sourceTitle: 'Docs',
              verifiedAt: '2026-09-12',
            },
          ],
          pricingPlans: [],
          workflow: { status, revision: 1 },
        }),
      );
      writeFileSync(join(directory, 'en.yml'), YAML.stringify({ name }));
    }

    const result = JSON.parse(
      content(['plan', 'status', '--catalog', catalogFile, '--scenario-root', scenarios, '--tool-root', tools]),
    );
    assert.deepEqual(result.scenarios.summary, {
      total: 2,
      published: 1,
      localPreview: 1,
      unpublished: 0,
      workflow: { candidate: 1, approved: 0, rejected: 0, published: 1 },
    });
    assert.equal(result.tools.summary.published, 1);
    assert.equal(result.tools.summary.localPreview, 1);
    assert.equal(result.tools.summary.unpublished, 1);
    assert.deepEqual(result.candidatePool, { total: 4, completed: 1, unfinished: 3 });
    assert.deepEqual(
      result.nextRound.map(({ sourceRecordId, category, selection }) => ({ sourceRecordId, category, selection })),
      [
        {
          sourceRecordId: 'p1-row-4',
          category: 'Writing',
          selection: 'first-unwritten-per-primary-category',
        },
        {
          sourceRecordId: 'p1-row-5',
          category: 'Education',
          selection: 'first-unwritten-per-primary-category',
        },
      ],
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('category move requires the exact impact-preview confirmation token', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-taxonomy-'));
  try {
    const catalogFile = join(work, 'catalog.json');
    const changeFile = join(work, 'change.json');
    const output = join(work, 'overlays');
    writeFileSync(catalogFile, JSON.stringify(catalog));
    writeFileSync(
      changeFile,
      JSON.stringify({
        operation: 'move-scenario',
        sourceRecordId: 'p1-row-2',
        toCategory: 'Education',
        toSubcategory: 'Study',
      }),
    );
    const impact = JSON.parse(content(['taxonomy', 'impact', '--catalog', catalogFile, '--input', changeFile]));
    assert.deepEqual(impact.affectedSourceRecordIds, ['p1-row-2']);
    assert.match(impact.confirmationToken, /^[a-f0-9]{12}$/);
    assert.throws(() =>
      content(
        [
          'taxonomy',
          'apply',
          '--catalog',
          catalogFile,
          '--input',
          changeFile,
          '--output',
          output,
          '--confirm-token',
          'wrong',
        ],
        { stdio: 'pipe' },
      ),
    );
    content([
      'taxonomy',
      'apply',
      '--catalog',
      catalogFile,
      '--input',
      changeFile,
      '--output',
      output,
      '--confirm-token',
      impact.confirmationToken,
    ]);
    const overlay = YAML.parse(readFileSync(join(output, 'p1-row-2.yml'), 'utf8'));
    assert.equal(overlay.status, 'candidate');
    assert.deepEqual(overlay.from, { category: 'Writing', subcategory: 'Writing' });
    assert.deepEqual(overlay.to, { category: 'Education', subcategory: 'Study' });
    assert.equal(JSON.parse(readFileSync(catalogFile, 'utf8')).records[0].category, 'Writing');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('merge and delete show every affected source record before creating an overlay', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-taxonomy-impact-'));
  try {
    const catalogFile = join(work, 'catalog.json');
    writeFileSync(catalogFile, JSON.stringify(catalog));
    const mergeFile = join(work, 'merge.json');
    writeFileSync(
      mergeFile,
      JSON.stringify({
        operation: 'merge-scenarios',
        sourceRecordIds: ['p1-row-2', 'p1-row-3'],
        targetSourceRecordId: 'p1-row-2',
        rationale: 'Operator determined both records describe the same task.',
      }),
    );
    const merge = JSON.parse(content(['taxonomy', 'impact', '--catalog', catalogFile, '--input', mergeFile]));
    assert.deepEqual(merge.affectedSourceRecordIds, ['p1-row-2', 'p1-row-3']);

    const deleteFile = join(work, 'delete.json');
    writeFileSync(
      deleteFile,
      JSON.stringify({
        operation: 'delete-scenario',
        sourceRecordId: 'p1-row-3',
        rationale: 'Operator confirmed this candidate is outside the intended taxonomy.',
      }),
    );
    const removal = JSON.parse(content(['taxonomy', 'impact', '--catalog', catalogFile, '--input', deleteFile]));
    assert.deepEqual(removal.affectedSourceRecordIds, ['p1-row-3']);
    assert.equal(removal.records[0].scenario.en, 'study notes');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
