import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import YAML from 'yaml';

const root = resolve('.');
const assetRoot = join(root, 'src/content-assets');
const envPath = join(root, '.env.local');
const manifestPath = join(root, 'cdn-assets.json');
const imageExtensions = new Set(['.avif', '.gif', '.ico', '.jpeg', '.jpg', '.png', '.svg', '.webp']);
const run = promisify(execFile);
type AssetRecord = { source: string; path: string; url: string; sha256: string; bytes: number };

async function loadEnv() {
  const source = await readFile(envPath, 'utf8').catch(() => '');
  for (const line of source.split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) {
      const [, key, value] = match;
      if (key && value !== undefined && process.env[key] === undefined) process.env[key] = value;
    }
  }
}

async function walk(at: string): Promise<string[]> {
  const entries = await readdir(at, { withFileTypes: true }).catch(() => []);
  return (
    await Promise.all(
      entries.map((entry) => {
        const path = join(at, entry.name);
        return entry.isDirectory() ? walk(path) : Promise.resolve([path]);
      }),
    )
  ).flat();
}

function isLocalAssetReference(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    !isAbsolute(value) &&
    !value.startsWith('//') &&
    !/^[a-z][a-z0-9+.-]*:/i.test(value)
  );
}

async function configuredLocalAssetFiles() {
  const references = new Set<string>();
  const scenarioConfigs = (await walk(join(root, 'src/content/scenarios'))).filter((path) =>
    path.endsWith('/_shared.yml'),
  );
  for (const configPath of scenarioConfigs) {
    const config = YAML.parse(await readFile(configPath, 'utf8')) as {
      cover?: { candidates?: Array<{ src?: unknown }> };
    };
    for (const candidate of config.cover?.candidates ?? []) {
      if (isLocalAssetReference(candidate.src)) references.add(`scenarios/${candidate.src}`);
    }
  }

  const toolConfigs = (await walk(join(root, 'src/content/tools'))).filter((path) => path.endsWith('/_shared.yml'));
  for (const configPath of toolConfigs) {
    const config = YAML.parse(await readFile(configPath, 'utf8')) as {
      assets?: {
        candidate?: { screenshot?: { path?: unknown }; favicon?: { path?: unknown } };
        approved?: { screenshot?: { path?: unknown }; favicon?: { path?: unknown } };
      };
    };
    for (const capture of [config.assets?.candidate, config.assets?.approved]) {
      for (const asset of [capture?.screenshot, capture?.favicon]) {
        if (isLocalAssetReference(asset?.path)) references.add(`tools/${asset.path}`);
      }
    }
  }

  const files: string[] = [];
  for (const reference of references) {
    const source = resolve(assetRoot, reference);
    const fromAssetRoot = relative(assetRoot, source);
    if (fromAssetRoot.startsWith('..') || isAbsolute(fromAssetRoot)) continue;
    if (!imageExtensions.has(extname(source).toLowerCase())) continue;
    const file = await readFile(source).catch(() => undefined);
    if (file) files.push(source);
  }
  return files;
}

if (process.env.CDN_UPLOAD_FROM_HOOK !== '1') {
  throw new Error('CDN publishing only runs from the pre-commit hook. Stage the intended content and commit it.');
}

await loadEnv();
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucket = process.env.R2_BUCKET;
const cdnBase = (process.env.CDN_BASE_URL ?? '').replace(/\/$/, '');
const sourceFiles = await configuredLocalAssetFiles();
if (!sourceFiles.length) {
  process.stdout.write('No configured local content images to publish.\n');
  process.exit(0);
}

const previousManifest = await readFile(manifestPath, 'utf8')
  .then((source) => JSON.parse(source) as { assets?: AssetRecord[] })
  .catch(() => ({ assets: [] }));
const existingAssets = new Map((previousManifest.assets ?? []).map((item) => [item.path, item]));

const tempRoot = join(root, '.local-cdn-assets');
await rm(tempRoot, { recursive: true, force: true });
await mkdir(tempRoot, { recursive: true });
const prepared: Array<{ record: AssetRecord; body: Buffer }> = [];

for (const source of sourceFiles) {
  const sourceRelative = relative(assetRoot, source).replaceAll('\\', '/');
  const cdnRelative = sourceRelative.replace(/\.[^.]+$/, '.webp');
  const output = join(tempRoot, cdnRelative);
  await mkdir(resolve(output, '..'), { recursive: true });
  let body: Buffer;
  if (extname(source).toLowerCase() === '.webp') {
    body = await readFile(source);
  } else {
    try {
      await sharp(source, { animated: true }).webp({ quality: 82, effort: 5 }).toFile(output);
    } catch (error) {
      if (extname(source).toLowerCase() !== '.ico') throw error;
      await run('magick', [`${source}[0]`, '-quality', '82', output]);
    }
    body = await readFile(output);
  }
  const url = `${cdnBase}/${cdnRelative}`;
  prepared.push({
    body,
    record: {
      source: sourceRelative,
      path: cdnRelative,
      url,
      sha256: createHash('sha256').update(body).digest('hex'),
      bytes: body.length,
    },
  });
}

const uploaded: AssetRecord[] = [];
let client: S3Client | undefined;
for (const item of prepared) {
  const existing = existingAssets.get(item.record.path);
  if (existing?.sha256 === item.record.sha256) {
    process.stdout.write(`Reused ${item.record.path}; upload skipped.\n`);
    continue;
  }
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error('Missing CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, or R2_SECRET_ACCESS_KEY in .env.local');
  }
  client ??= new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: `aigotools-astro/${item.record.path}`,
      Body: item.body,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );
  const response = await fetch(item.record.url, { method: 'HEAD' });
  if (!response.ok) throw new Error(`CDN verification failed (${response.status}): ${item.record.url}`);
  uploaded.push(item.record);
  process.stdout.write(`Uploaded ${item.record.source} -> ${item.record.path}\n`);
}

const replacements = new Map(
  prepared
    .map((item) => item.record)
    .filter((item) => item.source !== item.path)
    .map((item) => [item.source, item.path]),
);
for (const { record: item } of prepared) {
  const source = item.source.replace(/^(tools|scenarios)\//, '');
  const path = item.path.replace(/^(tools|scenarios)\//, '');
  if (source !== path) replacements.set(source, path);
}
for (const file of (await walk(join(root, 'src/content'))).filter((path) => /\.ya?ml$/.test(path))) {
  let content = await readFile(file, 'utf8');
  const before = content;
  for (const [from, to] of replacements) content = content.replaceAll(from, to);
  if (content !== before) await writeFile(file, content);
}

const mergedAssets = new Map((previousManifest.assets ?? []).map((item) => [item.path, item]));
for (const item of uploaded) mergedAssets.set(item.path, item);
await writeFile(
  manifestPath,
  `${JSON.stringify({ version: 1, baseUrl: cdnBase, assets: [...mergedAssets.values()].sort((a, b) => a.path.localeCompare(b.path)) }, null, 2)}\n`,
);
for (const source of sourceFiles) await rm(source);
await rm(tempRoot, { recursive: true, force: true });
process.stdout.write(
  `Processed ${prepared.length} configured local content images: uploaded ${uploaded.length}, reused ${prepared.length - uploaded.length}.\n`,
);
