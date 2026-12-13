import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import YAML from 'yaml';

const project = new URL('..', import.meta.url).pathname;

function writeTool(root, directory, shared, locale) {
  const toolRoot = join(root, directory);
  mkdirSync(toolRoot, { recursive: true });
  writeFileSync(join(toolRoot, '_shared.yml'), YAML.stringify(shared));
  writeFileSync(join(toolRoot, 'en.yml'), YAML.stringify(locale));
}

function build(contentRoot, outDir) {
  execFileSync('npm', ['exec', '--', 'astro', 'build', '--outDir', outDir], {
    cwd: project,
    env: { ...process.env, CONTENT_ROOT: contentRoot, CONTENT_PREVIEW: 'true' },
    encoding: 'utf8',
  });
}

function buildFailure(contentRoot, outDir) {
  try {
    build(contentRoot, outDir);
    assert.fail('Expected Astro build to reject invalid tool content');
  } catch (error) {
    return `${error.stdout ?? ''}\n${error.stderr ?? ''}\n${error.message ?? ''}`;
  }
}

test('structured tool records render explicit fact groups and ordered FAQ on the canonical route', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-structured-tool-'));
  const contentRoot = join(work, 'tools');
  const outDir = join(work, 'site');

  try {
    writeTool(
      contentRoot,
      'granola-0dcd884a',
      {
        id: 'granola-0dcd884a',
        website: 'https://www.granola.ai',
        category: 'Research',
        factGroups: [{ id: 'features' }, { id: 'limits' }],
        facts: [
          {
            id: 'meeting-input',
            groupId: 'features',
            key: 'internal-a',
            value: 'Typed notes plus meeting audio.',
            source: 'https://www.granola.ai',
            sourceTitle: 'Granola official product',
            verifiedAt: '2026-09-13',
          },
          {
            id: 'meeting-output',
            groupId: 'features',
            key: 'internal-b',
            value: 'Enhanced notes and action items.',
            source: 'https://www.granola.ai',
            sourceTitle: 'Granola official product',
            verifiedAt: '2026-09-13',
          },
          {
            id: 'history-limit',
            groupId: 'limits',
            key: 'internal-c',
            value: 'Basic has limited meeting history.',
            source: 'https://www.granola.ai/pricing',
            sourceTitle: 'Granola official plans',
            verifiedAt: '2026-09-13',
          },
        ],
        pricingPlans: [
          {
            id: 'free',
            price: { status: 'free' },
            source: 'https://www.granola.ai/pricing',
            sourceTitle: 'Granola pricing',
            verifiedAt: '2026-09-13',
          },
          {
            id: 'business',
            price: { status: 'known', amount: 14, currency: 'USD', billingPeriod: 'user/month' },
            source: 'https://www.granola.ai/pricing',
            sourceTitle: 'Granola pricing',
            verifiedAt: '2026-09-13',
          },
        ],
        workflow: { status: 'candidate', revision: 1 },
      },
      {
        locale: 'en',
        name: 'Granola',
        slug: 'granola',
        summary: 'Turn a conversation into clearer notes.',
        factGroups: [
          {
            id: 'features',
            label: 'Features',
            summary: 'Granola turns meeting audio and typed notes into enhanced notes and action items.',
          },
          {
            id: 'limits',
            label: 'Limits',
            summary: 'Granola limits meeting history on the Basic plan.',
          },
        ],
        factLabels: [
          { id: 'meeting-input', label: 'Input' },
          { id: 'meeting-output', label: 'Output' },
          { id: 'history-limit', label: 'Meeting history' },
        ],
        pricingPlans: [
          {
            id: 'free',
            name: 'Basic',
            description: 'For trying the meeting workflow.',
            highlights: ['Last 30 days of notes'],
          },
          {
            id: 'business',
            name: 'Business',
            description: 'For ongoing individual or team use.',
            billingNote: 'Billed per active member.',
            highlights: ['Unlimited note history'],
          },
        ],
        faq: [
          {
            id: 'workflow',
            question: 'What does Granola use and produce?',
            factIds: ['meeting-input', 'meeting-output'],
          },
          {
            id: 'privacy',
            question: 'Can I share the result?',
            answer: 'Notes stay private until you choose to share them.',
          },
        ],
      },
    );

    build(contentRoot, outDir);
    const html = readFileSync(join(outDir, 'tools/research/granola/index.html'), 'utf8');

    assert.match(html, /Özellikler/);
    assert.match(html, /Granola turns meeting audio and typed notes into enhanced notes and action items\./);
    assert.match(html, /Granola limits meeting history on the Basic plan\./);
    assert.match(html, />Temel</);
    assert.match(html, />Ücretsiz</);
    assert.match(html, />İş dünyası</);
    assert.match(html, /\$14/);
    assert.match(html, /Sınırsız not geçmişi/);
    assert.doesNotMatch(html, /Plan notes/);
    assert.match(html, /Meeting history/);
    assert.match(html, /What does Granola use and produce\?/);
    assert.match(html, /Typed notes plus meeting audio\./);
    assert.match(html, /Enhanced notes and action items\./);
    assert.match(html, /Can I share the result\?/);
    assert.match(html, /Notes stay private until you choose to share them\./);
    assert.ok(html.indexOf('id="features"') < html.indexOf('id="pricing"'));
    assert.ok(html.indexOf('id="pricing"') < html.indexOf('id="limits"'));
    assert.ok(html.indexOf('What does Granola use and produce?') < html.indexOf('Can I share the result?'));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('a structured tool with optional content missing renders useful fallbacks without empty sections', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-sparse-tool-'));
  const contentRoot = join(work, 'tools');
  const outDir = join(work, 'site');

  try {
    writeTool(
      contentRoot,
      'sparse-tool',
      {
        id: 'sparse-tool',
        website: 'https://sparse.example',
        category: 'Research',
        factGroups: [{ id: 'features' }],
        facts: [
          {
            id: 'platform',
            groupId: 'features',
            key: 'internal-platform',
            value: 'Web',
            source: 'https://sparse.example/docs',
            sourceTitle: 'Official docs',
            verifiedAt: '2026-09-13',
          },
        ],
        pricingPlans: [],
        workflow: { status: 'candidate', revision: 1 },
      },
      {
        locale: 'en',
        name: 'Sparse Tool',
        slug: 'sparse-tool',
        summary: 'A focused tool with limited public material.',
        factGroups: [{ id: 'features', label: 'Features' }],
        factLabels: [{ id: 'platform', label: 'Platform' }],
      },
    );

    build(contentRoot, outDir);
    const html = readFileSync(join(outDir, 'tools/research/sparse-tool/index.html'), 'utf8');

    assert.match(html, /Henüz kullanılabilir bir web sitesi ekran görüntüsü/);
    assert.match(html, /Kesin fiyatlandırma doğrulanmadı/);
    assert.match(html, />Platform</);
    assert.doesNotMatch(html, /href="#faq"/);
    assert.doesNotMatch(html, /<section class="profile-section" id="faq">/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('structured shared facts reject duplicate fact IDs and unknown groups before rendering', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-invalid-facts-'));
  const contentRoot = join(work, 'tools');

  try {
    writeTool(
      contentRoot,
      'invalid-tool',
      {
        id: 'invalid-tool',
        website: 'https://invalid.example',
        category: 'Research',
        factGroups: [{ id: 'features' }],
        facts: [
          {
            id: 'platform',
            groupId: 'features',
            key: 'a',
            value: 'Web',
            source: 'https://invalid.example/a',
            sourceTitle: 'A',
            verifiedAt: '2026-09-13',
          },
          {
            id: 'platform',
            groupId: 'missing',
            key: 'b',
            value: 'Desktop',
            source: 'https://invalid.example/b',
            sourceTitle: 'B',
            verifiedAt: '2026-09-13',
          },
        ],
        pricingPlans: [],
        workflow: { status: 'candidate', revision: 1 },
      },
      {
        locale: 'en',
        name: 'Invalid Tool',
        slug: 'invalid-tool',
        summary: 'Invalid structured fixture.',
        factGroups: [{ id: 'features', label: 'Features' }],
        factLabels: [{ id: 'platform', label: 'Platform' }],
      },
    );

    const output = buildFailure(contentRoot, join(work, 'site'));
    assert.match(output, /Duplicate fact ID.*platform/s);
    assert.match(output, /Unknown fact group ID.*missing/s);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('explicit FAQ rejects references to facts that do not exist before rendering', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-invalid-faq-'));
  const contentRoot = join(work, 'tools');

  try {
    writeTool(
      contentRoot,
      'invalid-faq-tool',
      {
        id: 'invalid-faq-tool',
        website: 'https://invalid-faq.example',
        category: 'Research',
        factGroups: [{ id: 'features' }],
        facts: [
          {
            id: 'platform',
            groupId: 'features',
            key: 'a',
            value: 'Web',
            source: 'https://invalid-faq.example/docs',
            sourceTitle: 'Docs',
            verifiedAt: '2026-09-13',
          },
        ],
        pricingPlans: [],
        workflow: { status: 'candidate', revision: 1 },
      },
      {
        locale: 'en',
        name: 'Invalid FAQ Tool',
        slug: 'invalid-faq-tool',
        summary: 'Invalid FAQ fixture.',
        factGroups: [{ id: 'features', label: 'Features' }],
        factLabels: [{ id: 'platform', label: 'Platform' }],
        faq: [{ id: 'missing-answer', question: 'What does it do?', factIds: ['missing-fact'] }],
      },
    );

    const output = buildFailure(contentRoot, join(work, 'site'));
    assert.match(output, /FAQ.*missing-answer.*references unknown fact ID.*missing-fact/s);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('pricing plans reject missing localized plan content before rendering', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-invalid-pricing-plan-'));
  const contentRoot = join(work, 'tools');

  try {
    writeTool(
      contentRoot,
      'invalid-pricing-tool',
      {
        id: 'invalid-pricing-tool',
        website: 'https://invalid-pricing.example',
        category: 'Research',
        factGroups: [{ id: 'features' }],
        facts: [
          {
            id: 'platform',
            groupId: 'features',
            key: 'a',
            value: 'Web',
            source: 'https://invalid-pricing.example/docs',
            sourceTitle: 'Docs',
            verifiedAt: '2026-09-13',
          },
        ],
        pricingPlans: [
          {
            id: 'pro',
            price: { status: 'known', amount: 10, currency: 'USD', billingPeriod: 'month' },
            source: 'https://invalid-pricing.example/pricing',
            sourceTitle: 'Pricing',
            verifiedAt: '2026-09-13',
          },
        ],
        workflow: { status: 'candidate', revision: 1 },
      },
      {
        locale: 'en',
        name: 'Invalid Pricing Tool',
        slug: 'invalid-pricing-tool',
        summary: 'Invalid pricing fixture.',
        factGroups: [{ id: 'features', label: 'Features' }],
        factLabels: [{ id: 'platform', label: 'Platform' }],
        pricingPlans: [],
      },
    );

    const output = buildFailure(contentRoot, join(work, 'site'));
    assert.match(output, /Missing localized content for pricing plan ID.*pro/s);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('pricing plan order must match across shared and localized records', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-pricing-plan-order-'));
  const contentRoot = join(work, 'tools');

  try {
    const priceSource = 'https://pricing-order.example/pricing';
    writeTool(
      contentRoot,
      'pricing-order-tool',
      {
        id: 'pricing-order-tool',
        website: 'https://pricing-order.example',
        category: 'Research',
        factGroups: [{ id: 'features' }],
        facts: [
          {
            id: 'platform',
            groupId: 'features',
            key: 'a',
            value: 'Web',
            source: 'https://pricing-order.example/docs',
            sourceTitle: 'Docs',
            verifiedAt: '2026-09-13',
          },
        ],
        pricingPlans: [
          {
            id: 'free',
            price: { status: 'free' },
            source: priceSource,
            sourceTitle: 'Pricing',
            verifiedAt: '2026-09-13',
          },
          {
            id: 'pro',
            price: { status: 'known', amount: 10, currency: 'USD', billingPeriod: 'month' },
            source: priceSource,
            sourceTitle: 'Pricing',
            verifiedAt: '2026-09-13',
          },
        ],
        workflow: { status: 'candidate', revision: 1 },
      },
      {
        locale: 'en',
        name: 'Pricing Order Tool',
        slug: 'pricing-order-tool',
        summary: 'Invalid pricing order fixture.',
        factGroups: [{ id: 'features', label: 'Features' }],
        factLabels: [{ id: 'platform', label: 'Platform' }],
        pricingPlans: [
          { id: 'pro', name: 'Pro', description: 'Paid plan.', highlights: ['More usage'] },
          { id: 'free', name: 'Free', description: 'Free plan.', highlights: ['Limited usage'] },
        ],
      },
    );

    const output = buildFailure(contentRoot, join(work, 'site'));
    assert.match(output, /Localized pricing plan order must match shared pricing plan order/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
