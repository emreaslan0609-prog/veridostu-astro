import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const project = new URL('..', import.meta.url).pathname;
const run = (args, env = {}) =>
  execFileSync('npm', ['run', '--silent', 'release', '--', ...args], {
    cwd: project,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });

test('page and search files are one immutable verifiable release bundle', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-release-'));
  try {
    const site = join(work, 'site'),
      releases = join(work, 'releases');
    mkdirSync(join(site, 'search-assets'), { recursive: true });
    writeFileSync(join(site, 'index.html'), '<h1>Home</h1>');
    writeFileSync(join(site, 'search-assets/search.js'), 'search');
    const packed = JSON.parse(run(['pack', '--site', site, '--releases', releases, '--version', 'sha-123']));
    assert.equal(packed.version, 'sha-123');
    assert.deepEqual(packed.kinds, { pages: 1, search: 1, assets: 0 });
    assert.equal(JSON.parse(run(['verify', '--bundle', packed.bundle])).valid, true);
    writeFileSync(join(packed.bundle, 'site/index.html'), 'tampered');
    assert.throws(() => run(['verify', '--bundle', packed.bundle]), /hash mismatch/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('deployment preflight reports missing external configuration and requires explicit production authorization', () => {
  assert.throws(
    () =>
      run(['preflight', '--environment', 'preview'], {
        CLOUDFLARE_ACCOUNT_ID: '',
        CLOUDFLARE_API_TOKEN: '',
        CLOUDFLARE_PAGES_PROJECT: '',
        CLOUDFLARE_PLAN: '',
      }),
    /Missing Cloudflare configuration/,
  );
  const configured = {
    CLOUDFLARE_ACCOUNT_ID: 'account',
    CLOUDFLARE_API_TOKEN: 'secret',
    CLOUDFLARE_PAGES_PROJECT: 'project',
    CLOUDFLARE_PLAN: 'free',
    PUBLIC_SITE_URL: 'https://preview.example.com',
  };
  assert.throws(() => run(['preflight', '--environment', 'production'], configured), /explicit --authorize-production/);
  const result = JSON.parse(run(['preflight', '--environment', 'production', '--authorize-production'], configured));
  assert.equal(result.ready, true);
  assert.equal(JSON.stringify(result).includes('secret'), false);
});

test('Cloudflare plan quota blocks an oversized release without upgrading the plan', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-quota-'));
  try {
    mkdirSync(work, { recursive: true });
    const files = Array.from({ length: 20_001 }, (_, index) => ({ path: `f-${index}`, bytes: 1, sha256: 'unused' }));
    writeFileSync(join(work, 'manifest.json'), JSON.stringify({ version: 'large', files }));
    assert.throws(() => run(['quota-check', '--bundle', work, '--plan', 'free']), /20001\/20000/);
    const paid = JSON.parse(run(['quota-check', '--bundle', work, '--plan', 'pro']));
    assert.equal(paid.fileLimit, 100_000);
    assert.equal(paid.files, 20_001);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
