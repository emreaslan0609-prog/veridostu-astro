import { performance } from 'node:perf_hooks';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createIndex } from 'pagefind';
import { createServer } from 'node:http';
import puppeteer from 'puppeteer-core';
import { scenarioLocaleSchema, scenarioSharedSchema } from '../src/domain/scenario';
import { createScenarioRouteManifest } from '../src/domain/scenario-manifest';

const { values } = parseArgs({
  options: {
    count: { type: 'string', default: '10000' },
    output: { type: 'string', default: '.scale-benchmark' },
    report: { type: 'string' },
  },
  strict: true,
});
const entityCount = Number(values.count);
if (!Number.isInteger(entityCount) || entityCount < 1) throw new Error('--count must be a positive integer');
const benchmarkRoot = resolve(values.output!);
const pageSize = 100;
let peakRss = process.memoryUsage().rss;
const sampleMemory = () => {
  peakRss = Math.max(peakRss, process.memoryUsage().rss);
};
async function allFiles(root: string, at = root): Promise<string[]> {
  const entries = await readdir(at, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((entry) =>
        entry.isDirectory() ? allFiles(root, join(at, entry.name)) : [relative(root, join(at, entry.name))],
      ),
    )
  ).flat();
}
async function browserSearch(root: string, query: string) {
  const server = createServer(async (request, response) => {
    try {
      const pathname = new URL(request.url!, 'http://localhost').pathname;
      if (pathname === '/') {
        response.setHeader('content-type', 'text/html');
        response.end('<!doctype html><title>benchmark</title>');
        return;
      }
      const path = join(root, pathname);
      response.setHeader(
        'content-type',
        path.endsWith('.js')
          ? 'text/javascript'
          : path.endsWith('.wasm')
            ? 'application/wasm'
            : 'application/octet-stream',
      );
      response.end(await readFile(path));
    } catch {
      response.statusCode = 404;
      response.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Benchmark server failed');
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${address.port}/`);
    return await page.evaluate(async (value) => {
      const modulePath = '/pagefind/pagefind.js';
      const pagefind = await import(modulePath);
      const started = performance.now();
      const result = await pagefind.search(value);
      return { ms: performance.now() - started, results: result.results.length };
    }, query);
  } finally {
    await browser.close();
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}
const page = (id: number) =>
  `<!doctype html><html lang="en"><head><title>Benchmark task ${id}</title></head><body><main data-pagefind-body data-pagefind-meta="kind:Scenario" data-pagefind-filter="kind:scenario"><h1 data-pagefind-meta="title">Benchmark task ${id}</h1><p>Isolated capacity fixture for task ${id}. Use benchmark tool to complete workflow ${id}.</p><a href="/tools/benchmark-tool">Benchmark Tool</a></main></body></html>`;

const scenarioRecords = Array.from({ length: entityCount }, (_, offset) => {
  const number = offset + 1;
  const id = `benchmark-task-${number}`;
  const title = `Benchmark task ${number}`;
  const summary = `Isolated capacity fixture for task ${number}.`;
  return {
    id,
    shared: scenarioSharedSchema.parse({
      id,
      category: { primary: 'Benchmark', secondary: 'Capacity' },
      toolIds: ['benchmark-tool'],
      workflow: { status: 'published', revision: 1 },
    }),
    locale: scenarioLocaleSchema.parse({
      locale: 'en',
      format: 'structured',
      title,
      slug: id,
      summary,
      seo: { description: summary },
      hero: {
        title: [{ parts: [{ text: title, highlight: true }] }],
        summary,
        cta: { label: 'Start', target: '#guide' },
      },
      audience: 'Capacity-test readers.',
      inputPreparation: ['Prepare isolated fixture input.'],
      primaryApproach: {
        toolIds: ['benchmark-tool'],
        steps: ['Run the isolated fixture.'],
        resultChecks: ['Check the fixture result.'],
        trial: {
          evidence: 'synthetic-test',
          testedAt: '2026-09-14',
          inputSummary: 'Synthetic fixture input.',
          outputSummary: 'Synthetic fixture output.',
          checks: ['Checked.'],
          note: 'Scale benchmark only.',
        },
      },
      alternatives: [],
      limitations: ['Not production content.'],
      blocks: [{ id: 'guide', type: 'Callout', tone: 'note', text: 'Scale benchmark only.' }],
    }),
  };
});
const scenarioManifest = createScenarioRouteManifest(scenarioRecords, new Set(['benchmark-tool']));
if (scenarioManifest.routes.length !== entityCount) throw new Error('Structured Scenario manifest count mismatch');
const manifestByNumber = new Map(scenarioManifest.routes.map((route, index) => [index + 1, route]));

async function build(label: 'cold' | 'hot') {
  const root = join(benchmarkRoot, label);
  await rm(root, { recursive: true, force: true });
  await mkdir(root, { recursive: true });
  peakRss = process.memoryUsage().rss;
  const started = performance.now();
  const created = await createIndex({ rootSelector: '[data-pagefind-body]', forceLanguage: 'en', verbose: false });
  if (!created.index) throw new Error(`Pagefind init failed: ${created.errors.join('; ')}`);
  const index = created.index;
  const relation: Record<string, string[]> = { 'benchmark-tool': [] };
  for (let start = 1; start <= entityCount; start += pageSize) {
    const end = Math.min(entityCount, start + pageSize - 1);
    const writes = [];
    for (let id = start; id <= end; id++) {
      const route = manifestByNumber.get(id)!;
      const path = `${route.path.slice(1)}index.html`;
      const html = page(id);
      relation['benchmark-tool']!.push(route.id);
      writes.push(
        (async () => {
          await mkdir(dirname(join(root, path)), { recursive: true });
          await writeFile(join(root, path), html);
          const result = await index.addHTMLFile({ sourcePath: path, content: html });
          if (result.errors.length) throw new Error(result.errors.join('; '));
        })(),
      );
    }
    await Promise.all(writes);
    const directory = `<!doctype html><html lang="en"><body><h1>Scenarios ${start}–${end}</h1><nav>${Array.from(
      { length: end - start + 1 },
      (_, offset) => {
        const id = start + offset;
        return `<a href="${manifestByNumber.get(id)!.path}">Task ${id}</a>`;
      },
    ).join('')}</nav></body></html>`;
    const directoryPath = join(root, 'directory', String(Math.ceil(start / pageSize)), 'index.html');
    await mkdir(dirname(directoryPath), { recursive: true });
    await writeFile(directoryPath, directory);
    sampleMemory();
  }
  await mkdir(join(root, 'tools', 'benchmark-tool'), { recursive: true });
  await writeFile(
    join(root, 'tools', 'benchmark-tool', 'index.html'),
    '<!doctype html><html lang="en"><body><h1>Benchmark Tool</h1></body></html>',
  );
  await writeFile(join(root, 'relations.json'), JSON.stringify(relation));
  const indexStart = performance.now();
  const written = await index.writeFiles({ outputPath: join(root, 'pagefind') });
  if (written.errors.length) throw new Error(written.errors.join('; '));
  const indexWriteMs = performance.now() - indexStart;
  await index.deleteIndex();
  const search = await browserSearch(root, `benchmark task ${entityCount}`);
  if (!search.results) throw new Error('Scale search returned no result');
  sampleMemory();
  const paths = await allFiles(root);
  const bytes = (await Promise.all(paths.map((path) => stat(join(root, path))))).reduce(
    (sum, file) => sum + file.size,
    0,
  );
  return {
    label,
    entities: { scenarios: entityCount, tools: 1, total: entityCount + 1 },
    localeEntries: entityCount + 1,
    validatedStructuredScenarios: scenarioManifest.routes.length,
    staticScenarioRoutes: scenarioManifest.routes.length,
    pages: {
      scenario: entityCount,
      tool: 1,
      directory: Math.ceil(entityCount / pageSize),
      total: entityCount + 1 + Math.ceil(entityCount / pageSize),
    },
    files: paths.length,
    bytes,
    buildAndIndexMs: Math.round(performance.now() - started),
    indexWriteMs: Math.round(indexWriteMs),
    searchMs: Number(search.ms.toFixed(2)),
    peakRssMiB: Number((peakRss / 1024 / 1024).toFixed(1)),
    relationEdges: scenarioManifest.relatedScenarioIdsByTool.get('benchmark-tool')?.length ?? 0,
    directoryPageSize: pageSize,
  };
}

const cold = await build('cold');
const hot = await build('hot');
const freeLimit = 20_000;
const report = {
  generatedAt: new Date().toISOString(),
  fixture: 'isolated synthetic English capacity data; not production content',
  cacheGuarantee: false,
  cold,
  hot,
  cloudflare: {
    planChecked: 'free',
    fileLimit: freeLimit,
    measuredFiles: hot.files,
    withinLimit: hot.files <= freeLimit,
    source: 'https://developers.cloudflare.com/pages/platform/limits/',
  },
  budget: {
    maxBuildAndIndexMs: Math.ceil(Math.max(cold.buildAndIndexMs, hot.buildAndIndexMs) * 1.25),
    maxPeakRssMiB: Math.ceil(Math.max(cold.peakRssMiB, hot.peakRssMiB) * 1.25),
    maxSearchMs: Math.max(100, Math.ceil(Math.max(cold.searchMs, hot.searchMs) * 2)),
  },
};
const reportPath = resolve(values.report ?? join(benchmarkRoot, 'report.json'));
await mkdir(dirname(reportPath), { recursive: true });
await writeFile(reportPath, JSON.stringify(report, null, 2));
process.stdout.write(
  JSON.stringify({ report: reportPath, cold, hot, withinFreeFileLimit: report.cloudflare.withinLimit }),
);
