import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';

const project = new URL('..', import.meta.url).pathname;

function git(repo, args) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8' });
}

test('pre-commit rejects staged Tool or Scenario records whose workflow status is candidate', () => {
  const repo = mkdtempSync(join(tmpdir(), 'aigotools-pre-commit-'));
  try {
    git(repo, ['init', '--quiet']);
    git(repo, ['config', 'user.name', 'Test User']);
    git(repo, ['config', 'user.email', 'test@example.com']);
    git(repo, ['config', 'core.hooksPath', join(project, '.githooks')]);

    const shared = join(repo, 'src/content/scenarios/example/_shared.yml');
    mkdirSync(join(repo, 'src/content/scenarios/example'), { recursive: true });
    writeFileSync(shared, 'id: example\nworkflow:\n  status: candidate\n  revision: 1\n');
    git(repo, ['add', shared]);

    const rejected = spawnSync('git', ['commit', '-m', 'candidate'], { cwd: repo, encoding: 'utf8' });
    assert.notEqual(rejected.status, 0);
    assert.match(rejected.stderr, /candidate content cannot be committed/i);

    writeFileSync(shared, 'id: example\nworkflow:\n  status: published\n  revision: 1\n');
    git(repo, ['add', shared]);
    const accepted = spawnSync('git', ['commit', '-m', 'published'], { cwd: repo, encoding: 'utf8' });
    assert.equal(accepted.status, 0, accepted.stderr);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('pre-commit processes local CDN assets before allowing the commit', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'aigotools-pre-commit-assets-'));
  try {
    git(repo, ['init', '--quiet']);
    git(repo, ['config', 'user.name', 'Test User']);
    git(repo, ['config', 'user.email', 'test@example.com']);
    git(repo, ['config', 'core.hooksPath', join(project, '.githooks')]);

    const shared = join(repo, 'src/content/scenarios/example/_shared.yml');
    mkdirSync(join(shared, '..'), { recursive: true });
    writeFileSync(
      shared,
      'id: example\nworkflow:\n  status: published\n  revision: 1\ncover:\n  candidates:\n    - src: example/cover.svg\n',
    );
    git(repo, ['add', shared]);

    const relativePath = 'scenarios/example/cover.svg';
    const asset = join(repo, 'src/content-assets', relativePath);
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><path fill="#222" d="M0 0h8v8H0z"/></svg>';
    mkdirSync(join(asset, '..'), { recursive: true });
    writeFileSync(asset, svg);
    const body = await sharp(Buffer.from(svg)).webp({ quality: 82, effort: 5 }).toBuffer();
    writeFileSync(
      join(repo, 'cdn-assets.json'),
      `${JSON.stringify(
        {
          version: 1,
          baseUrl: 'https://cdn.example.test/assets',
          assets: [
            {
              source: relativePath,
              path: 'scenarios/example/cover.webp',
              url: 'https://cdn.example.test/assets/scenarios/example/cover.webp',
              sha256: createHash('sha256').update(body).digest('hex'),
              bytes: body.length,
            },
          ],
        },
        null,
        2,
      )}\n`,
    );

    const first = spawnSync('git', ['commit', '-m', 'published'], {
      cwd: repo,
      env: { ...process.env, CDN_BASE_URL: 'https://cdn.example.test/assets' },
      encoding: 'utf8',
    });
    assert.notEqual(first.status, 0);
    assert.match(first.stderr, /content images were processed by the pre-commit hook/i);
    assert.equal(existsSync(asset), false);

    const second = spawnSync('git', ['commit', '-m', 'published'], { cwd: repo, encoding: 'utf8' });
    assert.equal(second.status, 0, second.stderr);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('pre-commit ignores local images that are not referenced by content configuration', () => {
  const repo = mkdtempSync(join(tmpdir(), 'aigotools-pre-commit-unreferenced-'));
  try {
    git(repo, ['init', '--quiet']);
    git(repo, ['config', 'user.name', 'Test User']);
    git(repo, ['config', 'user.email', 'test@example.com']);
    git(repo, ['config', 'core.hooksPath', join(project, '.githooks')]);

    const shared = join(repo, 'src/content/scenarios/example/_shared.yml');
    mkdirSync(join(shared, '..'), { recursive: true });
    writeFileSync(shared, 'id: example\nworkflow:\n  status: published\n  revision: 1\n');
    git(repo, ['add', shared]);

    const unreferenced = join(repo, 'src/content-assets/scenarios/example/unreferenced.svg');
    mkdirSync(join(unreferenced, '..'), { recursive: true });
    writeFileSync(
      unreferenced,
      '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><path fill="#333" d="M0 0h8v8H0z"/></svg>',
    );

    const committed = spawnSync('git', ['commit', '-m', 'published'], { cwd: repo, encoding: 'utf8' });
    assert.equal(committed.status, 0, committed.stderr);
    assert.equal(existsSync(unreferenced), true);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
