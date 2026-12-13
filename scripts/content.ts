import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { basename, join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs } from 'node:util';
import YAML from 'yaml';
import sharp from 'sharp';
import { inspectIcoDimensions } from './ico-metadata.mjs';
import {
  assetCaptureSchema,
  newToolInputSchema,
  reviseToolInputSchema,
  toolLocaleSchema,
  toolPageContentSchema,
  toolSharedSchema,
  validateToolAlternativeReferences,
} from '../src/domain/tool';
import { z } from 'zod';
import { catalogSchema, launchSelectionSchema, taxonomyChangeSchema } from '../src/domain/taxonomy';
import {
  coverCandidateSchema,
  generatedCoverInputSchema,
  importedCoverInputSchema,
  newScenarioInputSchema,
  scenarioLocaleSchema,
  scenarioSharedSchema,
} from '../src/domain/scenario';
import { experienceEvidenceInputSchema, storedScreenshotSchema } from '../src/domain/experience-evidence';
import { approvalInputSchema, batchApprovalSchema } from '../src/domain/publication';
import { homeInputSchema, homeLocaleSchema } from '../src/domain/home';
import { validateScenarioPageReferences } from '../src/domain/scenario-page';
import { scenarioPath, toolPath } from '../src/domain/routes';

type Json = Record<string, unknown>;

const toolRoute = (category: string, slug: string) => toolPath(category, slug);

const [, , entity, action, ...rawArgs] = process.argv;
const { values } = parseArgs({
  args: rawArgs,
  options: {
    input: { type: 'string' },
    id: { type: 'string' },
    reason: { type: 'string' },
    'content-root': { type: 'string' },
    output: { type: 'string' },
    catalog: { type: 'string' },
    proposal: { type: 'string' },
    'confirm-token': { type: 'string' },
    'asset-root': { type: 'string' },
    only: { type: 'string' },
    'scenario-root': { type: 'string' },
    'tool-root': { type: 'string' },
    'evidence-root': { type: 'string' },
    'cover-root': { type: 'string' },
    'candidate-id': { type: 'string' },
    revision: { type: 'string' },
    'site-url': { type: 'string' },
    'home-root': { type: 'string' },
    'dry-run': { type: 'boolean' },
    headed: { type: 'boolean' },
    delay: { type: 'string' },
    timeout: { type: 'string' },
    locale: { type: 'string' },
  },
  strict: true,
});

const root = resolve(values['content-root'] ?? 'src/content/tools');
const scenarioRoot = resolve(values['scenario-root'] ?? 'src/content/scenarios');
const homeRoot = resolve(values['home-root'] ?? 'src/content/home');

function fail(message: string): never {
  throw new Error(message);
}

function required(value: string | undefined, name: string): string {
  if (!value) fail(`Missing --${name}`);
  return value;
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'tool'
  );
}

function fingerprint(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 8);
}

async function input(): Promise<Json> {
  const value = JSON.parse(await readFile(required(values.input, 'input'), 'utf8'));
  if (!value || Array.isArray(value) || typeof value !== 'object') fail('Input must be a JSON object');
  return value;
}

async function load(id: string) {
  const dir = join(root, id);
  return {
    dir,
    shared: YAML.parse(await readFile(join(dir, '_shared.yml'), 'utf8')),
    locale: YAML.parse(await readFile(join(dir, 'en.yml'), 'utf8')),
  };
}

type FieldDiff = { field: string; before: unknown; after: unknown };

function recordDiff(previous: { shared?: Json; locale?: Json }, next: { shared: Json; locale: Json }): FieldDiff[] {
  const changes: FieldDiff[] = [];
  for (const section of ['shared', 'locale'] as const) {
    const before = previous[section] ?? {};
    const after = next[section];
    for (const field of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()) {
      if (['workflow', 'review', 'publishedAt'].includes(field)) continue;
      if (JSON.stringify(before[field]) !== JSON.stringify(after[field]))
        changes.push({ field: `${section}.${field}`, before: before[field] ?? null, after: after[field] ?? null });
    }
  }
  return changes;
}

function writeResult(value: Json) {
  process.stdout.write(JSON.stringify(value));
}

function toolValidation() {
  return { schema: 'valid', references: 'valid', publicationGaps: [] };
}

async function validateToolRecords(
  id: string,
  shared: z.infer<typeof toolSharedSchema>,
  locale: z.infer<typeof toolLocaleSchema>,
) {
  validate(toolPageContentSchema, { shared, locale });
  validateToolAlternativeReferences(id, shared, await formalToolIds());
}

async function contentDirectoryIds(directory: string) {
  try {
    return (await readdir(directory, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

async function validateUniqueRouteSlug(kind: 'Tool' | 'Scenario', currentId: string, routeSlug: string) {
  const recordsRoot = kind === 'Tool' ? root : scenarioRoot;
  const ids = await contentDirectoryIds(recordsRoot);
  for (const id of ids) {
    if (id === currentId) continue;
    try {
      let status: string;
      let existingSlug: string;
      if (kind === 'Tool') {
        const current = await load(id);
        status = validate(toolSharedSchema, current.shared).workflow.status;
        existingSlug = validate(toolLocaleSchema, current.locale).slug;
      } else {
        const current = await loadScenario(id);
        status = validate(scenarioSharedSchema, current.shared).workflow.status;
        existingSlug = validate(scenarioLocaleSchema, current.locale).slug;
      }
      if (!['candidate', 'approved', 'published'].includes(status)) continue;
      if (existingSlug === routeSlug) fail(`Duplicate ${kind} slug "${routeSlug}"`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}

function validate<T>(
  schema: {
    safeParse: (value: unknown) => {
      success: boolean;
      data?: T;
      error?: { issues: { path: PropertyKey[]; message: string }[] };
    };
  },
  value: unknown,
): T {
  const result = schema.safeParse(value);
  if (!result.success)
    fail(
      `Invalid input: ${result.error!.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`,
    );
  return result.data!;
}

async function create() {
  const data = validate(newToolInputSchema, await input());
  const website = new URL(String(data.website)).origin;
  const id = `${slug(String(data.name))}-${fingerprint(website)}`;
  const dir = join(root, id);
  try {
    const current = await load(id);
    if (current.shared.website !== website) fail(`ID collision for ${id}`);
    fail(`Tool already exists: ${id}; use revise`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const defaultGroup = { id: 'features', label: 'Features' };
  const groups = data.factGroups ?? [defaultGroup];
  const facts = data.facts.map((fact) => ({
    ...fact,
    id: fact.id ?? slug(fact.key),
    groupId: fact.groupId ?? groups[0]!.id,
  }));
  const shared = validate(toolSharedSchema, {
    id,
    website,
    category: data.category,
    factGroups: groups.map(({ id: groupId }) => ({ id: groupId })),
    facts,
    pricingPlans: data.pricingPlans.map(
      ({ name: _name, description: _description, billingNote: _billingNote, highlights: _highlights, ...plan }) => plan,
    ),
    ...(data.relations ? { relations: data.relations } : {}),
    workflow: { status: 'candidate', revision: 1 },
  });
  let routeSlug = data.slug ?? slug(String(data.name));
  if (!data.slug) {
    try {
      await validateUniqueRouteSlug('Tool', id, routeSlug);
    } catch (error) {
      if (!(error instanceof Error) || !error.message.startsWith('Duplicate Tool slug')) throw error;
      routeSlug = `${routeSlug}-${fingerprint(website)}`;
    }
  }
  const locale = validate(toolLocaleSchema, {
    locale: 'en',
    name: data.name,
    slug: routeSlug,
    summary: data.summary,
    factGroups: groups,
    factLabels: data.factLabels ?? facts.map((fact) => ({ id: fact.id, label: fact.key })),
    pricingPlans: data.pricingPlans.map(({ id: planId, name, description, billingNote, highlights }) => ({
      id: planId,
      name,
      description,
      ...(billingNote ? { billingNote } : {}),
      highlights,
    })),
    ...(data.faq ? { faq: data.faq } : {}),
  });
  await validateToolRecords(id, shared, locale);
  await validateUniqueRouteSlug('Tool', id, locale.slug);
  const diff = recordDiff({}, { shared: shared as Json, locale: locale as Json });
  if (!values['dry-run']) {
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, '_shared.yml'), YAML.stringify(shared));
    await writeFile(join(dir, 'en.yml'), YAML.stringify(locale));
  }
  writeResult({
    id,
    locale: 'en',
    revision: 1,
    status: 'candidate',
    saved: !values['dry-run'],
    route: toolRoute(shared.category, locale.slug),
    diff,
    validation: toolValidation(),
  });
}

async function revise() {
  const id = required(values.id, 'id');
  const raw = await input();
  const current = await load(id);
  const nested =
    'shared' in raw || (typeof raw.locale === 'object' && raw.locale !== null && !Array.isArray(raw.locale));
  const data = validate(reviseToolInputSchema, nested ? raw : { locale: raw });
  const shared = validate(toolSharedSchema, {
    ...current.shared,
    ...data.shared,
    workflow: { status: 'candidate', revision: Number(current.shared.workflow?.revision ?? 0) + 1 },
    review: undefined,
    publishedAt: undefined,
  });
  const locale = validate(toolLocaleSchema, { ...current.locale, ...data.locale, locale: 'en' });
  await validateToolRecords(id, shared, locale);
  await validateUniqueRouteSlug('Tool', id, locale.slug);
  const diff = recordDiff(
    { shared: current.shared, locale: current.locale },
    { shared: shared as Json, locale: locale as Json },
  );
  if (!diff.length) fail('Tool revision has no content changes');
  if (!values['dry-run']) {
    await writeFile(join(current.dir, '_shared.yml'), YAML.stringify(shared));
    await writeFile(join(current.dir, 'en.yml'), YAML.stringify(locale));
  }
  writeResult({
    id,
    locale: 'en',
    revision: shared.workflow.revision,
    status: 'candidate',
    saved: !values['dry-run'],
    route: toolRoute(shared.category, locale.slug),
    diff,
    validation: toolValidation(),
  });
}

async function reject() {
  const id = required(values.id, 'id');
  const current = await load(id);
  current.shared.workflow = {
    ...current.shared.workflow,
    status: 'rejected',
    rejectionReason: required(values.reason, 'reason'),
  };
  await writeFile(join(current.dir, '_shared.yml'), YAML.stringify(current.shared));
  process.stdout.write(JSON.stringify({ id, status: 'rejected' }));
}

async function show() {
  const current = await load(required(values.id, 'id'));
  process.stdout.write(JSON.stringify({ ...current.shared, ...current.locale }));
}

async function preview() {
  const id = required(values.id, 'id');
  const current = await load(id);
  const output = resolve(required(values.output, 'output'));
  execFileSync('npm', ['run', '--silent', 'build', '--', '--outDir', output], {
    cwd: process.cwd(),
    env: { ...process.env, CONTENT_ROOT: root, CONTENT_PREVIEW: 'true' },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  const page = join(
    output,
    'tools',
    current.shared.category.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    current.locale.slug,
    'index.html',
  );
  process.stdout.write(JSON.stringify({ id, output: page }));
}

const cliResultSchema = z.object({
  success: z.boolean(),
  command: z.enum(['capture', 'screenshot', 'favicon']),
  url: z.url(),
  finalUrl: z.url().nullable(),
  screenshot: z
    .object({
      path: z.string(),
      format: z.string(),
      mimeType: z.string(),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      bytes: z.number().int().positive(),
    })
    .nullable(),
  favicon: z
    .object({
      path: z.string(),
      format: z.string(),
      mimeType: z.string(),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      bytes: z.number().int().positive(),
      sourceUrl: z.string(),
    })
    .nullable(),
  errors: z.array(z.object({ artifact: z.string().optional(), message: z.string().min(1) })),
});

async function verifyAndStoreArtifact(
  artifact: z.infer<typeof cliResultSchema>['screenshot'] | z.infer<typeof cliResultSchema>['favicon'],
  staging: string,
  assetRoot: string,
  id: string,
  captureId: string,
) {
  if (!artifact) return undefined;
  const stagingReal = `${await realpath(staging)}${sep}`;
  const sourceReal = await realpath(artifact.path);
  if (!sourceReal.startsWith(stagingReal)) fail(`CLI artifact is outside staging: ${artifact.path}`);
  const file = await stat(sourceReal);
  if (!file.isFile() || file.size !== artifact.bytes || file.size === 0)
    fail(`CLI artifact bytes do not match: ${artifact.path}`);
  const expectedMime: Record<string, string> = {
    png: 'image/png',
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    ico: 'image/x-icon',
  };
  const format = artifact.format === 'jpg' ? 'jpeg' : artifact.format;
  let actualFormat: string | undefined;
  let actualWidth: number | undefined;
  let actualHeight: number | undefined;
  if (format === 'ico') {
    const bytes = await readFile(sourceReal);
    const dimensions = inspectIcoDimensions(bytes);
    if (dimensions) {
      actualFormat = 'ico';
      actualWidth = dimensions.width;
      actualHeight = dimensions.height;
    }
  } else {
    const metadata = await sharp(sourceReal).metadata();
    actualFormat = metadata.format;
    actualWidth = metadata.width;
    actualHeight = metadata.height;
  }
  if (
    actualFormat !== format ||
    actualWidth !== artifact.width ||
    actualHeight !== artifact.height ||
    expectedMime[artifact.format] !== artifact.mimeType
  )
    fail(`CLI artifact dimensions or type do not match: ${artifact.path}`);
  const relativePath = `${id}/${captureId}/${basename(sourceReal)}`;
  const destination = join(assetRoot, relativePath);
  await mkdir(resolve(destination, '..'), { recursive: true });
  await copyFile(sourceReal, destination);
  return {
    path: relativePath,
    format: artifact.format,
    mimeType: artifact.mimeType,
    width: artifact.width,
    height: artifact.height,
    bytes: artifact.bytes,
    ...('sourceUrl' in artifact ? { sourceUrl: artifact.sourceUrl } : {}),
  };
}

async function acquireAssets(retry = false) {
  const id = required(values.id, 'id');
  const current = await load(id);
  const assetRoot = resolve(values['asset-root'] ?? 'src/content-assets/tools');
  const existing = current.shared.assets?.candidate;
  if (
    existing?.status === 'complete' &&
    existing.url === current.shared.website &&
    !values.headed &&
    values.delay === undefined
  ) {
    const files = [existing.screenshot, existing.favicon].filter(Boolean);
    if (
      (
        await Promise.all(
          files.map(async (item: { path: string }) => {
            try {
              return (await stat(join(assetRoot, item.path))).isFile();
            } catch {
              return false;
            }
          }),
        )
      ).every(Boolean)
    ) {
      process.stdout.write(JSON.stringify({ ...existing, reused: true }));
      return;
    }
  }
  const requested = values.only && ['screenshot', 'favicon'].includes(values.only) ? values.only : undefined;
  const command =
    requested ??
    (retry && existing?.screenshot && !existing.favicon
      ? 'favicon'
      : retry && existing?.favicon && !existing.screenshot
        ? 'screenshot'
        : 'capture');
  const staging = await mkdtemp(join(tmpdir(), 'aigotools-assets-'));
  try {
    const delay = values.delay === undefined ? 60_000 : Number(values.delay);
    if (!Number.isInteger(delay) || delay < 0 || delay > 120_000) fail('--delay must be an integer from 0 to 120000');
    const timeout = values.timeout === undefined ? undefined : Number(values.timeout);
    if (timeout !== undefined && (!Number.isInteger(timeout) || timeout < 1_000 || timeout > 120_000))
      fail('--timeout must be an integer from 1000 to 120000');
    const locale = values.locale;
    if (locale !== undefined && !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(locale))
      fail('--locale must use a language tag such as en-US');
    const params = {
      format: 'webp',
      width: 1600,
      height: 900,
      clean: true,
      ...(values.headed ? { headed: true } : {}),
      delay,
      ...(timeout !== undefined ? { timeout } : {}),
      ...(locale !== undefined ? { locale } : {}),
    };
    const installed = JSON.parse(await readFile(resolve('node_modules/@junpenn/screenshot-cli/package.json'), 'utf8'));
    if (installed.version !== '0.1.2')
      fail(`Expected @junpenn/screenshot-cli 0.1.2, found ${installed.version ?? 'unknown'}`);
    const runner = process.env.AIGOTOOLS_SCREENSHOT_CLI ?? resolve('node_modules/.bin/screenshot-cli');
    const args = [
      command,
      current.shared.website,
      '--output-dir',
      staging,
      '--format',
      params.format,
      '--width',
      String(params.width),
      '--height',
      String(params.height),
      '--clean',
      '--json',
    ];
    if (values.headed) args.push('--headed');
    args.push('--delay', String(delay));
    if (timeout !== undefined) args.push('--timeout', String(timeout));
    let executionEnv = process.env;
    if (locale) {
      const browserProfile = join(staging, 'browser-profile');
      await mkdir(join(browserProfile, 'Default'), { recursive: true });
      await writeFile(join(browserProfile, 'Local State'), JSON.stringify({ intl: { app_locale: locale } }));
      await writeFile(
        join(browserProfile, 'Default', 'Preferences'),
        JSON.stringify({ intl: { accept_languages: `${locale},en` }, translate: { enabled: false } }),
      );
      args.push('--user-data-dir', browserProfile);
      const environmentLocale = `${locale.replace('-', '_')}.UTF-8`;
      executionEnv = { ...process.env, LANG: environmentLocale, LC_ALL: environmentLocale };
    }
    const execution = spawnSync(runner, args, { encoding: 'utf8', env: executionEnv });
    if (execution.error) fail(`screenshot CLI unavailable: ${execution.error.message}`);
    let parsed: unknown;
    try {
      parsed = JSON.parse(execution.stdout);
    } catch {
      fail(`screenshot CLI returned invalid JSON (exit ${execution.status ?? 'unknown'})`);
    }
    const result = validate(cliResultSchema, parsed);
    if (execution.status === null)
      fail(`screenshot CLI did not return an exit code${execution.signal ? ` (${execution.signal})` : ''}`);
    if ((execution.status === 0) !== result.success)
      fail(`screenshot CLI exit code ${execution.status} contradicts success=${result.success}`);
    const captureId = `${Date.now().toString(36)}-${fingerprint(`${id}:${result.finalUrl ?? result.url}:${command}`)}`;
    const screenshot =
      (await verifyAndStoreArtifact(result.screenshot, staging, assetRoot, id, captureId)) ??
      (retry ? existing?.screenshot : undefined);
    const favicon =
      (await verifyAndStoreArtifact(result.favicon, staging, assetRoot, id, captureId)) ??
      (retry ? existing?.favicon : undefined);
    const status = result.success && screenshot && favicon ? 'complete' : screenshot || favicon ? 'partial' : 'failed';
    const candidate = validate(assetCaptureSchema, {
      captureId,
      status,
      exitCode: execution.status,
      url: current.shared.website,
      finalUrl: result.finalUrl ?? existing?.finalUrl ?? null,
      capturedAt: new Date().toISOString(),
      cli: { package: '@junpenn/screenshot-cli', version: '0.1.2', command, params },
      ...(screenshot ? { screenshot } : {}),
      ...(favicon ? { favicon } : {}),
      errors: result.errors,
      visualReview: {
        status: 'pending',
        note: 'Check for blank, error, login, interstitial, or obstructed pages before approval.',
      },
    });
    current.shared.assets = { ...current.shared.assets, candidate };
    validate(toolSharedSchema, current.shared);
    await writeFile(join(current.dir, '_shared.yml'), YAML.stringify(current.shared));
    process.stdout.write(JSON.stringify(candidate));
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

async function retryAssets() {
  await acquireAssets(true);
}

async function selectAssets() {
  const id = required(values.id, 'id');
  const captureId = required(values['candidate-id'], 'candidate-id');
  const current = await load(id);
  const candidate = current.shared.assets?.candidate;
  if (!candidate || candidate.captureId !== captureId) fail(`Unknown asset candidate for Tool ${id}: ${captureId}`);
  if (candidate.status !== 'complete' || !candidate.screenshot || !candidate.favicon)
    fail(`Tool ${id} asset candidate ${captureId} is not complete`);
  const assetRoot = resolve(values['asset-root'] ?? 'src/content-assets/tools');
  for (const artifact of [candidate.screenshot, candidate.favicon]) {
    const file = await stat(join(assetRoot, artifact.path)).catch(() => undefined);
    if (!file?.isFile() || file.size !== artifact.bytes)
      fail(`Tool ${id} asset candidate file is missing or changed: ${artifact.path}`);
  }
  const shared = validate(toolSharedSchema, {
    ...current.shared,
    assets: { ...current.shared.assets, approved: candidate },
    workflow: { status: 'candidate', revision: Number(current.shared.workflow.revision) + 1 },
    review: undefined,
    publishedAt: undefined,
  });
  const locale = validate(toolLocaleSchema, current.locale);
  await validateToolRecords(id, shared, locale);
  const diff = recordDiff(
    { shared: current.shared, locale: current.locale },
    { shared: shared as Json, locale: locale as Json },
  );
  if (!values['dry-run']) await writeFile(join(current.dir, '_shared.yml'), YAML.stringify(shared));
  writeResult({
    id,
    revision: shared.workflow.revision,
    status: 'candidate',
    saved: !values['dry-run'],
    approvedCaptureId: captureId,
    route: toolRoute(shared.category, locale.slug),
    diff,
    validation: toolValidation(),
  });
}

async function productionList() {
  const ids = await contentDirectoryIds(root);
  const published = [];
  for (const id of ids) {
    try {
      const current = await load(id);
      if (current.shared.workflow?.status === 'published') published.push(id);
    } catch {}
  }
  process.stdout.write(JSON.stringify(published));
}

async function readCatalog() {
  return validate(catalogSchema, JSON.parse(await readFile(resolve(required(values.catalog, 'catalog')), 'utf8')));
}

async function proposePlan() {
  const catalog = await readCatalog();
  const selection = validate(launchSelectionSchema, await input());
  const records = new Map(catalog.records.map((record) => [record.source_record_id, record]));
  const seen = new Set<string>();
  const candidates = selection.candidates.map((choice) => {
    if (seen.has(choice.sourceRecordId)) fail(`Duplicate selection: ${choice.sourceRecordId}`);
    seen.add(choice.sourceRecordId);
    const record = records.get(choice.sourceRecordId);
    if (!record) fail(`Unknown source record: ${choice.sourceRecordId}`);
    return {
      sourceRecordId: record.source_record_id,
      source: record.source,
      phase: record.phase,
      category: record.category,
      subcategory: record.subcategory,
      scenario: record.scenario,
      titleCandidates: record.title_candidates,
      recommendedCount: record.recommended_count,
      rationale: choice.rationale,
      riskDisposition: choice.riskDisposition,
      toolResearchStatus: 'pending',
      contentStatus: 'candidate',
    };
  });
  const proposal = { status: 'proposed', approved: false, candidates };
  const output = resolve(required(values.output, 'output'));
  await mkdir(resolve(output, '..'), { recursive: true });
  await writeFile(output, YAML.stringify(proposal));
  process.stdout.write(JSON.stringify({ status: 'proposed', approved: false, candidates: candidates.length, output }));
}

async function planStatistics() {
  const catalogPath = resolve(values.catalog ?? 'docs/content-plan/catalog.json');
  const catalog = validate(catalogSchema, JSON.parse(await readFile(catalogPath, 'utf8')));
  const records = new Map(catalog.records.map((record) => [record.source_record_id, record]));
  const linked = new Map<string, { scenarioId: string; status: 'candidate' | 'rejected' | 'approved' | 'published' }>();

  for (const scenarioId of await contentDirectoryIds(scenarioRoot)) {
    const shared = validate(
      scenarioSharedSchema,
      YAML.parse(await readFile(join(scenarioRoot, scenarioId, '_shared.yml'), 'utf8')),
    );
    if (!shared.sourceRecordId) continue;
    const record = records.get(shared.sourceRecordId);
    if (!record) fail(`Scenario ${scenarioId} references unknown source record: ${shared.sourceRecordId}`);
    if (record.category !== shared.category.primary || record.subcategory !== shared.category.secondary)
      fail(
        `Scenario ${scenarioId} category does not match source record ${shared.sourceRecordId}: ` +
          `${shared.category.primary} / ${shared.category.secondary}`,
      );
    if (linked.has(shared.sourceRecordId)) fail(`Duplicate Scenario source record link: ${shared.sourceRecordId}`);
    linked.set(shared.sourceRecordId, { scenarioId, status: shared.workflow.status });
  }

  const proposalPath = resolve(values.proposal ?? 'src/content/planning/phase-one-proposal.yml');
  let proposedIds: string[] = [];
  try {
    const proposal = YAML.parse(await readFile(proposalPath, 'utf8')) as { candidates?: { sourceRecordId?: string }[] };
    proposedIds = (proposal.candidates ?? []).flatMap((candidate) =>
      candidate.sourceRecordId && records.has(candidate.sourceRecordId) ? [candidate.sourceRecordId] : [],
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const proposalOrder = new Map(proposedIds.map((id, index) => [id, index]));
  const phaseOrder = (phase: string) => (phase === 'P1' ? 0 : phase === 'P2' ? 1 : 2);
  const orderedRecords = (items: typeof catalog.records) =>
    [...items].sort((left, right) => {
      const leftActive = ['candidate', 'approved'].includes(linked.get(left.source_record_id)?.status ?? '') ? 0 : 1;
      const rightActive = ['candidate', 'approved'].includes(linked.get(right.source_record_id)?.status ?? '') ? 0 : 1;
      if (leftActive !== rightActive) return leftActive - rightActive;
      const leftProposal = proposalOrder.get(left.source_record_id) ?? Number.MAX_SAFE_INTEGER;
      const rightProposal = proposalOrder.get(right.source_record_id) ?? Number.MAX_SAFE_INTEGER;
      if (leftProposal !== rightProposal) return leftProposal - rightProposal;
      return phaseOrder(left.phase) - phaseOrder(right.phase) || left.source.row - right.source.row;
    });

  const categories = catalog.categories.map((category) => {
    const categoryRecords = catalog.records.filter((record) => record.category === category.name);
    const completed = categoryRecords.filter(
      (record) => linked.get(record.source_record_id)?.status === 'published',
    ).length;
    const next = orderedRecords(
      categoryRecords.filter((record) => {
        const status = linked.get(record.source_record_id)?.status;
        return status !== 'published' && status !== 'rejected';
      }),
    )[0];
    const nextLink = next ? linked.get(next.source_record_id) : undefined;
    return {
      primaryCategory: category.name,
      completed,
      unfinished: categoryRecords.length - completed,
      nextCandidate: next
        ? {
            sourceRecordId: next.source_record_id,
            phase: next.phase,
            secondaryCategory: next.subcategory,
            scenario: next.scenario.en,
            status: nextLink?.status ?? 'unstarted',
            selection: nextLink ? 'in-progress' : proposalOrder.has(next.source_record_id) ? 'planned' : 'backlog',
          }
        : null,
    };
  });

  writeResult({
    scope: 'catalog',
    completionRule: 'A catalog Scenario is complete only when its linked local Scenario is published.',
    totals: {
      primaryCategories: categories.length,
      completed: categories.reduce((sum, category) => sum + category.completed, 0),
      unfinished: categories.reduce((sum, category) => sum + category.unfinished, 0),
    },
    categories,
  });
}

type WorkflowStatus = 'candidate' | 'rejected' | 'approved' | 'published';

const reportingBucket = (status: WorkflowStatus) =>
  status === 'published' ? 'published' : status === 'candidate' ? 'localPreview' : 'unpublished';

async function planStatus() {
  const catalogPath = resolve(values.catalog ?? 'docs/content-plan/catalog.json');
  const catalog = validate(catalogSchema, JSON.parse(await readFile(catalogPath, 'utf8')));
  const scenarioContentRoot = resolve(values['scenario-root'] ?? 'src/content/scenarios');
  const toolContentRoot = resolve(values['tool-root'] ?? 'src/content/tools');
  const records = new Map(catalog.records.map((record) => [record.source_record_id, record]));
  const integrityWarnings: string[] = [];

  const scenarioItems = [] as {
    id: string;
    name: string;
    primaryCategory: string;
    secondaryCategory: string;
    status: WorkflowStatus;
    bucket: 'published' | 'localPreview' | 'unpublished';
    sourceRecordId?: string;
  }[];
  const linkedCatalogIds = new Set<string>();
  for (const id of await contentDirectoryIds(scenarioContentRoot)) {
    const shared = validate(
      scenarioSharedSchema,
      YAML.parse(await readFile(join(scenarioContentRoot, id, '_shared.yml'), 'utf8')),
    );
    let name = id;
    try {
      const locale = YAML.parse(await readFile(join(scenarioContentRoot, id, 'en.yml'), 'utf8')) as { title?: string };
      name = locale.title ?? id;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    let validSourceRecordId: string | undefined;
    if (shared.sourceRecordId) {
      const record = records.get(shared.sourceRecordId);
      if (!record) integrityWarnings.push(`Scenario ${id} references unknown source record: ${shared.sourceRecordId}`);
      else if (record.category !== shared.category.primary || record.subcategory !== shared.category.secondary)
        integrityWarnings.push(`Scenario ${id} category does not match source record ${shared.sourceRecordId}`);
      else if (linkedCatalogIds.has(shared.sourceRecordId))
        integrityWarnings.push(`Duplicate Scenario source record link: ${shared.sourceRecordId}`);
      else {
        linkedCatalogIds.add(shared.sourceRecordId);
        validSourceRecordId = shared.sourceRecordId;
      }
    }
    scenarioItems.push({
      id,
      name,
      primaryCategory: shared.category.primary,
      secondaryCategory: shared.category.secondary,
      status: shared.workflow.status,
      bucket: reportingBucket(shared.workflow.status),
      sourceRecordId: validSourceRecordId,
    });
  }

  const toolItems = [] as {
    id: string;
    name: string;
    category: string;
    status: WorkflowStatus;
    bucket: 'published' | 'localPreview' | 'unpublished';
  }[];
  for (const id of await contentDirectoryIds(toolContentRoot)) {
    const shared = validate(
      toolSharedSchema,
      YAML.parse(await readFile(join(toolContentRoot, id, '_shared.yml'), 'utf8')),
    );
    let name = id;
    try {
      const locale = YAML.parse(await readFile(join(toolContentRoot, id, 'en.yml'), 'utf8')) as {
        name?: string;
        title?: string;
      };
      name = locale.name ?? locale.title ?? id;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    toolItems.push({
      id,
      name,
      category: shared.category,
      status: shared.workflow.status,
      bucket: reportingBucket(shared.workflow.status),
    });
  }

  const countBuckets = (items: { bucket: 'published' | 'localPreview' | 'unpublished'; status: WorkflowStatus }[]) => ({
    total: items.length,
    published: items.filter((item) => item.bucket === 'published').length,
    localPreview: items.filter((item) => item.bucket === 'localPreview').length,
    unpublished: items.filter((item) => item.bucket === 'unpublished').length,
    workflow: {
      candidate: items.filter((item) => item.status === 'candidate').length,
      approved: items.filter((item) => item.status === 'approved').length,
      rejected: items.filter((item) => item.status === 'rejected').length,
      published: items.filter((item) => item.status === 'published').length,
    },
  });

  const scenarioCategories = catalog.categories.map((category) => {
    const local = scenarioItems.filter((item) => item.primaryCategory === category.name);
    const pool = catalog.records.filter((record) => record.category === category.name);
    const completed = pool.filter((record) => {
      const item = scenarioItems.find((scenario) => scenario.sourceRecordId === record.source_record_id);
      return item?.status === 'published';
    }).length;
    return {
      category: category.name,
      scenarios: countBuckets(local),
      candidatePool: { total: pool.length, completed, unfinished: pool.length - completed },
    };
  });
  const toolCategoryOrder = [...new Set(toolItems.map((item) => item.category))].sort();
  const toolCategories = toolCategoryOrder.map((category) => ({
    category,
    tools: countBuckets(toolItems.filter((item) => item.category === category)),
  }));

  const unwrittenRecords = catalog.records
    .filter((record) => !linkedCatalogIds.has(record.source_record_id))
    .sort((left, right) =>
      left.phase === right.phase ? left.source.row - right.source.row : left.phase === 'P1' ? -1 : 1,
    );
  const nextRound = catalog.categories.flatMap((category) => {
    const record = unwrittenRecords.find((candidate) => candidate.category === category.name);
    if (!record) return [];
    return [
      {
        sourceRecordId: record.source_record_id,
        phase: record.phase,
        category: record.category,
        secondaryCategory: record.subcategory,
        scenario: record.scenario,
        proposedTitle: record.title_candidates[0],
        titleCandidates: record.title_candidates,
        status: 'unstarted',
        selection: 'first-unwritten-per-primary-category',
      },
    ];
  });
  const completed = catalog.records.filter((record) =>
    scenarioItems.some((item) => item.sourceRecordId === record.source_record_id && item.status === 'published'),
  ).length;

  writeResult({
    generatedAt: new Date().toISOString(),
    integrityWarnings,
    definitions: {
      published: 'workflow.status is published',
      localPreview: 'workflow.status is candidate',
      unpublished: 'workflow.status is approved or rejected',
      candidatePoolCompleted: 'catalog record linked by sourceRecordId to a published local Scenario',
    },
    scenarios: { summary: countBuckets(scenarioItems), items: scenarioItems, categories: scenarioCategories },
    tools: { summary: countBuckets(toolItems), items: toolItems, categories: toolCategories },
    candidatePool: { total: catalog.records.length, completed, unfinished: catalog.records.length - completed },
    nextRound,
  });
}

async function taxonomyImpact() {
  const catalog = await readCatalog();
  const change = validate(taxonomyChangeSchema, await input());
  const ids = change.operation === 'merge-scenarios' ? change.sourceRecordIds : [change.sourceRecordId];
  if (new Set(ids).size !== ids.length) fail('Affected source records must be unique');
  if (change.operation === 'merge-scenarios' && !ids.includes(change.targetSourceRecordId))
    fail('Merge target must be one of the source records');
  const records = ids.map(
    (id) => catalog.records.find((item) => item.source_record_id === id) ?? fail(`Unknown source record: ${id}`),
  );
  if (change.operation === 'move-scenario') {
    const target = catalog.categories.find((item) => item.name === change.toCategory);
    if (!target?.subcategories.includes(change.toSubcategory))
      fail(`Unknown target category path: ${change.toCategory} / ${change.toSubcategory}`);
  }
  const details = {
    operation: change.operation,
    affectedSourceRecordIds: ids,
    records: records.map((record) => ({
      sourceRecordId: record.source_record_id,
      category: record.category,
      subcategory: record.subcategory,
      scenario: record.scenario,
    })),
    ...(change.operation === 'move-scenario'
      ? {
          from: { category: records[0]!.category, subcategory: records[0]!.subcategory },
          to: { category: change.toCategory, subcategory: change.toSubcategory },
        }
      : {}),
    ...(change.operation === 'merge-scenarios'
      ? { targetSourceRecordId: change.targetSourceRecordId, rationale: change.rationale }
      : {}),
    ...(change.operation === 'delete-scenario' ? { rationale: change.rationale } : {}),
  };
  return {
    ...details,
    confirmationToken: createHash('sha256').update(JSON.stringify(details)).digest('hex').slice(0, 12),
  };
}

async function showTaxonomyImpact() {
  process.stdout.write(JSON.stringify(await taxonomyImpact()));
}

async function applyTaxonomyChange() {
  const impact = await taxonomyImpact();
  if (values['confirm-token'] !== impact.confirmationToken)
    fail('Confirmation token does not match the current impact preview');
  const output = resolve(required(values.output, 'output'));
  await mkdir(output, { recursive: true });
  const change = validate(taxonomyChangeSchema, await input());
  const overlay =
    change.operation === 'move-scenario'
      ? {
          sourceRecordId: change.sourceRecordId,
          operation: change.operation,
          status: 'candidate',
          from: impact.from,
          to: impact.to,
        }
      : { ...change, status: 'candidate', affectedSourceRecordIds: impact.affectedSourceRecordIds };
  const filename =
    change.operation === 'merge-scenarios' ? `merge-${impact.confirmationToken}.yml` : `${change.sourceRecordId}.yml`;
  await writeFile(join(output, filename), YAML.stringify(overlay));
  process.stdout.write(
    JSON.stringify({
      status: 'candidate',
      affectedSourceRecordIds: impact.affectedSourceRecordIds,
      output: join(output, filename),
    }),
  );
}

async function loadScenario(id: string) {
  const dir = join(scenarioRoot, id);
  return {
    dir,
    shared: YAML.parse(await readFile(join(dir, '_shared.yml'), 'utf8')),
    locale: YAML.parse(await readFile(join(dir, 'en.yml'), 'utf8')),
  };
}

async function validateToolReferences(toolIds: string[]) {
  const unique = [...new Set(toolIds)];
  if (unique.length !== toolIds.length) fail('Tool references must be unique');
  for (const toolId of unique) {
    try {
      const tool = await load(toolId);
      const shared = validate(toolSharedSchema, tool.shared);
      const locale = validate(toolLocaleSchema, tool.locale);
      validate(toolPageContentSchema, { shared, locale });
      if (!['candidate', 'published'].includes(shared.workflow.status))
        fail(`Tool is not available on a formal route: ${toolId}`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') fail(`Unknown tool: ${toolId}`);
      throw error;
    }
  }
  return unique;
}

async function formalToolIds() {
  const result = new Set<string>();
  const records: { id: string; shared: z.infer<typeof toolSharedSchema> }[] = [];
  const ids = await contentDirectoryIds(root);
  for (const id of ids) {
    try {
      const tool = await load(id);
      const shared = validate(toolSharedSchema, tool.shared);
      const locale = validate(toolLocaleSchema, tool.locale);
      validate(toolPageContentSchema, { shared, locale });
      if (['candidate', 'published'].includes(shared.workflow.status)) {
        result.add(id);
        records.push({ id, shared });
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  for (const record of records) validateToolAlternativeReferences(record.id, record.shared, result);
  return result;
}

async function formalScenarioIds(extraId?: string) {
  const result = new Set<string>();
  const ids = await contentDirectoryIds(scenarioRoot);
  for (const id of ids) {
    try {
      const scenario = await loadScenario(id);
      const shared = validate(scenarioSharedSchema, scenario.shared);
      if (['candidate', 'published'].includes(shared.workflow.status)) result.add(id);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  if (extraId) result.add(extraId);
  return result;
}

async function validateStructuredScenarioRecords(
  id: string,
  shared: z.infer<typeof scenarioSharedSchema>,
  locale: z.infer<typeof scenarioLocaleSchema>,
) {
  validateScenarioPageReferences(id, shared, locale, await formalToolIds(), await formalScenarioIds(id));
}

function validateTitleCount(title: string, toolCount: number) {
  const counts = [...title.matchAll(/\b(\d+)\b/g)]
    .map((match) => Number(match[1]))
    .filter((count) => count < 2000 || count > 2099);
  for (const count of counts)
    if (count !== toolCount)
      fail(`title count ${count} does not match ${toolCount} referenced tool${toolCount === 1 ? '' : 's'}`);
}

async function validateScenarioBlocks(
  blocks: z.infer<typeof scenarioLocaleSchema>['blocks'],
  scenarioToolIds: string[],
  currentId: string,
) {
  const allowed = new Set(scenarioToolIds);
  for (const block of blocks) {
    let toolIds: string[] = [];
    if (block.type === 'QuickPicks')
      toolIds = block.items?.map((item) => item.toolId) ?? block.groups?.flatMap((group) => group.toolIds) ?? [];
    if (block.type === 'ComparisonTable') toolIds = block.toolIds;
    if (block.type === 'RelatedTools') toolIds = block.pinnedToolIds;
    if (block.type === 'ToolDetails') toolIds = block.items?.map((item) => item.toolId) ?? block.toolIds ?? [];
    if (block.type === 'Workflow') toolIds = [...new Set(block.stages.map((stage) => stage.toolId))];
    if (block.type === 'DecisionGuide') toolIds = block.choices.flatMap((choice) => choice.toolIds);
    if (new Set(toolIds).size !== toolIds.length) fail(`Block ${block.id} contains duplicate tool references`);
    for (const toolId of toolIds)
      if (!allowed.has(toolId)) fail(`Block ${block.id} tool ${toolId} is not a Scenario tool reference`);
    if (block.type === 'ComparisonTable')
      for (const dimension of block.dimensions) {
        if (!dimension.values) continue;
        const keys = Object.keys(dimension.values);
        if (keys.length !== block.toolIds.length || block.toolIds.some((toolId) => !keys.includes(toolId)))
          fail(`Comparison dimension ${dimension.label} must define exactly the ordered tools`);
      }
    if (block.type === 'RelatedScenarios')
      for (const scenarioId of block.pinnedScenarioIds) {
        if (scenarioId === currentId) fail(`Related Scenario block ${block.id} cannot reference itself`);
        try {
          await loadScenario(scenarioId);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === 'ENOENT') fail(`Unknown related Scenario: ${scenarioId}`);
          throw error;
        }
      }
  }
}

async function createScenario() {
  const raw = await input();
  const data = validate(newScenarioInputSchema, raw);
  const toolIds = await validateToolReferences(data.toolIds);
  validateTitleCount(data.title, toolIds.length);
  const id = data.slug;
  await validateScenarioBlocks(data.blocks, toolIds, id);
  try {
    await loadScenario(id);
    fail(`Scenario already exists: ${id}`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const dir = join(scenarioRoot, id);
  const shared = validate(scenarioSharedSchema, {
    id,
    ...(data.sourceRecordId ? { sourceRecordId: data.sourceRecordId } : {}),
    category: data.category,
    toolIds,
    workflow: { status: 'candidate', revision: 1 },
  });
  const {
    category: _category,
    sourceRecordId: _sourceRecordId,
    toolIds: _toolIds,
    locale: _locale,
    ...localized
  } = data;
  const locale = validate(scenarioLocaleSchema, { locale: 'en', ...localized });
  await validateStructuredScenarioRecords(id, shared, locale);
  await validateUniqueRouteSlug('Scenario', id, locale.slug);
  const publicationGaps = await scenarioPublicationGapsFor(shared, locale);
  const diff = recordDiff({}, { shared: shared as Json, locale: locale as Json });
  if (!values['dry-run']) {
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, '_shared.yml'), YAML.stringify(shared));
    await writeFile(join(dir, 'en.yml'), YAML.stringify(locale));
  }
  writeResult({
    id,
    locale: 'en',
    revision: 1,
    status: 'candidate',
    saved: !values['dry-run'],
    toolCount: toolIds.length,
    route: scenarioPath(shared.category.primary, locale.slug),
    diff,
    validation: { schema: 'valid', references: 'valid', publicationGaps },
  });
}

async function reviseScenario() {
  const id = required(values.id, 'id');
  const changes = await input();
  const current = await loadScenario(id);
  const nested =
    'shared' in changes ||
    (typeof changes.locale === 'object' && changes.locale !== null && !Array.isArray(changes.locale));
  if (nested) {
    const unknown = Object.keys(changes).filter((key) => !['shared', 'locale'].includes(key));
    if (unknown.length) fail(`Invalid input: unknown revision fields: ${unknown.join(', ')}`);
  }
  const sharedChanges = (nested ? (changes.shared ?? {}) : {}) as Json;
  const localeChanges = (nested ? (changes.locale ?? {}) : changes) as Json;
  if ('locale' in localeChanges && localeChanges.locale !== 'en') fail('Invalid input: locale: expected "en"');
  const unknownShared = Object.keys(sharedChanges).filter(
    (key) => !['sourceRecordId', 'category', 'toolIds'].includes(key),
  );
  if (unknownShared.length) fail(`Invalid input: shared content cannot edit: ${unknownShared.join(', ')}`);
  const merged = validate(scenarioLocaleSchema, { ...current.locale, ...localeChanges, locale: 'en' });
  const requestedToolIds = Array.isArray(sharedChanges.toolIds)
    ? (sharedChanges.toolIds as string[])
    : current.shared.toolIds;
  const toolIds = await validateToolReferences(requestedToolIds);
  validateTitleCount(merged.title, toolIds.length);
  await validateScenarioBlocks(merged.blocks, toolIds, id);
  const shared = validate(scenarioSharedSchema, {
    ...current.shared,
    ...sharedChanges,
    toolIds,
    workflow: { status: 'candidate', revision: Number(current.shared.workflow.revision) + 1 },
    review: undefined,
    publishedAt: undefined,
  });
  await validateStructuredScenarioRecords(id, shared, merged);
  await validateUniqueRouteSlug('Scenario', id, merged.slug);
  const publicationGaps = await scenarioPublicationGapsFor(shared, merged);
  const diff = recordDiff(
    { shared: current.shared, locale: current.locale },
    { shared: shared as Json, locale: merged as Json },
  );
  if (!diff.length) fail('Scenario revision has no content changes');
  if (!values['dry-run']) {
    await writeFile(join(current.dir, '_shared.yml'), YAML.stringify(shared));
    await writeFile(join(current.dir, 'en.yml'), YAML.stringify(merged));
  }
  writeResult({
    id,
    locale: 'en',
    revision: shared.workflow.revision,
    status: 'candidate',
    saved: !values['dry-run'],
    route: scenarioPath(shared.category.primary, merged.slug),
    diff,
    validation: { schema: 'valid', references: 'valid', publicationGaps },
  });
}

async function previewScenario() {
  const id = required(values.id, 'id');
  const current = await loadScenario(id);
  validate(scenarioSharedSchema, current.shared);
  validate(scenarioLocaleSchema, current.locale);
  await validateToolReferences(current.shared.toolIds);
  const output = resolve(required(values.output, 'output'));
  execFileSync('npm', ['run', '--silent', 'build', '--', '--outDir', output], {
    cwd: process.cwd(),
    env: { ...process.env, CONTENT_ROOT: root, CONTENT_SCENARIO_ROOT: scenarioRoot, CONTENT_PREVIEW: 'true' },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  if (current.shared.cover?.candidates?.length)
    await cp(resolve(values['cover-root'] ?? 'src/content-assets/scenarios'), join(output, '_candidate-covers'), {
      recursive: true,
    });
  const route = scenarioPath(current.shared.category.primary, current.locale.slug);
  process.stdout.write(JSON.stringify({ id, output: join(output, ...route.slice(1).split('/'), 'index.html') }));
}

async function buildFormalRoute(kind: 'tool' | 'scenario') {
  const id = required(values.id, 'id');
  const output = resolve(required(values.output, 'output'));
  let route: string;
  let publicationGaps: string[] = [];
  if (kind === 'tool') {
    const current = await load(id);
    const shared = validate(toolSharedSchema, current.shared);
    const locale = validate(toolLocaleSchema, current.locale);
    await validateToolRecords(id, shared, locale);
    route = toolRoute(shared.category, locale.slug);
  } else {
    const current = await loadScenario(id);
    const shared = validate(scenarioSharedSchema, current.shared);
    const locale = validate(scenarioLocaleSchema, current.locale);
    await validateStructuredScenarioRecords(id, shared, locale);
    publicationGaps = await scenarioPublicationGapsFor(shared, locale);
    route = scenarioPath(shared.category.primary, locale.slug);
  }
  try {
    const buildEnvironment = { ...process.env, CONTENT_PREVIEW: 'true' } as NodeJS.ProcessEnv;
    if (values['content-root']) buildEnvironment.CONTENT_ROOT = root;
    if (values['scenario-root']) buildEnvironment.CONTENT_SCENARIO_ROOT = scenarioRoot;
    execFileSync('node_modules/.bin/astro', ['build', '--outDir', output], {
      cwd: process.cwd(),
      env: buildEnvironment,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const execution = error as { stdout?: Buffer | string; stderr?: Buffer | string };
    fail(`${String(execution.stdout ?? '')}${String(execution.stderr ?? '')}`.trim() || String(error));
  }
  writeResult({
    id,
    route,
    output: join(output, ...route.slice(1).split('/'), 'index.html'),
    validation: { schema: 'valid', references: 'valid', publicationGaps },
  });
}

async function renderTool() {
  await buildFormalRoute('tool');
}
async function renderScenario() {
  await buildFormalRoute('scenario');
}

function escapeXml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]!,
  );
}
function svgLines(value: string, maxCharacters: number, maxLines: number) {
  const words = value.trim().split(/\s+/);
  const lines: string[] = [];
  for (const word of words) {
    const current = lines.at(-1);
    if (!current || (current.length + word.length + 1 > maxCharacters && lines.length < maxLines)) lines.push(word);
    else lines[lines.length - 1] = `${current} ${word}`;
  }
  if (lines.length > maxLines)
    lines[maxLines - 1] = `${lines
      .slice(maxLines - 1)
      .join(' ')
      .slice(0, Math.max(1, maxCharacters - 1))
      .trimEnd()}…`;
  return lines.slice(0, maxLines);
}
function svgTspans(lines: string[], x: number, firstY: number, lineHeight: number) {
  return lines
    .map((line, index) => `<tspan x="${x}" y="${firstY + index * lineHeight}">${escapeXml(line)}</tspan>`)
    .join('');
}

async function addCoverCandidate(id: string, candidate: unknown, alt: string) {
  const current = await loadScenario(id);
  const coverCandidate = validate(coverCandidateSchema, candidate);
  current.shared.cover = {
    candidates: [...(current.shared.cover?.candidates ?? []), coverCandidate],
    ...(current.shared.cover?.selectedCandidateId
      ? { selectedCandidateId: current.shared.cover.selectedCandidateId }
      : {}),
  };
  current.shared.workflow = {
    ...current.shared.workflow,
    status: 'candidate',
    revision: Number(current.shared.workflow.revision) + 1,
  };
  delete current.shared.review;
  delete current.shared.publishedAt;
  current.locale.cover = { alts: { ...(current.locale.cover?.alts ?? {}), [coverCandidate.candidateId]: alt } };
  validate(scenarioSharedSchema, current.shared);
  validate(scenarioLocaleSchema, current.locale);
  await writeFile(join(current.dir, '_shared.yml'), YAML.stringify(current.shared));
  await writeFile(join(current.dir, 'en.yml'), YAML.stringify(current.locale));
  process.stdout.write(
    JSON.stringify({
      candidateId: coverCandidate.candidateId,
      width: coverCandidate.width,
      height: coverCandidate.height,
      aspectRatio: coverCandidate.aspectRatio,
      status: 'candidate',
    }),
  );
}

async function generateScenarioCover() {
  const id = required(values.id, 'id');
  const data = validate(generatedCoverInputSchema, await input());
  await loadScenario(id);
  const now = new Date().toISOString();
  const candidateId = `cover-${Date.now().toString(36)}-${fingerprint(`${id}:${data.theme}:${now}`)}`;
  const coverRoot = resolve(values['cover-root'] ?? 'src/content-assets/scenarios');
  const src = `${id}/${candidateId}.svg`;
  await mkdir(join(coverRoot, id), { recursive: true });
  const title = svgTspans(svgLines((await loadScenario(id)).locale.title, 25, 3), 190, 285, 82);
  const theme = svgTspans(svgLines(data.theme, 54, 2), 190, 590, 42);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><rect width="1600" height="900" fill="#ebe6dc"/><circle cx="1320" cy="180" r="260" fill="#d8a878"/><rect x="120" y="130" width="960" height="640" rx="48" fill="#1f2926"/><text fill="#f8f5ee" font-family="Arial,sans-serif" font-size="68" font-weight="700">${title}</text><text fill="#c8d1c9" font-family="Arial,sans-serif" font-size="28">${theme}</text><path d="M190 690h520" stroke="#d8a878" stroke-width="18"/></svg>`;
  await writeFile(join(coverRoot, src), svg);
  await addCoverCandidate(
    id,
    {
      candidateId,
      src,
      width: 1600,
      height: 900,
      aspectRatio: data.aspectRatio,
      focalPoint: data.focalPoint,
      provenance: {
        kind: 'generated',
        generator: 'aigotools editorial cover template v1',
        theme: data.theme,
        createdAt: now,
      },
      review: { status: 'candidate' },
    },
    data.alt,
  );
}

async function importScenarioCover() {
  const id = required(values.id, 'id');
  const data = validate(importedCoverInputSchema, await input());
  await loadScenario(id);
  const source = await realpath(resolve(data.path));
  const metadata = await sharp(source).metadata();
  if (data.provenance.kind === 'tool-approved-screenshot') {
    let tool;
    try {
      tool = await load(data.provenance.toolId);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') fail(`Unknown tool: ${data.provenance.toolId}`);
      throw error;
    }
    const approved = validate(toolSharedSchema, tool.shared).assets?.approved;
    if (!approved?.screenshot || approved.captureId !== data.provenance.captureId)
      fail(`Tool screenshot is not approved for capture ${data.provenance.captureId}`);
    const approvedSource = await realpath(
      join(resolve(values['asset-root'] ?? 'src/content-assets/tools'), approved.screenshot.path),
    );
    if (source !== approvedSource) fail('Imported file is not the approved Tool screenshot');
  }
  if (
    !metadata.width ||
    !metadata.height ||
    !metadata.format ||
    metadata.width !== data.width ||
    metadata.height !== data.height
  )
    fail(
      `Cover dimensions do not match the image: declared ${data.width}x${data.height}, actual ${metadata.width ?? '?'}x${metadata.height ?? '?'}`,
    );
  const now = new Date().toISOString();
  const candidateId = `cover-${Date.now().toString(36)}-${fingerprint(`${id}:${source}:${now}`)}`;
  const extension = metadata.format === 'jpeg' ? 'jpg' : metadata.format;
  const coverRoot = resolve(values['cover-root'] ?? 'src/content-assets/scenarios');
  const src = `${id}/${candidateId}.${extension}`;
  await mkdir(join(coverRoot, id), { recursive: true });
  await copyFile(source, join(coverRoot, src));
  await addCoverCandidate(
    id,
    {
      candidateId,
      src,
      width: metadata.width,
      height: metadata.height,
      aspectRatio: data.aspectRatio,
      focalPoint: data.focalPoint,
      provenance: data.provenance,
      review: { status: 'candidate' },
    },
    data.alt,
  );
}

async function reviewScenarioCover(status: 'approved' | 'rejected') {
  const id = required(values.id, 'id');
  const candidateId = required(values['candidate-id'], 'candidate-id');
  const current = await loadScenario(id);
  const candidates = current.shared.cover?.candidates ?? [];
  const index = candidates.findIndex((candidate: { candidateId: string }) => candidate.candidateId === candidateId);
  if (index < 0) fail(`Unknown cover candidate: ${candidateId}`);
  const reviewedAt = new Date().toISOString();
  const review =
    status === 'approved' ? { status, reviewedAt } : { status, reason: required(values.reason, 'reason'), reviewedAt };
  candidates[index] = { ...candidates[index], review };
  current.shared.cover = {
    candidates,
    ...(status === 'approved'
      ? { selectedCandidateId: candidateId }
      : current.shared.cover?.selectedCandidateId
        ? { selectedCandidateId: current.shared.cover.selectedCandidateId }
        : {}),
  };
  delete current.shared.review;
  delete current.shared.publishedAt;
  current.shared.workflow = {
    ...current.shared.workflow,
    status: 'candidate',
    revision: Number(current.shared.workflow.revision) + 1,
  };
  validate(scenarioSharedSchema, current.shared);
  await writeFile(join(current.dir, '_shared.yml'), YAML.stringify(current.shared));
  process.stdout.write(JSON.stringify({ id, candidateId, status }));
}

async function selectScenarioCover() {
  await reviewScenarioCover('approved');
}
async function rejectScenarioCover() {
  await reviewScenarioCover('rejected');
}

async function recordScenarioEvidence() {
  const id = required(values.id, 'id');
  try {
    const scenario = await loadScenario(id);
    validate(scenarioSharedSchema, scenario.shared);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') fail(`Unknown scenario: ${id}`);
    throw error;
  }
  const data = validate(experienceEvidenceInputSchema, await input());
  if (data.classification === 'task-run' && data.channel === 'unavailable')
    fail('unavailable channel cannot record a completed task');
  const authorized = new Set(data.authorizations.map((item) => item.action));
  const missingConfirmation = data.requestedActions.find((action) => !authorized.has(action));
  if (missingConfirmation) fail(`${missingConfirmation} requires separate operator confirmation`);
  const evidenceRoot = resolve(values['evidence-root'] ?? 'src/internal-evidence/scenarios');
  const recordId = `${new Date(data.capturedAt).toISOString().replace(/\D/g, '').slice(0, 14)}-${fingerprint(`${id}:${data.capturedAt}:${data.classification}`)}`;
  const screenshotDir = join(evidenceRoot, id, recordId);
  const screenshots = [];
  for (const [index, screenshot] of data.screenshots.entries()) {
    const source = await realpath(resolve(screenshot.path));
    const file = await stat(source);
    if (!file.isFile() || file.size === 0) fail(`Evidence screenshot is missing or empty: ${screenshot.path}`);
    const metadata = await sharp(source).metadata();
    if (!metadata.width || !metadata.height || !metadata.format)
      fail(`Evidence screenshot is not a readable image: ${screenshot.path}`);
    const filename = `${index + 1}-${slug(screenshot.pageTitle)}.${metadata.format === 'jpeg' ? 'jpg' : metadata.format}`;
    const relativePath = `${id}/${recordId}/${filename}`;
    await mkdir(screenshotDir, { recursive: true });
    await copyFile(source, join(evidenceRoot, relativePath));
    screenshots.push(
      validate(storedScreenshotSchema, {
        ...screenshot,
        path: relativePath,
        width: metadata.width,
        height: metadata.height,
        format: metadata.format,
        bytes: file.size,
        visibility: 'internal',
      }),
    );
  }
  const record = { ...data, screenshots, scenarioId: id, recordId };
  const recordPath = join(evidenceRoot, id, `${recordId}.yml`);
  await mkdir(resolve(recordPath, '..'), { recursive: true });
  await writeFile(recordPath, YAML.stringify(record));
  const status =
    data.classification === 'task-run'
      ? 'task-complete'
      : data.classification === 'interface-check'
        ? 'interface-observed'
        : 'gap-recorded';
  process.stdout.write(
    JSON.stringify({ id, recordId, status, screenshotCount: screenshots.length, record: recordPath }),
  );
}

async function scenarioPublicationGapsFor(
  shared: z.infer<typeof scenarioSharedSchema>,
  locale: z.infer<typeof scenarioLocaleSchema>,
) {
  const gaps: string[] = [];
  if (!locale.recommendations?.length) gaps.push('scenario-recommendations');
  for (const toolId of shared.toolIds) {
    try {
      const tool = await load(toolId);
      if (validate(toolSharedSchema, tool.shared).workflow.status !== 'published')
        gaps.push(`published-tool:${toolId}`);
    } catch {
      gaps.push(`published-tool:${toolId}`);
    }
  }
  const selected = shared.cover?.candidates.find(
    (candidate) => candidate.candidateId === shared.cover?.selectedCandidateId,
  );
  if (!selected || selected.review.status !== 'approved') gaps.push('approved-cover');
  else {
    if (!locale.cover?.alts[selected.candidateId]) gaps.push('cover-alt');
    try {
      const source = join(resolve(values['cover-root'] ?? 'src/content-assets/scenarios'), selected.src);
      const metadata = await sharp(source).metadata();
      if (metadata.width !== selected.width || metadata.height !== selected.height) gaps.push('cover-dimensions');
    } catch {
      try {
        const manifest = JSON.parse(await readFile(resolve('cdn-assets.json'), 'utf8')) as {
          assets?: Array<{ path?: string; sha256?: string; bytes?: number }>;
        };
        const publishedAsset = manifest.assets?.find((asset) => asset.path === `scenarios/${selected.src}`);
        if (!publishedAsset?.sha256 || !publishedAsset.bytes) gaps.push('cover-resource');
      } catch {
        gaps.push('cover-resource');
      }
    }
  }
  return [...new Set(gaps)];
}

async function scenarioPublicationGaps(current: Awaited<ReturnType<typeof loadScenario>>) {
  const shared = validate(scenarioSharedSchema, current.shared);
  const locale = validate(scenarioLocaleSchema, current.locale);
  return scenarioPublicationGapsFor(shared, locale);
}

async function reviewScenarioPublication() {
  const current = await loadScenario(required(values.id, 'id'));
  const structural = await scenarioPublicationGaps(current);
  const revision = Number(current.shared.workflow.revision);
  const approved = current.shared.review?.revision === revision;
  process.stdout.write(
    JSON.stringify({
      id: current.shared.id,
      kind: 'scenario',
      summary: current.locale.summary,
      revision,
      status: current.shared.workflow.status,
      changes: current.shared.review ? [`revision ${current.shared.review.revision} → ${revision}`] : ['new-content'],
      gaps: [...structural, ...(!approved ? ['manual-review', 'independent-value'] : [])],
    }),
  );
}

async function reviewToolPublication() {
  const current = await load(required(values.id, 'id'));
  const shared = validate(toolSharedSchema, current.shared);
  const locale = validate(toolLocaleSchema, current.locale);
  const revision = shared.workflow.revision;
  const approved = shared.review?.revision === revision;
  process.stdout.write(
    JSON.stringify({
      id: shared.id,
      kind: 'tool',
      summary: locale.summary,
      revision,
      status: shared.workflow.status,
      changes: shared.review ? [`revision ${shared.review.revision} → ${revision}`] : ['new-content'],
      gaps: approved ? [] : ['manual-review', 'independent-value'],
    }),
  );
}

async function applyApproval(kind: 'tool' | 'scenario', id: string, data: z.infer<typeof approvalInputSchema>) {
  const current = kind === 'tool' ? await load(id) : await loadScenario(id);
  const revision = Number(current.shared.workflow.revision);
  if (data.revision !== revision)
    fail(`${kind} ${id} revision ${data.revision} does not match current revision ${revision}`);
  if (kind === 'scenario') {
    const gaps = await scenarioPublicationGaps(current as Awaited<ReturnType<typeof loadScenario>>);
    if (gaps.length) fail(`Publication gaps: ${gaps.join(', ')}`);
  }
  current.shared.review = { ...data, approvedAt: new Date().toISOString() };
  current.shared.workflow = { ...current.shared.workflow, status: 'approved' };
  if (kind === 'tool') validate(toolSharedSchema, current.shared);
  else validate(scenarioSharedSchema, current.shared);
  await writeFile(join(current.dir, '_shared.yml'), YAML.stringify(current.shared));
}

async function approveTool() {
  const id = required(values.id, 'id');
  const data = validate(approvalInputSchema, await input());
  await applyApproval('tool', id, data);
  process.stdout.write(JSON.stringify({ id, revision: data.revision, status: 'approved' }));
}
async function approveScenario() {
  const id = required(values.id, 'id');
  const data = validate(approvalInputSchema, await input());
  await applyApproval('scenario', id, data);
  process.stdout.write(JSON.stringify({ id, revision: data.revision, status: 'approved' }));
}

async function publishEntity(kind: 'tool' | 'scenario') {
  const id = required(values.id, 'id');
  const requestedRevision = Number(required(values.revision, 'revision'));
  const current = kind === 'tool' ? await load(id) : await loadScenario(id);
  if (current.shared.workflow.status !== 'approved' || !current.shared.review) fail(`${kind} ${id} is not approved`);
  if (current.shared.review.revision !== requestedRevision || current.shared.workflow.revision !== requestedRevision)
    fail(`Approved revision does not match requested revision ${requestedRevision}`);
  if (kind === 'scenario') {
    const gaps = await scenarioPublicationGaps(current as Awaited<ReturnType<typeof loadScenario>>);
    if (gaps.length) fail(`Publication gaps: ${gaps.join(', ')}`);
  }
  current.shared.workflow.status = 'published';
  current.shared.publishedAt = new Date().toISOString();
  if (kind === 'tool') validate(toolSharedSchema, current.shared);
  else validate(scenarioSharedSchema, current.shared);
  await writeFile(join(current.dir, '_shared.yml'), YAML.stringify(current.shared));
  process.stdout.write(
    JSON.stringify({ id, revision: requestedRevision, status: 'published', deploymentAuthorized: false }),
  );
}

async function publishTool() {
  await publishEntity('tool');
}
async function publishScenario() {
  await publishEntity('scenario');
}

async function unpublishEntity(kind: 'tool' | 'scenario') {
  const id = required(values.id, 'id');
  const current = kind === 'tool' ? await load(id) : await loadScenario(id);
  if (current.shared.workflow.status !== 'published') fail(`${kind} ${id} is not published`);
  if (!current.shared.review || current.shared.review.revision !== current.shared.workflow.revision)
    fail(`${kind} ${id} has no approval for its current revision`);
  current.shared.workflow.status = 'approved';
  delete current.shared.publishedAt;
  const shared =
    kind === 'tool' ? validate(toolSharedSchema, current.shared) : validate(scenarioSharedSchema, current.shared);
  await writeFile(join(current.dir, '_shared.yml'), YAML.stringify(shared));
  process.stdout.write(
    JSON.stringify({ id, revision: shared.workflow.revision, status: 'approved', deploymentAuthorized: false }),
  );
}

async function unpublishTool() {
  await unpublishEntity('tool');
}
async function unpublishScenario() {
  await unpublishEntity('scenario');
}

async function batchApprove() {
  const data = validate(batchApprovalSchema, await input());
  for (const item of data.items) {
    const current = item.kind === 'tool' ? await load(item.id) : await loadScenario(item.id);
    if (current.shared.workflow.revision !== item.revision)
      fail(
        `${item.kind} ${item.id} revision ${item.revision} does not match current revision ${current.shared.workflow.revision}`,
      );
    if (item.kind === 'scenario') {
      const gaps = await scenarioPublicationGaps(current as Awaited<ReturnType<typeof loadScenario>>);
      if (gaps.length) fail(`Publication gaps for ${item.id}: ${gaps.join(', ')}`);
    }
  }
  for (const { kind, id, ...approval } of data.items) await applyApproval(kind, id, approval);
  process.stdout.write(
    JSON.stringify({ status: 'approved', items: data.items.map(({ kind, id, revision }) => ({ kind, id, revision })) }),
  );
}

async function buildPublication() {
  const output = resolve(required(values.output, 'output'));
  const coverRoot = resolve(values['cover-root'] ?? 'src/content-assets/scenarios');
  const publicStage = await mkdtemp(join(tmpdir(), 'aigotools-public-'));
  try {
    try {
      await cp(resolve('public'), publicStage, { recursive: true });
    } catch {}
    const ids = await contentDirectoryIds(scenarioRoot);
    for (const id of ids) {
      try {
        const current = await loadScenario(id);
        if (current.shared.workflow.status !== 'published') continue;
        const selected = current.shared.cover?.candidates.find(
          (candidate: { candidateId: string }) => candidate.candidateId === current.shared.cover.selectedCandidateId,
        );
        if (!selected) continue;
        const destination = join(publicStage, '_covers', selected.src);
        await mkdir(resolve(destination, '..'), { recursive: true });
        await copyFile(join(coverRoot, selected.src), destination);
      } catch {}
    }
    try {
      execFileSync('npm', ['run', '--silent', 'build', '--', '--outDir', output], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          CONTENT_ROOT: root,
          CONTENT_SCENARIO_ROOT: scenarioRoot,
          HOME_CONTENT_ROOT: homeRoot,
          CONTENT_PREVIEW: 'false',
          PUBLIC_DIR: publicStage,
          PUBLIC_SITE_URL: values['site-url'] ?? process.env.PUBLIC_SITE_URL ?? 'https://example.com',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      const execution = error as { stdout?: Buffer | string; stderr?: Buffer | string };
      fail(`${String(execution.stdout ?? '')}${String(execution.stderr ?? '')}`.trim() || String(error));
    }
    const htmlFiles = (await readdir(output, { recursive: true })).filter((path) => path.endsWith('.html'));
    const indexedPages = (
      await Promise.all(
        htmlFiles.map(async (sourcePath) =>
          (await readFile(join(output, sourcePath), 'utf8')).includes('data-pagefind-body'),
        ),
      )
    ).filter(Boolean).length;
    process.stdout.write(JSON.stringify({ status: 'built', output, indexedPages, deploymentAuthorized: false }));
  } finally {
    await rm(publicStage, { recursive: true, force: true });
  }
}

async function loadHome() {
  return validate(homeLocaleSchema, YAML.parse(await readFile(join(homeRoot, 'en.yml'), 'utf8')));
}

async function publishedScenarioMap() {
  const result = new Map<string, Awaited<ReturnType<typeof loadScenario>>>();
  const ids = await contentDirectoryIds(scenarioRoot);
  for (const id of ids) {
    try {
      const scenario = await loadScenario(id);
      if (validate(scenarioSharedSchema, scenario.shared).workflow.status === 'published') result.set(id, scenario);
    } catch {}
  }
  return result;
}

async function validateHomeReferences(data: z.infer<typeof homeInputSchema>) {
  const scenarios = await publishedScenarioMap();
  const featured = new Set<string>();
  for (const id of data.featuredScenarioIds) {
    if (featured.has(id)) fail(`Duplicate featured scenario: ${id}`);
    featured.add(id);
    if (!scenarios.has(id)) fail(`Featured scenario is not published: ${id}`);
  }
  const primaryNames = new Set<string>();
  const primarySlugs = new Set<string>();
  for (const category of data.categories) {
    if (primaryNames.has(category.primary)) fail(`Duplicate primary category: ${category.primary}`);
    primaryNames.add(category.primary);
    const categorySlug = slug(category.primary);
    if (primarySlugs.has(categorySlug)) fail(`Primary categories have the same URL slug: ${categorySlug}`);
    primarySlugs.add(categorySlug);
    const secondaryNames = new Set<string>();
    for (const secondary of category.secondary) {
      if (secondaryNames.has(secondary.name))
        fail(`Duplicate secondary category: ${category.primary} / ${secondary.name}`);
      secondaryNames.add(secondary.name);
      if (
        ![...scenarios.values()].some(
          (scenario) =>
            scenario.shared.category.primary === category.primary &&
            scenario.shared.category.secondary === secondary.name,
        )
      )
        fail(`Category has no published scenarios: ${category.primary} / ${secondary.name}`);
    }
  }
}

async function updateHome() {
  const data = validate(homeInputSchema, await input());
  await validateHomeReferences(data);
  let revision = 1;
  try {
    revision = (await loadHome()).revision + 1;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const home = validate(homeLocaleSchema, { locale: 'en', revision, status: 'candidate', ...data });
  await mkdir(homeRoot, { recursive: true });
  await writeFile(join(homeRoot, 'en.yml'), YAML.stringify(home));
  process.stdout.write(
    JSON.stringify({ locale: 'en', revision, status: 'candidate', featuredCount: data.featuredScenarioIds.length }),
  );
}

async function previewHome() {
  const home = await loadHome();
  await validateHomeReferences(home);
  const output = resolve(required(values.output, 'output'));
  try {
    execFileSync('npm', ['run', '--silent', 'build', '--', '--outDir', output], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        CONTENT_ROOT: root,
        CONTENT_SCENARIO_ROOT: scenarioRoot,
        HOME_CONTENT_ROOT: homeRoot,
        CONTENT_PREVIEW: 'true',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const execution = error as { stdout?: Buffer | string; stderr?: Buffer | string };
    fail(`${String(execution.stdout ?? '')}${String(execution.stderr ?? '')}`.trim() || String(error));
  }
  const scenarios = await publishedScenarioMap();
  const coverRoot = resolve(values['cover-root'] ?? 'src/content-assets/scenarios');
  for (const scenario of scenarios.values()) {
    const selected = scenario.shared.cover?.candidates.find(
      (candidate: { candidateId: string }) => candidate.candidateId === scenario.shared.cover.selectedCandidateId,
    );
    if (!selected) continue;
    const destination = join(output, '_covers', selected.src);
    await mkdir(resolve(destination, '..'), { recursive: true });
    await copyFile(join(coverRoot, selected.src), destination);
  }
  process.stdout.write(
    JSON.stringify({ revision: home.revision, status: home.status, output: join(output, 'index.html') }),
  );
}

async function approveHome() {
  const revision = Number(required(values.revision, 'revision'));
  const home = await loadHome();
  await validateHomeReferences(home);
  if (home.revision !== revision) fail(`Home revision ${revision} does not match current revision ${home.revision}`);
  const approved = validate(homeLocaleSchema, { ...home, status: 'approved', approvedRevision: revision });
  await writeFile(join(homeRoot, 'en.yml'), YAML.stringify(approved));
  process.stdout.write(JSON.stringify({ revision, status: 'approved', deploymentAuthorized: false }));
}

const commands: Record<string, () => Promise<void>> = {
  'tool:create': create,
  'tool:revise': revise,
  'tool:reject': reject,
  'tool:show': show,
  'tool:preview': preview,
  'tool:render': renderTool,
  'tool:production-list': productionList,
  'tool:assets-acquire': acquireAssets,
  'tool:assets-retry': retryAssets,
  'tool:assets-select': selectAssets,
  'scenario:create': createScenario,
  'scenario:revise': reviseScenario,
  'scenario:preview': previewScenario,
  'scenario:render': renderScenario,
  'scenario:evidence-record': recordScenarioEvidence,
  'scenario:cover-generate': generateScenarioCover,
  'scenario:cover-import': importScenarioCover,
  'scenario:cover-select': selectScenarioCover,
  'scenario:cover-reject': rejectScenarioCover,
  'scenario:review': reviewScenarioPublication,
  'scenario:approve': approveScenario,
  'scenario:publish': publishScenario,
  'scenario:unpublish': unpublishScenario,
  'tool:review': reviewToolPublication,
  'tool:approve': approveTool,
  'tool:publish': publishTool,
  'tool:unpublish': unpublishTool,
  'review:batch-approve': batchApprove,
  'publication:build': buildPublication,
  'home:update': updateHome,
  'home:preview': previewHome,
  'home:approve': approveHome,
  'plan:propose': proposePlan,
  'plan:statistics': planStatistics,
  'plan:status': planStatus,
  'taxonomy:impact': showTaxonomyImpact,
  'taxonomy:apply': applyTaxonomyChange,
};
const command = entity && action ? commands[`${entity}:${action}`] : undefined;
try {
  if (!command) fail(`Unknown content action: ${entity ?? ''} ${action ?? ''}`);
  await command();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
