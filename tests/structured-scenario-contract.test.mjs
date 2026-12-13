import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const project = new URL('..', import.meta.url).pathname;

test('the registered scenario contract accepts every supported block and rejects invalid page structure', () => {
  const source = String.raw`
    import { scenarioLocaleSchema } from './src/domain/scenario';
    const toolId = 'tool-one';
    const base = {
      locale: 'en', format: 'structured', title: 'Turn meeting notes into next steps.', slug: 'structured-scenario', summary: 'A focused summary.',
      seo: { description: 'A focused description for search.' },
      hero: {
        title: [
          { parts: [{ text: 'Turn ' }, { text: 'meeting notes', highlight: true }, { text: ' into ' }, { text: 'next steps.', emphasis: true }] },
        ],
        summary: 'Choose a workflow and produce a checked result.',
        cta: { label: 'See the example', target: '#example' },
      },
      audience: 'Teams', inputPreparation: ['Prepare notes.'],
      primaryApproach: { toolIds: [toolId], steps: ['Review notes.'], resultChecks: ['Check the result.'], trial: { evidence: 'operator-submitted', testedAt: '2026-09-14', inputSummary: 'Notes.', outputSummary: 'Actions.', checks: ['Checked.'] } },
      alternatives: [], limitations: ['Review before sharing.'],
      blocks: [
        { id: 'example', type: 'Example', title: 'Before and after', navLabel: 'Example', variant: 'before-after', inputLabel: 'Conversation', inputItems: [{ speaker: 'Maya', body: 'I can send the draft.' }], outputLabel: 'Follow-up', results: [{ type: 'Action item', body: 'Send the draft.', supplementary: 'Owner: Maya', status: 'pending', pending: 'Due date needs confirmation.' }], disclosure: 'Editorial example.' },
        { id: 'rich-text', type: 'RichText', title: 'Context', variant: 'prose', markdown: 'A **reviewed** workflow.' },
        { id: 'quick-picks', type: 'QuickPicks', title: 'Start here', items: [{ toolId, label: 'Direct', reason: 'Fits the task.' }] },
        { id: 'decision', type: 'DecisionGuide', title: 'Choose', choices: [{ condition: 'Need speed', recommendation: 'Start small.', toolIds: [toolId] }] },
        { id: 'steps', type: 'Steps', title: 'Steps', items: [{ heading: 'Review', body: 'Check every action.' }] },
        { id: 'workflow', type: 'Workflow', title: 'Workflow', stages: [{ heading: 'Capture', toolId, input: 'Notes', output: 'Draft', instruction: 'Review it.' }] },
        { id: 'comparison', type: 'ComparisonTable', title: 'Compare', toolIds: [toolId], dimensions: [{ label: 'Fit', values: { [toolId]: 'Direct' } }] },
        { id: 'tool-details', type: 'ToolDetails', title: 'Tool details', items: [{ toolId, summary: 'A focused option.', bestFor: 'Direct workflows.', limitations: ['Review required.'] }] },
        { id: 'checklist', type: 'Checklist', title: 'Check', items: ['Confirm the owner.'] },
        { id: 'faq', type: 'FAQ', title: 'FAQ', items: [{ question: 'Can I edit it?', answer: 'Yes.' }] },
        { id: 'related-scenarios', type: 'RelatedScenarios', title: 'Related scenarios', strategy: 'shared-tools', pinnedScenarioIds: ['another-scenario'] },
        { id: 'related-tools', type: 'RelatedTools', title: 'Related tools', strategy: 'scenario-tools', pinnedToolIds: [toolId] },
        { id: 'callout', type: 'Callout', title: 'Remember', tone: 'note', text: 'Review the result.' },
        { id: 'template', type: 'Template', title: 'Copy a template', navLabel: 'Template', body: 'Owner: [name]', helperText: 'Replace the placeholders.', copy: { label: 'Copy template', successMessage: 'Template copied.' }, checklist: { title: 'Before sharing', items: ['Confirm the owner.'] } },
      ],
    };
    scenarioLocaleSchema.parse(base);
    const expectFailure = (value, pattern) => {
      const result = scenarioLocaleSchema.safeParse(value);
      if (result.success || !pattern.test(result.error.message)) throw new Error('Expected validation failure: ' + pattern);
    };
    expectFailure({ ...base, hero: { ...base.hero, cta: { ...base.hero.cta, target: '#missing' } } }, /existing block/);
    expectFailure({ ...base, hero: { ...base.hero, title: [{ parts: [{ text: 'A different title', highlight: true }] }] } }, /concatenate to the Scenario title exactly/);
    expectFailure({ ...base, hero: { ...base.hero, title: [{ parts: [{ text: 'Turn meeting notes into next steps.' }] }] } }, /exactly one highlighted part/);
    expectFailure({ ...base, blocks: [...base.blocks, { id: 'example', type: 'Checklist', title: 'Duplicate', items: ['No'] }] }, /Duplicate block id/);
    expectFailure({ ...base, blocks: base.blocks.map((block) => block.id === 'steps' ? { ...block, variant: 'carousel' } : block) }, /Invalid option/);
    expectFailure({ ...base, blocks: base.blocks.map((block) => block.id === 'rich-text' ? { ...block, markdown: '<script>alert(1)</script>' } : block) }, /does not accept HTML/);
    expectFailure({ ...base, blocks: base.blocks.map((block) => block.id === 'example' ? { ...block, inputItems: [...block.inputItems, { body: 'A second line.' }] } : block) }, /one result for each input item/);
  `;
  execFileSync('node_modules/.bin/tsx', ['--eval', source], { cwd: project, stdio: 'pipe' });
});

test('the meeting example travels from content collection to the official route through the unified renderer', () => {
  const output = mkdtempSync(join(tmpdir(), 'aigotools-structured-route-'));
  try {
    execFileSync('node_modules/.bin/astro', ['build', '--outDir', output], {
      cwd: project,
      env: { ...process.env, CONTENT_PREVIEW: 'true' },
      stdio: 'pipe',
    });
    const page = readFileSync(join(output, 'scenarios/productivity/ai-meeting-notes/index.html'), 'utf8');
    assert.match(page, /data-structured-scenario-renderer/);
    assert.match(page, /data-structured-scenario-block="example"/);
    assert.match(page, /Maya/);
    assert.match(page, /Takvim tarihinin onaylanması gerekiyor/);
    assert.ok(page.indexOf('href="#example"') < page.indexOf('href="#choose"'));
    assert.ok(page.indexOf('href="#choose"') < page.indexOf('href="#compare"'));
    assert.doesNotMatch(page, /href="#optional-handoff"/);
    assert.doesNotMatch(page, /href="#consent"/);
    assert.doesNotMatch(page, /href="#sources"/);
    assert.match(page, /class="meeting-sources" id="sources"/);
    assert.match(page, /Yukarıdaki karşılaştırmayı desteklemek için kullanılan resmi ürün sayfaları/);
    assert.doesNotMatch(page, />Source <svg/);
    assert.match(page, /<a class="meeting-tool-detail"[^>]+href="\/tools\/[^"]+"/);
    assert.doesNotMatch(page, /data-tool-href=/);
    assert.ok(page.indexOf('class="meeting-sources"') < page.indexOf('class="meeting-related"'));

    const writingPage = readFileSync(join(output, 'scenarios/writing/ai-fiction-writing/index.html'), 'utf8');
    const relatedStart = writingPage.indexOf('class="meeting-related"');
    const relatedEnd = writingPage.indexOf('</section>', relatedStart);
    const relatedMarkup = writingPage.slice(relatedStart, relatedEnd);
    assert.match(relatedMarkup, /Yazı alanındaki diğer rehberler/);
    assert.equal([...relatedMarkup.matchAll(/topic-card-related/g)].length, 2);
    assert.equal([...relatedMarkup.matchAll(/data-card-shape="landscape"/g)].length, 2);
    const relatedHrefs = [...relatedMarkup.matchAll(/href="(\/scenarios\/[^"]+)"/g)].map((match) => match[1]);
    assert.equal(relatedHrefs.length, 2);
    assert.ok(relatedHrefs.every((href) => href.startsWith('/scenarios/writing/')));

    const financialPage = readFileSync(join(output, 'scenarios/business/ai-financial-analysis/index.html'), 'utf8');
    assert.match(financialPage, /<title>Finansal Analiz için Yapay Zekâ Araçları — VeriDostu<\/title>/);
    assert.match(financialPage, /class="scenario-title-highlight">Finansal Analiz<\/span>/);

    const homePage = readFileSync(join(output, 'index.html'), 'utf8');
    const financialCardStart = homePage.indexOf('data-guide="business-financial-analysis"');
    const financialCardEnd = homePage.indexOf('</article>', financialCardStart);
    const financialCard = homePage.slice(financialCardStart, financialCardEnd);
    assert.match(financialCard, /<h2>Finansal Analiz<\/h2>/);
    assert.match(financialCard, /class="topic-tool-marks"/);
    assert.match(financialCard, /aria-label="Julius AI"/);
    assert.match(financialCard, /data-pagefind-meta="title">Finansal Analiz için Yapay Zekâ Araçları<\/span>/);
    assert.doesNotMatch(financialCard, /8 tools compared/);

    const toolPage = readFileSync(join(output, 'tools/data/julius-ai/index.html'), 'utf8');
    const scenariosStart = toolPage.indexOf('class="profile-scenarios"');
    const scenariosEnd = toolPage.indexOf('</section>', scenariosStart);
    const scenariosMarkup = toolPage.slice(scenariosStart, scenariosEnd);
    assert.match(scenariosMarkup, /topic-card-masonry/);
    assert.match(scenariosMarkup, /<h3[^>]*>[^<]+<\/h3>/);
    assert.match(scenariosMarkup, /href="\/scenarios\//);
    assert.doesNotMatch(scenariosMarkup, /class="profile-scenario"/);
    const toolProfileSource = readFileSync(join(project, 'src/components/ToolProfile.astro'), 'utf8');
    assert.match(toolProfileSource, /\.profile-scenarios\s*\{\s*columns:\s*3;/);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});
