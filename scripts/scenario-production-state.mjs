#!/usr/bin/env node

import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import YAML from 'yaml';

const [command, ...rawArgs] = process.argv.slice(2);

function fail(message) {
  throw new Error(message);
}

function parseFlags(args) {
  const values = new Map();
  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (!token.startsWith('--')) fail(`Unexpected argument: ${token}`);
    const key = token.slice(2);
    const value = args[index + 1];
    if (!value || value.startsWith('--')) fail(`Missing value for --${key}`);
    index += 1;
    const current = values.get(key);
    values.set(key, current === undefined ? value : Array.isArray(current) ? [...current, value] : [current, value]);
  }
  return values;
}

const flags = parseFlags(rawArgs);
const one = (name, required = false) => {
  const value = flags.get(name);
  if (Array.isArray(value)) fail(`--${name} may only be supplied once`);
  if (required && !value) fail(`Missing --${name}`);
  return value;
};
const many = (name) => {
  const value = flags.get(name);
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
};

const now = () => new Date().toISOString();
const today = () => now().slice(0, 10);
const slug = (value) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const canonicalOrigin = (value) => {
  try {
    return new URL(value).origin.toLowerCase();
  } catch {
    fail(`Invalid website URL: ${value}`);
  }
};

const scenarioId = one('scenario-id');
const stateRoot = resolve(one('state-root') ?? '.local-content/scenario-production');
const explicitStatePath = one('state');
const statePath = explicitStatePath
  ? resolve(explicitStatePath)
  : scenarioId
    ? join(stateRoot, `${scenarioId}.json`)
    : undefined;
const toolRoot = resolve(one('tool-root') ?? 'src/content/tools');
const scenarioRoot = resolve(one('scenario-root') ?? 'src/content/scenarios');
const assetRoot = resolve(one('asset-root') ?? 'src/content-assets/tools');
const catalogPath = resolve(one('catalog') ?? 'docs/content-plan/catalog.json');

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

async function readState() {
  if (!statePath) fail('Supply --scenario-id or --state');
  const state = await readJson(statePath).catch((error) => {
    if (error.code === 'ENOENT') fail(`Scenario production state does not exist: ${statePath}`);
    throw error;
  });
  if (state.schemaVersion !== 1) fail(`Unsupported state schema version: ${state.schemaVersion}`);
  return state;
}

async function saveState(state) {
  if (!statePath) fail('Supply --scenario-id or --state');
  state.updatedAt = now();
  await mkdir(dirname(statePath), { recursive: true });
  await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`);
}

async function directoryNames(path) {
  try {
    return (await readdir(path, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function localTools() {
  const tools = [];
  for (const id of await directoryNames(toolRoot)) {
    try {
      const shared = YAML.parse(await readFile(join(toolRoot, id, '_shared.yml'), 'utf8'));
      const locale = YAML.parse(await readFile(join(toolRoot, id, 'en.yml'), 'utf8'));
      tools.push({ id, name: locale.name, nameKey: slug(locale.name ?? id), origin: canonicalOrigin(shared.website) });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return tools;
}

function candidateById(state, candidateId) {
  return (
    state.candidates.find((candidate) => candidate.candidateId === candidateId) ??
    fail(`Unknown candidate: ${candidateId}`)
  );
}

function refreshPhase(state) {
  if (state.phase === 'scenario-complete') return;
  const active = state.candidates.filter((candidate) => !candidate.status.startsWith('rejected-'));
  const ready = active.filter((candidate) => candidate.status === 'tool-ready');
  if (state.gates?.scenarioAuthorizedAt) state.phase = 'scenario-authoring';
  else if (ready.length === state.toolTarget.count) state.phase = 'tools-ready';
  else if (active.some((candidate) => candidate.status === 'research-qualified')) state.phase = 'tool-content';
  else if (active.some((candidate) => candidate.status === 'selected')) state.phase = 'tool-research';
  else state.phase = 'tool-selection';
}

function summary(state) {
  const counts = {};
  for (const candidate of state.candidates) counts[candidate.status] = (counts[candidate.status] ?? 0) + 1;
  return {
    statePath,
    scenario: state.scenario,
    phase: state.phase,
    toolTarget: state.toolTarget,
    titleScheme: state.titleScheme,
    counts,
    scenarioWriteAllowed: Boolean(state.gates?.scenarioAuthorizedAt),
  };
}

async function init() {
  if (!scenarioId) fail('Missing --scenario-id');
  const sourceRecordId = one('source-record-id', true);
  const title = one('title', true);
  const count = Number(one('tool-count', true));
  if (!Number.isInteger(count) || count < 1 || count > 50) fail('--tool-count must be an integer from 1 to 50');
  const titleVariant = Number(one('title-variant', true));
  if (!Number.isInteger(titleVariant) || titleVariant < 1 || titleVariant > 8)
    fail('--title-variant must be an integer from 1 to 8');
  const titleStyle = one('title-style', true);
  if (!['hybrid', 'fixed-number', 'no-number'].includes(titleStyle))
    fail('--title-style must be hybrid, fixed-number, or no-number');
  const yearStrategy = one('year-strategy', true);
  if (!['always', 'optional', 'no-year'].includes(yearStrategy))
    fail('--year-strategy must be always, optional, or no-year');
  const catalog = await readJson(catalogPath);
  const records = Array.isArray(catalog) ? catalog : (catalog.scenarios ?? catalog.records ?? []);
  const sourceRecord = records.find((record) => record.source_record_id === sourceRecordId);
  if (!sourceRecord) fail(`Unknown source record in ${catalogPath}: ${sourceRecordId}`);
  const titleCandidate = sourceRecord.title_candidates?.find((candidate) => candidate.variant === titleVariant);
  if (!titleCandidate) fail(`Source record ${sourceRecordId} does not define title variant ${titleVariant}`);
  if (titleCandidate.en !== title)
    fail(`Title must match source record ${sourceRecordId} candidate ${titleVariant}: ${titleCandidate.en}`);
  if (sourceRecord.title_style !== titleStyle)
    fail(`Title style must match source record ${sourceRecordId}: ${sourceRecord.title_style}`);
  if (sourceRecord.year_strategy !== yearStrategy)
    fail(`Year strategy must match source record ${sourceRecordId}: ${sourceRecord.year_strategy}`);
  const numbers = [...title.matchAll(/\b(\d+)\b/g)].map((match) => Number(match[1]));
  const toolCounts = numbers.filter((value) => value < 2000 || value > 2099);
  const years = numbers.filter((value) => value >= 2000 && value <= 2099);
  if (toolCounts.some((value) => value !== count)) fail(`Title count must match the Tool target: ${count}`);
  if (titleStyle === 'fixed-number' && !toolCounts.includes(count))
    fail('A fixed-number title must include the Tool target count');
  if (titleStyle === 'no-number' && toolCounts.length > 0) fail('A no-number title cannot include a Tool count');
  if (yearStrategy === 'always' && years.length === 0) fail('An always-year title must include a year');
  if (yearStrategy === 'no-year' && years.length > 0) fail('A no-year title cannot include a year');
  const rationale = one('count-rationale', true);
  try {
    await stat(statePath);
    fail(`State already exists; resume it instead of reinitializing: ${statePath}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const createdAt = now();
  const state = {
    schemaVersion: 1,
    scenario: {
      id: scenarioId,
      title,
      sourceRecordId,
      selectedAt: createdAt,
    },
    toolTarget: { count, rationale, decidedAt: createdAt },
    titleScheme: {
      selectedTitle: title,
      variant: titleVariant,
      style: titleStyle,
      yearStrategy,
      validatedToolCount: count,
      lockedAt: createdAt,
    },
    phase: 'tool-selection',
    candidates: [],
    gates: {},
    createdAt,
    updatedAt: createdAt,
  };
  await saveState(state);
  process.stdout.write(`${JSON.stringify(summary(state))}\n`);
}

async function selectCandidate() {
  const state = await readState();
  if (state.gates?.scenarioAuthorizedAt) fail('Tool selection is locked after Scenario authoring is authorized');
  const name = one('name', true);
  const website = one('website', true);
  const origin = canonicalOrigin(website);
  const candidateId = one('candidate-id') ?? slug(name);
  if (!candidateId) fail('Candidate ID cannot be empty');
  if (state.candidates.some((candidate) => candidate.candidateId === candidateId))
    fail(`Duplicate candidate ID: ${candidateId}`);
  const duplicateCandidate = state.candidates.find(
    (candidate) =>
      candidate.nameKey === slug(name) && candidate.origin === origin && !candidate.status.startsWith('rejected-'),
  );
  if (duplicateCandidate) fail(`Candidate was already selected in this state: ${duplicateCandidate.candidateId}`);
  const existing = (await localTools()).find((tool) => tool.nameKey === slug(name) && tool.origin === origin);
  const selectedAt = now();
  state.candidates.push({
    candidateId,
    name,
    nameKey: slug(name),
    website,
    origin,
    status: existing ? 'rejected-existing' : 'selected',
    selectedAt,
    ...(existing
      ? { rejection: { reason: 'already-acquired', existingToolId: existing.id, rejectedAt: selectedAt } }
      : {}),
  });
  refreshPhase(state);
  await saveState(state);
  process.stdout.write(`${JSON.stringify({ ...summary(state), candidate: state.candidates.at(-1) })}\n`);
}

async function recordResearch() {
  const state = await readState();
  if (state.gates?.scenarioAuthorizedAt) fail('Research is locked after Scenario authoring is authorized');
  const candidate = candidateById(state, one('candidate-id', true));
  if (candidate.status === 'rejected-existing')
    fail('An already-acquired Tool cannot enter research in a net-new production run');
  const result = one('result', true);
  if (!['qualified', 'unavailable'].includes(result)) fail('--result must be qualified or unavailable');
  if (result === 'unavailable') {
    const reason = one('reason', true);
    candidate.status = 'rejected-unavailable';
    candidate.research = { result, reason, checkedAt: now() };
  } else {
    const overviewUrl = one('overview-url', true);
    const pricingUrl = one('pricing-url', true);
    const featureUrls = many('feature-url');
    const verifiedAt = one('verified-at') ?? today();
    if (verifiedAt > today()) fail('--verified-at cannot be in the future');
    for (const url of [overviewUrl, pricingUrl, ...featureUrls]) new URL(url);
    candidate.status = 'research-qualified';
    candidate.research = {
      result,
      verifiedAt,
      sources: { overview: overviewUrl, pricing: pricingUrl, features: featureUrls },
      ...(one('note') ? { note: one('note') } : {}),
      checkedAt: now(),
    };
  }
  refreshPhase(state);
  await saveState(state);
  process.stdout.write(`${JSON.stringify({ ...summary(state), candidate })}\n`);
}

async function fileMatchesAsset(asset) {
  if (!asset?.path || !asset?.bytes) return false;
  const file = await stat(join(assetRoot, asset.path)).catch(() => undefined);
  return Boolean(file?.isFile() && file.size === asset.bytes);
}

async function inspectTool(toolId) {
  const shared = YAML.parse(await readFile(join(toolRoot, toolId, '_shared.yml'), 'utf8'));
  const locale = YAML.parse(await readFile(join(toolRoot, toolId, 'en.yml'), 'utf8'));
  const gaps = [];
  const featureFacts = (shared.facts ?? []).filter((fact) => fact.groupId === 'features');
  if (featureFacts.length < 6) gaps.push(`features:${featureFacts.length}/6`);
  if (featureFacts.some((fact) => !fact.source || !fact.sourceTitle || !fact.verifiedAt))
    gaps.push('features:missing-source');
  const sharedPlans = shared.pricingPlans ?? [];
  const localePlans = locale.pricingPlans ?? [];
  if (sharedPlans.length === 0) gaps.push('pricing:no-plans');
  if (sharedPlans.some((plan) => plan.price?.status === 'unknown')) gaps.push('pricing:unknown-price');
  if (sharedPlans.some((plan) => !plan.source || !plan.sourceTitle || !plan.verifiedAt))
    gaps.push('pricing:missing-source');
  if (sharedPlans.map((plan) => plan.id).join('|') !== localePlans.map((plan) => plan.id).join('|'))
    gaps.push('pricing:shared-locale-mismatch');
  if (localePlans.some((plan) => !plan.description || (plan.highlights ?? []).length < 3))
    gaps.push('pricing:insufficient-detail');
  if ((locale.faq ?? []).length < 6) gaps.push(`faq:${(locale.faq ?? []).length}/6`);
  const approved = shared.assets?.approved;
  if (approved?.status !== 'complete') gaps.push('assets:not-selected-complete');
  if (!(await fileMatchesAsset(approved?.screenshot))) gaps.push('assets:screenshot-missing-or-changed');
  if (!(await fileMatchesAsset(approved?.favicon))) gaps.push('assets:favicon-missing-or-changed');
  return {
    shared,
    locale,
    gaps,
    featureCount: featureFacts.length,
    pricingPlanCount: sharedPlans.length,
    faqCount: (locale.faq ?? []).length,
  };
}

async function bindTool() {
  const state = await readState();
  if (state.gates?.scenarioAuthorizedAt) fail('Tool binding is locked after Scenario authoring is authorized');
  const candidate = candidateById(state, one('candidate-id', true));
  if (!['research-qualified', 'tool-ready'].includes(candidate.status))
    fail(`Candidate must have qualified research before Tool validation: ${candidate.status}`);
  const toolId = one('tool-id', true);
  const inspection = await inspectTool(toolId).catch((error) => {
    if (error.code === 'ENOENT') fail(`Tool content does not exist: ${toolId}`);
    throw error;
  });
  if (
    canonicalOrigin(inspection.shared.website) !== candidate.origin ||
    slug(inspection.locale.name) !== candidate.nameKey
  )
    fail(`Tool identity does not match candidate ${candidate.candidateId}`);
  candidate.toolId = toolId;
  candidate.contentValidation = {
    checkedAt: now(),
    featureCount: inspection.featureCount,
    pricingPlanCount: inspection.pricingPlanCount,
    faqCount: inspection.faqCount,
    gaps: inspection.gaps,
  };
  candidate.status = inspection.gaps.length === 0 ? 'tool-ready' : 'research-qualified';
  refreshPhase(state);
  await saveState(state);
  if (inspection.gaps.length > 0) fail(`Tool ${toolId} is incomplete: ${inspection.gaps.join(', ')}`);
  process.stdout.write(`${JSON.stringify({ ...summary(state), candidate })}\n`);
}

async function revalidateReadyTools(state) {
  const invalid = [];
  for (const candidate of state.candidates.filter((item) => item.status === 'tool-ready')) {
    const inspection = await inspectTool(candidate.toolId);
    candidate.contentValidation = {
      checkedAt: now(),
      featureCount: inspection.featureCount,
      pricingPlanCount: inspection.pricingPlanCount,
      faqCount: inspection.faqCount,
      gaps: inspection.gaps,
    };
    if (inspection.gaps.length > 0) {
      candidate.status = 'research-qualified';
      invalid.push(`${candidate.toolId}: ${inspection.gaps.join(', ')}`);
    }
  }
  refreshPhase(state);
  return invalid;
}

async function authorizeScenario() {
  const state = await readState();
  const invalid = await revalidateReadyTools(state);
  if (invalid.length > 0) {
    await saveState(state);
    fail(`Scenario authoring blocked by changed Tool content: ${invalid.join('; ')}`);
  }
  const ready = state.candidates.filter((candidate) => candidate.status === 'tool-ready');
  if (ready.length !== state.toolTarget.count)
    fail(`Scenario authoring blocked: ${ready.length}/${state.toolTarget.count} Tools are ready`);
  const unresolved = state.candidates.filter((candidate) =>
    ['selected', 'research-qualified'].includes(candidate.status),
  );
  if (unresolved.length > 0)
    fail(`Resolve or reject pending candidates first: ${unresolved.map((item) => item.candidateId).join(', ')}`);
  state.gates.scenarioAuthorizedAt = now();
  state.gates.authorizedToolIds = ready.map((candidate) => candidate.toolId);
  refreshPhase(state);
  await saveState(state);
  process.stdout.write(`${JSON.stringify(summary(state))}\n`);
}

async function verifyScenario() {
  const state = await readState();
  if (!state.gates?.scenarioAuthorizedAt) fail('Scenario authoring was never authorized');
  const invalid = await revalidateReadyTools(state);
  if (invalid.length > 0) {
    state.gates.scenarioAuthorizedAt = undefined;
    state.gates.authorizedToolIds = undefined;
    refreshPhase(state);
    await saveState(state);
    fail(`Scenario verification blocked by changed Tool content: ${invalid.join('; ')}`);
  }
  const shared = YAML.parse(await readFile(join(scenarioRoot, state.scenario.id, '_shared.yml'), 'utf8'));
  const locale = YAML.parse(await readFile(join(scenarioRoot, state.scenario.id, 'en.yml'), 'utf8'));
  const expected = state.gates.authorizedToolIds;
  const actual = shared.toolIds ?? [];
  if (actual.length !== expected.length || actual.some((id) => !expected.includes(id)))
    fail(`Scenario toolIds do not match the authorized Tool set. Expected: ${expected.join(', ')}`);
  if (state.scenario.sourceRecordId && shared.sourceRecordId !== state.scenario.sourceRecordId)
    fail(`Scenario sourceRecordId does not match state: ${state.scenario.sourceRecordId}`);
  const lockedTitle = state.titleScheme?.selectedTitle ?? state.scenario.title;
  if (locale.title !== lockedTitle) fail(`Scenario title does not match the locked Title Candidate: ${lockedTitle}`);
  const heroParts = (locale.hero?.title ?? []).flatMap((line) => line.parts ?? []);
  if (heroParts.map((part) => part.text).join('') !== locale.title)
    fail('Scenario hero.title does not reproduce the locked title exactly');
  if (heroParts.filter((part) => part.highlight === true).length !== 1)
    fail('Scenario hero.title must contain exactly one highlighted part');
  state.phase = 'scenario-complete';
  state.gates.scenarioVerifiedAt = now();
  await saveState(state);
  process.stdout.write(`${JSON.stringify(summary(state))}\n`);
}

async function status() {
  const state = await readState();
  process.stdout.write(`${JSON.stringify({ ...summary(state), candidates: state.candidates }, null, 2)}\n`);
}

const commands = {
  init,
  select: selectCandidate,
  research: recordResearch,
  bind: bindTool,
  authorize: authorizeScenario,
  verify: verifyScenario,
  status,
};

try {
  const run = commands[command];
  if (!run) fail(`Unknown command: ${command ?? ''}. Use init, select, research, bind, authorize, verify, or status.`);
  await run();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
