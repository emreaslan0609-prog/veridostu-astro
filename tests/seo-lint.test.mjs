import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const project = new URL('..', import.meta.url).pathname;
const cli = join(project, 'scripts/seo-lint.ts');

function siteFixture(html) {
  const root = mkdtempSync(join(tmpdir(), 'aigotools-seo-lint-'));
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'index.html'), html);
  writeFileSync(join(root, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: https://aigotools.com/sitemap.xml\n');
  writeFileSync(
    join(root, 'sitemap.xml'),
    '<?xml version="1.0"?><urlset><url><loc>https://aigotools.com/</loc></url></urlset>',
  );
  writeFileSync(
    join(root, 'llms.txt'),
    '# aigotools\n\n> Task-based AI tool guides.\n\n- [Scenarios](https://aigotools.com/)\n- [Tools](https://aigotools.com/tools)\n- [Sitemap](https://aigotools.com/sitemap.xml)\n',
  );
  return root;
}

const validDescription =
  'Compare AI tools for real-world tasks with focused guides on features, pricing, limitations, practical workflows, and evidence from current official sources.';

function validPage(body = '<h1>Find AI tools</h1>') {
  return `<!doctype html>
    <html lang="en">
      <head>
        <title>Best AI Tools by Use Case — aigotools</title>
        <meta name="description" content="${validDescription}">
        <meta name="robots" content="index, follow">
        <link rel="canonical" href="https://aigotools.com/">
        <meta property="og:title" content="Best AI Tools by Use Case — aigotools">
        <meta property="og:description" content="${validDescription}">
        <meta property="og:url" content="https://aigotools.com/">
        <meta property="og:image" content="https://aigotools.com/card.webp">
        <meta property="og:image:alt" content="aigotools directory preview">
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="Best AI Tools by Use Case — aigotools">
        <meta name="twitter:description" content="${validDescription}">
        <meta name="twitter:image" content="https://aigotools.com/card.webp">
        <meta name="twitter:image:alt" content="aigotools directory preview">
        <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","name":"aigotools","url":"https://aigotools.com/","sameAs":["https://example.com/profile"]},{"@type":"WebSite","name":"aigotools","url":"https://aigotools.com/"}]}</script>
      </head>
      <body>${body}<footer><a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></footer></body>
    </html>`;
}

test('SEO lint accepts descriptive image alt text and a 140–160 character homepage description', () => {
  const site = siteFixture(
    validPage('<h1>Find AI tools</h1><img src="cover.webp" alt="A blue mug on a studio backdrop">'),
  );

  try {
    const output = execFileSync('npm', ['exec', '--', 'tsx', cli, '--site', site], {
      cwd: project,
      encoding: 'utf8',
    });
    assert.match(output, /SEO lint passed: 1 page/);
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});

test('SEO lint rejects missing image alt text and descriptions outside 140–160 characters', () => {
  const site = siteFixture(`<!doctype html>
    <html lang="en">
      <head>
        <title>AI tools</title>
        <meta name="description" content="Too short.">
      </head>
      <body><h1>AI tools</h1><img src="missing.webp"><img src="empty.webp" alt=""></body>
    </html>`);

  try {
    const result = spawnSync('npm', ['exec', '--', 'tsx', cli, '--site', site], {
      cwd: project,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /image-alt.*2 images have missing or empty alt text/i);
    assert.match(result.stderr, /meta-description-length.*10 characters; expected 140–160/i);
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});

test('SEO lint reports overlong titles without rewriting them', () => {
  const overlongTitle = 'A'.repeat(66);
  const site = siteFixture(validPage().replaceAll('Best AI Tools by Use Case — aigotools', overlongTitle));

  try {
    const result = spawnSync('npm', ['exec', '--', 'tsx', cli, '--site', site], {
      cwd: project,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /page-title-length.*66 characters; maximum is 65/i);
    assert.match(result.stderr, new RegExp(overlongTitle));
    assert.match(readFileSync(join(site, 'index.html'), 'utf8'), new RegExp(`<title>${overlongTitle}</title>`));
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});

test('SEO lint rejects machine-readability and social metadata regressions', () => {
  const site = siteFixture(`<!doctype html>
    <html>
      <head>
        <title>AI tools</title>
        <meta name="description" content="${validDescription}">
        <script type="application/ld+json">{"@context":"https://schema.org",</script>
      </head>
      <body><h1>First topic</h1><h3>Skipped level</h3><h1>Second topic</h1></body>
    </html>`);

  try {
    const result = spawnSync('npm', ['exec', '--', 'tsx', cli, '--site', site], {
      cwd: project,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /document-language/);
    assert.match(result.stderr, /heading-h1/);
    assert.match(result.stderr, /heading-hierarchy/);
    assert.match(result.stderr, /canonical/);
    assert.match(result.stderr, /robots-meta/);
    assert.match(result.stderr, /social-metadata/);
    assert.match(result.stderr, /structured-data/);
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});

test('SEO lint requires scenario HowTo schema with author and freshness dates', () => {
  const site = siteFixture(validPage());
  const scenarioDir = join(site, 'scenarios', 'business');
  mkdirSync(scenarioDir, { recursive: true });
  const canonical = 'https://aigotools.com/scenarios/business/example';
  const scenario = validPage()
    .replace('href="https://aigotools.com/"', `href="${canonical}"`)
    .replace('property="og:url" content="https://aigotools.com/"', `property="og:url" content="${canonical}"`);
  writeFileSync(join(scenarioDir, 'example.html'), scenario);
  writeFileSync(
    join(site, 'sitemap.xml'),
    `<?xml version="1.0"?><urlset><url><loc>https://aigotools.com/</loc></url><url><loc>${canonical}</loc></url></urlset>`,
  );

  try {
    const result = spawnSync('npm', ['exec', '--', 'tsx', cli, '--site', site], {
      cwd: project,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /scenario-structured-data/);
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});

test('SEO lint rejects blocked crawlers, missing sitemap entries, and invalid llms.txt', () => {
  const site = siteFixture(validPage());
  writeFileSync(join(site, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  writeFileSync(join(site, 'sitemap.xml'), '<?xml version="1.0"?><urlset></urlset>');
  writeFileSync(join(site, 'llms.txt'), 'AI tools');

  try {
    const result = spawnSync('npm', ['exec', '--', 'tsx', cli, '--site', site], {
      cwd: project,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /crawler-access/);
    assert.match(result.stderr, /sitemap/);
    assert.match(result.stderr, /llms-txt/);
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});
