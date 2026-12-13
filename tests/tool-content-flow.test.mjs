import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const project = new URL('..', import.meta.url).pathname;

function run(args, cwd = project) {
  return execFileSync('npm', ['run', '--silent', 'content', '--', ...args], {
    cwd,
    encoding: 'utf8',
  });
}

test('operator can create, reject and revise an English tool candidate without publishing it', async () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-t1-'));
  const contentRoot = join(work, 'tools');
  const previewRoot = join(work, 'preview');
  const input = join(work, 'input.json');

  try {
    writeFileSync(
      input,
      JSON.stringify({
        website: 'https://example.com',
        category: 'Research',
        name: 'Example Research Tool',
        summary: 'Researches public examples.',
        facts: [
          {
            key: 'platform',
            value: 'Web',
            source: 'https://example.com/docs',
            sourceTitle: 'Example documentation',
            verifiedAt: '2026-09-12',
          },
        ],
        pricingPlans: [
          {
            id: 'free',
            name: 'Free',
            description: 'For trying the core workflow.',
            price: { status: 'free' },
            source: 'https://example.com/pricing',
            sourceTitle: 'Example pricing',
            verifiedAt: '2026-09-12',
            highlights: ['One active project'],
          },
          {
            id: 'pro',
            name: 'Pro',
            description: 'For ongoing individual work.',
            billingNote: 'Billed annually.',
            price: { status: 'known', amount: 12, currency: 'USD', billingPeriod: 'month' },
            source: 'https://example.com/pricing',
            sourceTitle: 'Example pricing',
            verifiedAt: '2026-09-12',
            highlights: ['Unlimited active projects'],
          },
        ],
      }),
    );

    const created = JSON.parse(run(['tool', 'create', '--input', input, '--content-root', contentRoot]));
    assert.equal(created.status, 'candidate');
    assert.equal(created.locale, 'en');
    assert.match(created.id, /^example-research-tool-/);

    const sharedRecord = readFileSync(join(contentRoot, created.id, '_shared.yml'), 'utf8');
    const localeRecord = readFileSync(join(contentRoot, created.id, 'en.yml'), 'utf8');
    assert.match(sharedRecord, /pricingPlans:\n\s+- id: free/);
    assert.match(sharedRecord, /status: known/);
    assert.doesNotMatch(sharedRecord, /description: For trying/);
    assert.match(localeRecord, /pricingPlans:\n\s+- id: free/);
    assert.match(localeRecord, /name: Pro/);
    assert.doesNotMatch(localeRecord, /amount: 12/);

    run(['tool', 'render', '--id', created.id, '--content-root', contentRoot, '--output', previewRoot]);
    const preview = readFileSync(join(previewRoot, 'tools', 'research', 'example-research-tool', 'index.html'), 'utf8');
    assert.match(preview, /Example Research Tool/);
    assert.match(preview, /Researches public examples/);
    assert.match(preview, />Ücretsiz</);
    assert.match(preview, />Pro</);
    assert.match(preview, /\$12/);
    assert.match(preview, /name="robots" content="noindex, follow"/);

    run([
      'tool',
      'reject',
      '--id',
      created.id,
      '--reason',
      'Summary needs clarification',
      '--content-root',
      contentRoot,
    ]);
    const rejected = JSON.parse(run(['tool', 'show', '--id', created.id, '--content-root', contentRoot]));
    assert.equal(rejected.workflow.status, 'rejected');

    const revisedInput = join(work, 'revised.json');
    writeFileSync(revisedInput, JSON.stringify({ summary: 'Explains researched public examples.' }));
    run(['tool', 'revise', '--id', created.id, '--input', revisedInput, '--content-root', contentRoot]);
    run(['tool', 'render', '--id', created.id, '--content-root', contentRoot, '--output', previewRoot]);
    const revised = readFileSync(join(previewRoot, 'tools', 'research', 'example-research-tool', 'index.html'), 'utf8');
    assert.match(revised, /Explains researched public examples/);

    const production = JSON.parse(run(['tool', 'production-list', '--content-root', contentRoot]));
    assert.deepEqual(production, []);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('website identity prevents same-name products from being merged', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-identity-'));
  const contentRoot = join(work, 'tools');
  try {
    const createInput = (file, website) => {
      writeFileSync(
        file,
        JSON.stringify({
          website,
          category: 'Research',
          name: 'Shared Name',
          summary: 'A sourced candidate.',
          facts: [
            {
              key: 'platform',
              value: 'Web',
              source: `${website}/docs`,
              sourceTitle: 'Official docs',
              verifiedAt: '2026-09-12',
            },
          ],
          pricingPlans: [],
        }),
      );
      return JSON.parse(run(['tool', 'create', '--input', file, '--content-root', contentRoot]));
    };
    const first = createInput(join(work, 'first.json'), 'https://first.example');
    const second = createInput(join(work, 'second.json'), 'https://second.example');
    assert.notEqual(first.id, second.id);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
