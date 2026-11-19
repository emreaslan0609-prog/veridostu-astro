import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const project = new URL('..', import.meta.url).pathname;
const fixtureRoot = join(project, 'tests/fixtures/content/tools');

test('production pages load Google Analytics directly from the document head', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-analytics-'));
  try {
    execFileSync('node_modules/.bin/astro', ['build', '--outDir', work], {
      cwd: project,
      env: { ...process.env, CONTENT_ROOT: fixtureRoot, CONTENT_PREVIEW: 'false', PUBLIC_GA_ID: 'G-DEMO123456' },
      stdio: 'pipe',
    });

    const html = readFileSync(join(work, 'index.html'), 'utf8');
    const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? '';

    const analyticsScript = head.match(
      /<script[^>]*src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-DEMO123456"[^>]*><\/script>/,
    )?.[0];
    assert.ok(analyticsScript);
    assert.match(analyticsScript, /\basync(?:="")?/);
    assert.match(head, /function gtag\(\)/);
    assert.match(head, /window\.dataLayer\.push\(arguments\)/);
    assert.doesNotMatch(head, /function gtag\(\.\.\.args\)/);
    assert.match(head, /gtag\('config',\s*measurementId\)/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
