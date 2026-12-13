import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import puppeteer from 'puppeteer-core';
const project = new URL('..', import.meta.url).pathname;
const chromePath =
  process.env.CHROME_PATH ??
  (process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : '/usr/bin/google-chrome');
function content(args) {
  return execFileSync('npm', ['run', '--silent', 'content', '--', ...args], { cwd: project, encoding: 'utf8' });
}
function json(work, name, value) {
  const file = join(work, `${name}.json`);
  writeFileSync(file, JSON.stringify(value));
  return file;
}
function tool(work, root, name) {
  return JSON.parse(
    content([
      'tool',
      'create',
      '--input',
      json(work, name, {
        website: `https://${name.toLowerCase().replace(' ', '')}.example`,
        category: 'Research',
        name,
        summary: `${name} summary`,
        facts: [
          {
            key: 'platform',
            value: 'Web',
            source: `https://${name.toLowerCase().replace(' ', '')}.example/docs`,
            sourceTitle: 'Docs',
            verifiedAt: '2026-09-12',
          },
        ],
        pricingPlans: [],
      }),
      '--content-root',
      root,
    ]),
  ).id;
}
function base(first, second) {
  return {
    format: 'structured',
    title: 'Choose a meeting workflow',
    slug: 'choose-meeting-workflow',
    summary: 'Compare two practical paths.',
    seo: { description: 'Compare two practical meeting workflows.' },
    hero: {
      title: [{ parts: [{ text: 'Choose a meeting workflow', highlight: true }] }],
      summary: 'Compare two practical paths.',
      cta: { label: 'Start the guide', target: '#quick-picks' },
    },
    category: { primary: 'Work', secondary: 'Meetings' },
    toolIds: [...new Set([first, second])],
    audience: 'Teams with meeting notes.',
    inputPreparation: ['Use permitted notes.'],
    primaryApproach: {
      toolIds: [first],
      steps: ['Extract decisions and owners.'],
      resultChecks: ['Compare every item with the notes.'],
      trial: {
        evidence: 'operator-submitted',
        testedAt: '2026-09-12',
        inputSummary: 'Synthetic notes.',
        outputSummary: 'Checked actions.',
        checks: ['Checked every action.'],
      },
    },
    alternatives: [
      {
        toolId: second,
        bestFor: 'Existing workspace users.',
        differences: 'More integrated workflow.',
        switchWhen: 'Integration matters.',
      },
    ],
    limitations: ['Human review remains necessary.'],
  };
}

test('registered comparison and decision blocks render ordered tools and an actual table of contents', async () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-blocks-'));
  let server;
  let browser;
  try {
    const toolRoot = join(work, 'tools'),
      scenarioRoot = join(work, 'scenarios'),
      output = join(work, 'preview');
    const first = tool(work, toolRoot, 'First Tool'),
      second = tool(work, toolRoot, 'Second Tool');
    const input = {
      ...base(first, second),
      layout: 'comparison',
      blocks: [
        {
          id: 'quick-picks',
          type: 'QuickPicks',
          title: 'Quick picks',
          navLabel: 'Quick picks',
          items: [
            { toolId: first, label: 'Best starting point', reason: 'A direct workflow.' },
            { toolId: second, label: 'Best integrated option', reason: 'Fits its workspace.' },
          ],
        },
        {
          id: 'compare',
          type: 'ComparisonTable',
          title: 'Compare the options',
          navLabel: 'Compare',
          toolIds: [second, first],
          dimensions: [{ label: 'Workflow', values: { [first]: 'Focused', [second]: 'Integrated' } }],
        },
        {
          id: 'choose',
          type: 'DecisionGuide',
          title: 'How to choose',
          choices: [
            { condition: 'You want a direct flow', recommendation: 'Start with First Tool.', toolIds: [first] },
          ],
        },
        {
          id: 'questions',
          type: 'FAQ',
          title: 'Common questions',
          items: [{ question: 'Can I use only one tool?', answer: 'Yes. Choose the workflow that fits the task.' }],
        },
      ],
    };
    const created = JSON.parse(
      content([
        'scenario',
        'create',
        '--input',
        json(work, 'scenario', input),
        '--scenario-root',
        scenarioRoot,
        '--content-root',
        toolRoot,
      ]),
    );
    content([
      'scenario',
      'preview',
      '--id',
      created.id,
      '--scenario-root',
      scenarioRoot,
      '--content-root',
      toolRoot,
      '--output',
      output,
    ]);
    const html = readFileSync(join(output, 'scenarios/work/choose-meeting-workflow/index.html'), 'utf8');
    assert.match(html, /data-layout="comparison"/);
    assert.ok(html.indexOf('href="#quick-picks"') < html.indexOf('href="#compare"'));
    assert.match(html, /<table/);
    assert.ok(html.indexOf('Second Tool') < html.indexOf('First Tool', html.indexOf('<table')));
    server = spawn(process.execPath, [join(project, 'tests/fixtures/static-server.mjs'), output], {
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const port = await new Promise((resolve, reject) => {
      server.stdout.once('data', (data) => resolve(String(data).trim()));
      server.once('error', reject);
    });
    browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
    });
    const page = await browser.newPage();
    await page.setViewport({ width: 375, height: 740 });
    await page.goto(`http://127.0.0.1:${port}/scenarios/work/choose-meeting-workflow/`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.focus('nav[aria-label="Bu sayfada"] a');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => location.hash), '#quick-picks');
  } finally {
    if (browser) await browser.close();
    if (server) server.kill('SIGTERM');
    rmSync(work, { recursive: true, force: true });
  }
});

test('block registry rejects duplicate identities, arbitrary code, retired aliases, and incomplete comparison dimensions', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-block-invalid-'));
  try {
    const toolRoot = join(work, 'tools'),
      scenarioRoot = join(work, 'scenarios'),
      first = tool(work, toolRoot, 'First Tool'),
      second = tool(work, toolRoot, 'Second Tool');
    const common = base(first, second);
    const attempt = (name, blocks, expected) => {
      const hero = { ...common.hero, cta: { ...common.hero.cta, target: `#${blocks[0].id}` } };
      assert.throws(
        () =>
          content([
            'scenario',
            'create',
            '--input',
            json(work, name, { ...common, hero, slug: name, blocks }),
            '--scenario-root',
            scenarioRoot,
            '--content-root',
            toolRoot,
          ]),
        expected,
      );
    };
    attempt(
      'duplicate-blocks',
      [
        { id: 'same', type: 'Checklist', title: 'One', items: ['A'] },
        { id: 'same', type: 'RichText', title: 'Two', paragraphs: ['B'] },
      ],
      /Duplicate block id/,
    );
    attempt(
      'arbitrary-code',
      [{ id: 'unsafe', type: 'Checklist', title: 'Unsafe', items: ['A'], componentCode: '<script>alert(1)</script>' }],
      /Unrecognized key.*componentCode/,
    );
    attempt(
      'retired-alias',
      [{ id: 'tools', type: 'ToolGrid', title: 'Tools', toolIds: ['not-referenced'] }],
      /Invalid discriminator value|Invalid input/,
    );
    attempt(
      'missing-value',
      [
        {
          id: 'compare',
          type: 'ComparisonTable',
          title: 'Compare',
          toolIds: [first, second],
          dimensions: [{ label: 'Workflow', values: { [first]: 'Focused' } }],
        },
      ],
      /must define exactly the ordered tools/,
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('a decision layout keeps long English and an empty optional region readable', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-decision-layout-'));
  try {
    const toolRoot = join(work, 'tools'),
      scenarioRoot = join(work, 'scenarios'),
      first = tool(work, toolRoot, 'Solo Tool');
    const input = base(first, first);
    input.slug = 'decision-layout';
    input.title = 'Decide how to organize a long research brief';
    input.seo = { description: input.summary };
    input.hero = {
      ...input.hero,
      title: [{ parts: [{ text: input.title, highlight: true }] }],
      cta: { label: 'Start', target: '#warning' },
    };
    input.layout = 'decision';
    input.alternatives = [];
    input.summary =
      'A deliberately long English summary that checks the layout remains readable when editorial copy contains many clauses, qualifications, and practical boundaries instead of relying on short demonstration text.';
    input.blocks = [
      {
        id: 'warning',
        type: 'Callout',
        title: 'Before deciding',
        tone: 'warning',
        text: 'Do not include confidential source material.',
      },
      { id: 'ready', type: 'Checklist', title: 'Ready check', items: ['Confirm the source is permitted.'] },
    ];
    const created = JSON.parse(
      content([
        'scenario',
        'create',
        '--input',
        json(work, 'decision', input),
        '--scenario-root',
        scenarioRoot,
        '--content-root',
        toolRoot,
      ]),
    );
    const output = join(work, 'preview');
    content([
      'scenario',
      'preview',
      '--id',
      created.id,
      '--scenario-root',
      scenarioRoot,
      '--content-root',
      toolRoot,
      '--output',
      output,
    ]);
    const html = readFileSync(join(output, 'scenarios/work/decision-layout/index.html'), 'utf8');
    assert.match(html, /data-layout="decision"/);
    assert.match(html, /Do not include confidential/);
    assert.match(html, /Confirm the source is permitted/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
