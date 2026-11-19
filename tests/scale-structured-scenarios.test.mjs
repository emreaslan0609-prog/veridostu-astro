import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('the capacity benchmark validates structured Scenarios and formal route manifests at 1000+', () => {
  const source = readFileSync('scripts/scale-benchmark.ts', 'utf8');
  const report = JSON.parse(readFileSync('docs/performance/scale-10000.json', 'utf8'));

  assert.match(source, /scenarioSharedSchema\.parse/);
  assert.match(source, /scenarioLocaleSchema\.parse/);
  assert.match(source, /createScenarioRouteManifest/);
  for (const run of [report.cold, report.hot]) {
    assert.ok(run.validatedStructuredScenarios >= 1000);
    assert.equal(run.staticScenarioRoutes, run.validatedStructuredScenarios);
    assert.equal(run.relationEdges, run.validatedStructuredScenarios);
    assert.equal(run.pages.scenario, run.validatedStructuredScenarios);
  }
});
