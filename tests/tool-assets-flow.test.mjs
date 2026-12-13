import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const project = new URL('..', import.meta.url).pathname;
function content(args, env = process.env) {
  return execFileSync('npm', ['run', '--silent', 'content', '--', ...args], { cwd: project, encoding: 'utf8', env });
}

async function fixtureServer() {
  const child = spawn(process.execPath, ['tests/fixtures/asset-site-server.mjs'], {
    cwd: project,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const port = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.stdout.once('data', (chunk) => resolve(Number(String(chunk).trim())));
  });
  return { url: `http://127.0.0.1:${port}`, close: () => child.kill('SIGTERM') };
}

test('locked screenshot CLI registers and reuses verified candidate assets in Astro preview', async () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-assets-'));
  const server = await fixtureServer();
  const contentRoot = join(work, 'tools');
  const assetRoot = join(work, 'assets');
  const previewRoot = join(work, 'preview');
  try {
    const input = join(work, 'tool.json');
    writeFileSync(
      input,
      JSON.stringify({
        website: server.url,
        category: 'Research',
        name: 'Controlled Tool',
        summary: 'A controlled tool fixture.',
        facts: [
          {
            key: 'platform',
            value: 'Web',
            source: server.url,
            sourceTitle: 'Controlled fixture',
            verifiedAt: '2026-09-12',
          },
        ],
        pricingPlans: [],
      }),
    );
    const tool = JSON.parse(content(['tool', 'create', '--input', input, '--content-root', contentRoot]));
    const acquired = JSON.parse(
      content([
        'tool',
        'assets-acquire',
        '--id',
        tool.id,
        '--content-root',
        contentRoot,
        '--asset-root',
        assetRoot,
        '--delay',
        '0',
      ]),
    );
    assert.equal(acquired.status, 'complete');
    assert.equal(acquired.exitCode, 0);
    assert.equal(acquired.cli.package, '@junpenn/screenshot-cli');
    assert.equal(acquired.cli.version, '0.1.2');
    assert.equal(existsSync(join(assetRoot, acquired.screenshot.path)), true);
    assert.equal(existsSync(join(assetRoot, acquired.favicon.path)), true);
    assert.equal(acquired.screenshot.width, 1600);
    assert.equal(acquired.screenshot.height, 900);
    assert.ok(acquired.screenshot.bytes > 0);
    assert.equal(acquired.url, server.url);
    assert.equal(acquired.finalUrl, `${server.url}/`);

    const reused = JSON.parse(
      content(['tool', 'assets-acquire', '--id', tool.id, '--content-root', contentRoot, '--asset-root', assetRoot]),
    );
    assert.equal(reused.reused, true);
    assert.equal(reused.captureId, acquired.captureId);

    const checkedSelection = JSON.parse(
      content([
        'tool',
        'assets-select',
        '--id',
        tool.id,
        '--candidate-id',
        acquired.captureId,
        '--content-root',
        contentRoot,
        '--asset-root',
        assetRoot,
        '--dry-run',
      ]),
    );
    assert.equal(checkedSelection.saved, false);
    assert.equal(checkedSelection.route, '/tools/research/controlled-tool/');
    const selected = JSON.parse(
      content([
        'tool',
        'assets-select',
        '--id',
        tool.id,
        '--candidate-id',
        acquired.captureId,
        '--content-root',
        contentRoot,
        '--asset-root',
        assetRoot,
      ]),
    );
    assert.equal(selected.saved, true);
    assert.equal(selected.approvedCaptureId, acquired.captureId);
    const selectedRecord = JSON.parse(content(['tool', 'show', '--id', tool.id, '--content-root', contentRoot]));
    assert.equal(selectedRecord.assets.approved.captureId, acquired.captureId);

    content([
      'tool',
      'preview',
      '--id',
      tool.id,
      '--content-root',
      contentRoot,
      '--asset-root',
      assetRoot,
      '--output',
      previewRoot,
    ]);
    const page = readFileSync(join(previewRoot, 'tools/research/controlled-tool/index.html'), 'utf8');
    assert.match(page, /\/content-assets\/tools\//);
  } finally {
    server.close();
    rmSync(work, { recursive: true, force: true });
  }
});

test('partial acquisition keeps success and retries only the missing artifact', async () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-assets-partial-'));
  const contentRoot = join(work, 'tools');
  const assetRoot = join(work, 'assets');
  try {
    const input = join(work, 'tool.json');
    writeFileSync(
      input,
      JSON.stringify({
        website: 'https://controlled.example',
        category: 'Research',
        name: 'Controlled Partial',
        summary: 'A controlled partial fixture.',
        facts: [
          {
            key: 'platform',
            value: 'Web',
            source: 'https://controlled.example/docs',
            sourceTitle: 'Controlled docs',
            verifiedAt: '2026-09-12',
          },
        ],
        pricingPlans: [],
      }),
    );
    const tool = JSON.parse(content(['tool', 'create', '--input', input, '--content-root', contentRoot]));
    const env = { ...process.env, AIGOTOOLS_SCREENSHOT_CLI: join(project, 'tests/fixtures/fake-screenshot-cli.mjs') };
    const partial = JSON.parse(
      content(
        ['tool', 'assets-acquire', '--id', tool.id, '--content-root', contentRoot, '--asset-root', assetRoot],
        env,
      ),
    );
    assert.equal(partial.status, 'partial');
    assert.equal(partial.exitCode, 1);
    assert.equal(partial.cli.params.delay, 60_000);
    assert.equal(partial.errors[0].artifact, 'favicon');
    assert.equal(existsSync(join(assetRoot, partial.screenshot.path)), true);
    assert.equal(partial.favicon, undefined);

    const completed = JSON.parse(
      content(['tool', 'assets-retry', '--id', tool.id, '--content-root', contentRoot, '--asset-root', assetRoot], env),
    );
    assert.equal(completed.status, 'complete');
    assert.equal(completed.cli.command, 'favicon');
    assert.equal(completed.screenshot.path, partial.screenshot.path);
    assert.equal(existsSync(join(assetRoot, completed.favicon.path)), true);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('invalid JSON and unavailable CLI fail without registering fake assets', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-assets-error-'));
  const contentRoot = join(work, 'tools');
  const assetRoot = join(work, 'assets');
  try {
    const input = join(work, 'tool.json');
    writeFileSync(
      input,
      JSON.stringify({
        website: 'https://errors.example',
        category: 'Research',
        name: 'Error Tool',
        summary: 'A controlled error fixture.',
        facts: [
          {
            key: 'platform',
            value: 'Web',
            source: 'https://errors.example/docs',
            sourceTitle: 'Error docs',
            verifiedAt: '2026-09-12',
          },
        ],
        pricingPlans: [],
      }),
    );
    const tool = JSON.parse(content(['tool', 'create', '--input', input, '--content-root', contentRoot]));
    assert.throws(
      () =>
        content(['tool', 'assets-acquire', '--id', tool.id, '--content-root', contentRoot, '--asset-root', assetRoot], {
          ...process.env,
          AIGOTOOLS_SCREENSHOT_CLI: join(project, 'tests/fixtures/invalid-json-cli.mjs'),
        }),
      /invalid JSON/,
    );
    assert.throws(
      () =>
        content(['tool', 'assets-acquire', '--id', tool.id, '--content-root', contentRoot, '--asset-root', assetRoot], {
          ...process.env,
          AIGOTOOLS_SCREENSHOT_CLI: join(work, 'missing-cli'),
        }),
      /CLI unavailable/,
    );
    assert.throws(
      () =>
        content(['tool', 'assets-acquire', '--id', tool.id, '--content-root', contentRoot, '--asset-root', assetRoot], {
          ...process.env,
          AIGOTOOLS_SCREENSHOT_CLI: join(project, 'tests/fixtures/fake-screenshot-cli.mjs'),
          AIGOTOOLS_FAKE_MODE: 'bad-metadata',
        }),
      /dimensions or type do not match/,
    );
    const record = JSON.parse(content(['tool', 'show', '--id', tool.id, '--content-root', contentRoot]));
    assert.equal(record.assets, undefined);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('CLI page errors are recorded as failed candidates for operator review', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-assets-page-error-'));
  const contentRoot = join(work, 'tools');
  const assetRoot = join(work, 'assets');
  try {
    const input = join(work, 'tool.json');
    writeFileSync(
      input,
      JSON.stringify({
        website: 'https://page-error.example',
        category: 'Research',
        name: 'Page Error Tool',
        summary: 'A controlled page error.',
        facts: [
          {
            key: 'platform',
            value: 'Web',
            source: 'https://page-error.example/docs',
            sourceTitle: 'Error docs',
            verifiedAt: '2026-09-12',
          },
        ],
        pricingPlans: [],
      }),
    );
    const tool = JSON.parse(content(['tool', 'create', '--input', input, '--content-root', contentRoot]));
    const failed = JSON.parse(
      content(['tool', 'assets-acquire', '--id', tool.id, '--content-root', contentRoot, '--asset-root', assetRoot], {
        ...process.env,
        AIGOTOOLS_SCREENSHOT_CLI: join(project, 'tests/fixtures/fake-screenshot-cli.mjs'),
        AIGOTOOLS_FAKE_MODE: 'page-error',
      }),
    );
    assert.equal(failed.status, 'failed');
    assert.deepEqual(failed.errors, [{ artifact: 'page', message: 'controlled error page' }]);
    assert.equal(failed.visualReview.status, 'pending');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
