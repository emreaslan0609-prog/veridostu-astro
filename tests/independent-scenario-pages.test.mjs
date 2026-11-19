import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import YAML from 'yaml';

test('formal Scenario routes have one structured production path', () => {
  const route = readFileSync('src/pages/scenarios/[category]/[slug].astro', 'utf8');
  assert.match(route, /<StructuredScenarioPage/);
  assert.doesNotMatch(route, /scenario-pages|LegacyFallback|import\.meta\.glob[^\n]+\.astro/);
  assert.equal(existsSync('src/scenario-pages'), false);

  for (const id of readdirSync('src/content/scenarios')) {
    const locale = YAML.parse(readFileSync(`src/content/scenarios/${id}/en.yml`, 'utf8'));
    assert.equal(locale.locale, 'en');
    assert.equal(locale.format, 'structured');
  }
});

test('Scenario content collection and operator workflow reject retired page formats', () => {
  const config = readFileSync('src/content.config.ts', 'utf8');
  const contentCli = readFileSync('scripts/content.ts', 'utf8');
  const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));

  assert.match(config, /pattern:\s*'\*\*\/en\.yml'/);
  assert.doesNotMatch(config, /scenarioMdxSchema|scenarioAstroSchema|en\.\{yml,mdx\}/);
  assert.doesNotMatch(contentCli, /scenarioMdxSchema|scenarioAstroSchema|mdxSource|en\.mdx/);
  assert.equal(packageJson.dependencies['@astrojs/mdx'], undefined);
  assert.equal(packageJson.dependencies['@mdx-js/mdx'], undefined);
  assert.equal(packageJson.dependencies['remark-frontmatter'], undefined);
});

test('retired content preview routes redirect to formal English routes', () => {
  const scenarios = readFileSync('src/pages/preview/scenarios/[slug].astro', 'utf8');
  const tools = readFileSync('src/pages/preview/tools/[slug].astro', 'utf8');
  assert.match(scenarios, /Astro\.redirect\(scenarioPath\(Astro\.props\.category, Astro\.params\.slug!\), 301\)/);
  assert.match(tools, /Astro\.redirect\(toolPath\(Astro\.props\.category, Astro\.params\.slug!\), 301\)/);
});

test('robots is generated from the deployment site and points to the sitemap', () => {
  const source = readFileSync('src/pages/robots.txt.ts', 'utf8');
  assert.match(source, /User-agent: \*/);
  assert.match(source, /Allow: \//);
  assert.match(source, /new URL\('\/sitemap\.xml'/);
});
