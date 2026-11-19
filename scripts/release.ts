import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { searchAssetDirectory } from '../src/domain/search-assets';

const [, , action, ...raw] = process.argv;
const { values } = parseArgs({
  args: raw,
  options: {
    site: { type: 'string' },
    releases: { type: 'string' },
    version: { type: 'string' },
    bundle: { type: 'string' },
    environment: { type: 'string' },
    plan: { type: 'string' },
    'authorize-production': { type: 'boolean' },
  },
  strict: true,
});
const fail = (message: string): never => {
  throw new Error(message);
};
const required = (value: string | undefined, name: string) => value || fail(`Missing --${name}`);
async function files(root: string, at = root): Promise<string[]> {
  return (await readdir(at, { withFileTypes: true }))
    .flatMap((entry) => (entry.isDirectory() ? [] : [relative(root, join(at, entry.name))]))
    .concat(
      ...(await Promise.all(
        (await readdir(at, { withFileTypes: true }))
          .filter((entry) => entry.isDirectory())
          .map((entry) => files(root, join(at, entry.name))),
      )),
    );
}
async function digest(path: string) {
  return createHash('sha256')
    .update(await readFile(path))
    .digest('hex');
}

async function pack() {
  const site = resolve(required(values.site, 'site')),
    releases = resolve(required(values.releases, 'releases')),
    version = required(values.version, 'version');
  if (!/^[a-zA-Z0-9._-]+$/.test(version)) fail('Invalid release version');
  const bundle = join(releases, version);
  if (
    await stat(bundle)
      .then(() => true)
      .catch(() => false)
  )
    fail(`Release already exists: ${version}`);
  await mkdir(bundle, { recursive: true });
  await cp(site, join(bundle, 'site'), { recursive: true });
  const paths = (await files(join(bundle, 'site'))).sort();
  const entries = await Promise.all(
    paths.map(async (path) => ({
      path,
      sha256: await digest(join(bundle, 'site', path)),
      bytes: (await stat(join(bundle, 'site', path))).size,
    })),
  );
  const isSearchAsset = (path: string) => path.startsWith(`${searchAssetDirectory}/`);
  const kinds = {
    pages: paths.filter((p) => p.endsWith('.html')).length,
    search: paths.filter(isSearchAsset).length,
    assets: paths.filter((p) => !p.endsWith('.html') && !isSearchAsset(p)).length,
  };
  await writeFile(
    join(bundle, 'manifest.json'),
    JSON.stringify({ version, createdAt: new Date().toISOString(), kinds, files: entries }, null, 2),
  );
  process.stdout.write(JSON.stringify({ version, bundle, kinds }));
}
async function verify() {
  const bundle = resolve(required(values.bundle, 'bundle'));
  const manifest = JSON.parse(await readFile(join(bundle, 'manifest.json'), 'utf8'));
  for (const file of manifest.files)
    if ((await digest(join(bundle, 'site', file.path))) !== file.sha256) fail(`Release hash mismatch: ${file.path}`);
  process.stdout.write(JSON.stringify({ version: manifest.version, valid: true, kinds: manifest.kinds }));
}
async function preflight() {
  const environment = required(values.environment, 'environment');
  if (!['preview', 'production'].includes(environment)) fail('Environment must be preview or production');
  const requiredEnv = [
    'CLOUDFLARE_ACCOUNT_ID',
    'CLOUDFLARE_API_TOKEN',
    'CLOUDFLARE_PAGES_PROJECT',
    'CLOUDFLARE_PLAN',
    'PUBLIC_SITE_URL',
  ];
  const missing = requiredEnv.filter((key) => !process.env[key]);
  if (missing.length) fail(`Missing Cloudflare configuration: ${missing.join(', ')}`);
  if (environment === 'production' && !values['authorize-production'])
    fail('Production deployment requires explicit --authorize-production');
  process.stdout.write(
    JSON.stringify({
      ready: true,
      environment,
      project: process.env.CLOUDFLARE_PAGES_PROJECT,
      plan: process.env.CLOUDFLARE_PLAN,
      siteUrl: process.env.PUBLIC_SITE_URL,
    }),
  );
}
async function quotaCheck() {
  const bundle = resolve(required(values.bundle, 'bundle')),
    plan = required(values.plan ?? process.env.CLOUDFLARE_PLAN, 'plan').toLowerCase();
  const manifest = JSON.parse(await readFile(join(bundle, 'manifest.json'), 'utf8'));
  const limit =
    plan === 'free'
      ? 20_000
      : ['pro', 'business', 'enterprise', 'paid'].includes(plan)
        ? 100_000
        : fail(`Unknown Cloudflare plan: ${plan}`);
  if (manifest.files.length > limit) fail(`Cloudflare ${plan} file limit exceeded: ${manifest.files.length}/${limit}`);
  const tooLarge = manifest.files.find((file: { bytes: number }) => file.bytes > 25 * 1024 * 1024);
  if (tooLarge) fail(`Cloudflare 25 MiB asset limit exceeded: ${tooLarge.path}`);
  process.stdout.write(
    JSON.stringify({
      ready: true,
      plan,
      files: manifest.files.length,
      fileLimit: limit,
      largestFileBytes: Math.max(0, ...manifest.files.map((file: { bytes: number }) => file.bytes)),
    }),
  );
}
try {
  if (action === 'pack') await pack();
  else if (action === 'verify') await verify();
  else if (action === 'preflight') await preflight();
  else if (action === 'quota-check') await quotaCheck();
  else fail(`Unknown release action: ${action ?? ''}`);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
