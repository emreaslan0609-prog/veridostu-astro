import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';

const project = new URL('..', import.meta.url).pathname;
const script = join(project, 'scripts/cdn-assets.ts');
const tsx = join(project, 'node_modules/.bin/tsx');

test('CDN publishing refuses direct invocation outside the commit hook', () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-cdn-direct-'));
  try {
    const result = spawnSync(tsx, [script], { cwd: work, encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /only runs from the pre-commit hook/i);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('CDN hook reuses a manifest asset with the same final path and hash without uploading it again', async () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-cdn-idempotent-'));
  const relativePath = 'tools/example/logo.svg';
  const sourcePath = join(work, 'src/content-assets', relativePath);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><path fill="#111" d="M0 0h8v8H0z"/></svg>';

  try {
    mkdirSync(join(sourcePath, '..'), { recursive: true });
    writeFileSync(sourcePath, svg);
    const toolConfig = join(work, 'src/content/tools/example/_shared.yml');
    mkdirSync(join(toolConfig, '..'), { recursive: true });
    writeFileSync(toolConfig, 'id: example\nassets:\n  candidate:\n    favicon:\n      path: example/logo.svg\n');
    const body = await sharp(Buffer.from(svg)).webp({ quality: 82, effort: 5 }).toBuffer();
    const manifest = {
      version: 1,
      baseUrl: 'https://cdn.example.test/assets',
      assets: [
        {
          source: relativePath,
          path: 'tools/example/logo.webp',
          url: 'https://cdn.example.test/assets/tools/example/logo.webp',
          sha256: createHash('sha256').update(body).digest('hex'),
          bytes: body.length,
        },
      ],
    };
    writeFileSync(join(work, 'cdn-assets.json'), `${JSON.stringify(manifest, null, 2)}\n`);

    const output = execFileSync(tsx, [script], {
      cwd: work,
      env: {
        ...process.env,
        CDN_UPLOAD_FROM_HOOK: '1',
        CLOUDFLARE_ACCOUNT_ID: '',
        R2_ACCESS_KEY_ID: '',
        R2_SECRET_ACCESS_KEY: '',
        CDN_BASE_URL: manifest.baseUrl,
      },
      encoding: 'utf8',
    });

    assert.match(output, /Reused tools\/example\/logo\.webp; upload skipped\./);
    assert.equal(existsSync(sourcePath), false);
    assert.deepEqual(JSON.parse(readFileSync(join(work, 'cdn-assets.json'), 'utf8')), manifest);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('CDN hook processes only local images referenced by Scenario and Tool configuration', async () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-cdn-configured-'));
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><path fill="#345" d="M0 0h8v8H0z"/></svg>';
  const references = [
    'scenarios/example/cover.svg',
    'tools/example/capture/screenshot.svg',
    'tools/example/capture/favicon.svg',
  ];
  const unreferenced = 'tools/example/capture/unreferenced.svg';
  const remote = 'https://cdn.example.test/assets/tools/example/remote.webp';

  try {
    for (const relativePath of [...references, unreferenced]) {
      const sourcePath = join(work, 'src/content-assets', relativePath);
      mkdirSync(join(sourcePath, '..'), { recursive: true });
      writeFileSync(sourcePath, svg);
    }
    const scenarioConfig = join(work, 'src/content/scenarios/example/_shared.yml');
    mkdirSync(join(scenarioConfig, '..'), { recursive: true });
    writeFileSync(
      scenarioConfig,
      'id: example\ncover:\n  candidates:\n    - candidateId: cover-example\n      src: example/cover.svg\n',
    );
    const toolConfig = join(work, 'src/content/tools/example/_shared.yml');
    mkdirSync(join(toolConfig, '..'), { recursive: true });
    writeFileSync(
      toolConfig,
      `id: example\nassets:\n  candidate:\n    screenshot:\n      path: example/capture/screenshot.svg\n    favicon:\n      path: example/capture/favicon.svg\n  approved:\n    screenshot:\n      path: example/capture/screenshot.svg\n    favicon:\n      path: ${remote}\n`,
    );

    const body = await sharp(Buffer.from(svg)).webp({ quality: 82, effort: 5 }).toBuffer();
    const baseUrl = 'https://cdn.example.test/assets';
    const manifest = {
      version: 1,
      baseUrl,
      assets: references.map((source) => {
        const path = source.replace(/\.[^.]+$/, '.webp');
        return {
          source,
          path,
          url: `${baseUrl}/${path}`,
          sha256: createHash('sha256').update(body).digest('hex'),
          bytes: body.length,
        };
      }),
    };
    writeFileSync(join(work, 'cdn-assets.json'), `${JSON.stringify(manifest, null, 2)}\n`);

    const output = execFileSync(tsx, [script], {
      cwd: work,
      env: {
        ...process.env,
        CDN_UPLOAD_FROM_HOOK: '1',
        CLOUDFLARE_ACCOUNT_ID: '',
        R2_ACCESS_KEY_ID: '',
        R2_SECRET_ACCESS_KEY: '',
        CDN_BASE_URL: manifest.baseUrl,
      },
      encoding: 'utf8',
    });

    assert.match(output, /Processed 3 configured local content images: uploaded 0, reused 3\./);
    for (const relativePath of references) {
      assert.equal(existsSync(join(work, 'src/content-assets', relativePath)), false);
    }
    assert.equal(existsSync(join(work, 'src/content-assets', unreferenced)), true);
    assert.match(readFileSync(scenarioConfig, 'utf8'), /src: example\/cover\.webp/);
    assert.match(readFileSync(toolConfig, 'utf8'), /path: example\/capture\/screenshot\.webp/);
    assert.match(readFileSync(toolConfig, 'utf8'), /path: example\/capture\/favicon\.webp/);
    assert.match(readFileSync(toolConfig, 'utf8'), new RegExp(remote.replaceAll('.', '\\.')));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('CDN hook compares a configured WebP by its original bytes instead of recompressing it', async () => {
  const work = mkdtempSync(join(tmpdir(), 'aigotools-cdn-webp-'));
  const relativePath = 'tools/example/capture/screenshot.webp';
  const sourcePath = join(work, 'src/content-assets', relativePath);

  try {
    const body = await sharp({
      create: { width: 8, height: 8, channels: 3, background: { r: 45, g: 120, b: 210 } },
    })
      .webp({ quality: 90 })
      .toBuffer();
    mkdirSync(join(sourcePath, '..'), { recursive: true });
    writeFileSync(sourcePath, body);
    const toolConfig = join(work, 'src/content/tools/example/_shared.yml');
    mkdirSync(join(toolConfig, '..'), { recursive: true });
    writeFileSync(
      toolConfig,
      'id: example\nassets:\n  candidate:\n    screenshot:\n      path: example/capture/screenshot.webp\n',
    );
    writeFileSync(
      join(work, 'cdn-assets.json'),
      `${JSON.stringify(
        {
          version: 1,
          baseUrl: 'https://cdn.example.test/assets',
          assets: [
            {
              source: relativePath,
              path: relativePath,
              url: `https://cdn.example.test/assets/${relativePath}`,
              sha256: createHash('sha256').update(body).digest('hex'),
              bytes: body.length,
            },
          ],
        },
        null,
        2,
      )}\n`,
    );

    const output = execFileSync(tsx, [script], {
      cwd: work,
      env: {
        ...process.env,
        CDN_UPLOAD_FROM_HOOK: '1',
        CLOUDFLARE_ACCOUNT_ID: '',
        R2_ACCESS_KEY_ID: '',
        R2_SECRET_ACCESS_KEY: '',
        CDN_BASE_URL: 'https://cdn.example.test/assets',
      },
      encoding: 'utf8',
    });

    assert.match(output, /Reused tools\/example\/capture\/screenshot\.webp; upload skipped\./);
    assert.equal(existsSync(sourcePath), false);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
