import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const project = new URL('..', import.meta.url).pathname;
const fixtureRoot = join(project, 'tests/fixtures/content/tools');

function build(outDir, preview) {
  execFileSync('npm', ['run', '--silent', 'build', '--', '--outDir', outDir], {
    cwd: project,
    env: { ...process.env, CONTENT_ROOT: fixtureRoot, CONTENT_PREVIEW: preview ? 'true' : 'false' },
    encoding: 'utf8',
  });
}

test('Astro exposes English candidates on canonical routes only in preview builds', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-astro-t1-'));
  try {
    const previewOut = join(work, 'preview');
    build(previewOut, true);
    const previewPage = join(previewOut, 'tools/research/example-research-tool/index.html');
    assert.equal(existsSync(previewPage), true);
    assert.match(readFileSync(previewPage, 'utf8'), /Example Research Tool/);
    assert.match(
      readFileSync(join(previewOut, 'preview/tools/example-research-tool/index.html'), 'utf8'),
      /\/tools\/research\/example-research-tool(?:\/["<]|$)/,
    );
    assert.equal(
      existsSync(join(previewOut, 'zh-CN', 'preview', 'tools', 'example-research-tool', 'index.html')),
      false,
    );

    const productionOut = join(work, 'production');
    build(productionOut, false);
    assert.equal(existsSync(join(productionOut, 'tools/research/example-research-tool/index.html')), false);
    assert.equal(existsSync(join(productionOut, 'preview/tools/example-research-tool/index.html')), false);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
