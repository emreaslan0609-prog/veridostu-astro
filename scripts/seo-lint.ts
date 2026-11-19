import { readFile, readdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';

type Issue = { rule: string; path: string; message: string };

const { values } = parseArgs({
  options: {
    site: { type: 'string' },
  },
  strict: true,
});

const site = resolve(values.site ?? 'dist');

async function htmlFiles(root: string, at = root): Promise<string[]> {
  const entries = await readdir(at, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((entry) => {
        const path = join(at, entry.name);
        if (entry.isDirectory()) return htmlFiles(root, path);
        return Promise.resolve(entry.name.endsWith('.html') ? [relative(root, path)] : []);
      }),
    )
  ).flat();
}

function attribute(tag: string, name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*(["'])(.*?)\\1`, 'i').exec(tag)?.[2];
}

function decodeHtml(value: string) {
  return value
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function metaContent(html: string, name: string) {
  return [...html.matchAll(/<meta\b[^>]*>/gi)]
    .filter((match) => attribute(match[0], 'name')?.toLowerCase() === name.toLowerCase())
    .map((match) => decodeHtml(attribute(match[0], 'content') ?? ''));
}

function propertyContent(html: string, property: string) {
  return [...html.matchAll(/<meta\b[^>]*>/gi)]
    .filter((match) => attribute(match[0], 'property')?.toLowerCase() === property.toLowerCase())
    .map((match) => decodeHtml(attribute(match[0], 'content') ?? ''));
}

function linkHref(html: string, rel: string) {
  return [...html.matchAll(/<link\b[^>]*>/gi)]
    .filter((match) => attribute(match[0], 'rel')?.toLowerCase() === rel.toLowerCase())
    .map((match) => decodeHtml(attribute(match[0], 'href') ?? ''));
}

function textContent(value: string) {
  return decodeHtml(
    value
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

function structuredTypes(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(structuredTypes);
  if (!value || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  const own = Array.isArray(record['@type'])
    ? record['@type'].filter((item): item is string => typeof item === 'string')
    : typeof record['@type'] === 'string'
      ? [record['@type']]
      : [];
  return [...own, ...Object.values(record).flatMap(structuredTypes)];
}

function structuredObjects(value: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(value)) return value.flatMap(structuredObjects);
  if (!value || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  return [record, ...Object.values(record).flatMap(structuredObjects)];
}

const normalizedPath = (value: string) => value.replace(/\/+$/, '') || '/';

function auditPage(path: string, html: string): Issue[] {
  const issues: Issue[] = [];
  if (/http-equiv=["']refresh["']/i.test(html)) return issues;

  const htmlTag = /<html\b[^>]*>/i.exec(html)?.[0];
  if (!htmlTag || attribute(htmlTag, 'lang')?.toLowerCase() !== 'en')
    issues.push({ rule: 'document-language', path, message: 'expected <html lang="en">' });

  const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((match) => textContent(match[1]!));
  if (titles.length !== 1 || !titles[0])
    issues.push({ rule: 'page-title', path, message: `found ${titles.length} non-empty title candidates; expected 1` });
  else {
    const titleLength = [...titles[0]].length;
    if (titleLength > 65)
      issues.push({
        rule: 'page-title-length',
        path,
        message: `${titleLength} characters; maximum is 65. Rewrite with the content model: "${titles[0]}"`,
      });
  }

  const h1Count = [...html.matchAll(/<h1\b[^>]*>/gi)].length;
  if (h1Count !== 1)
    issues.push({ rule: 'heading-h1', path, message: `found ${h1Count} H1 headings; expected exactly 1` });
  const headingLevels = [...html.matchAll(/<h([1-6])\b[^>]*>/gi)].map((match) => Number(match[1]));
  const skippedHeading = headingLevels.findIndex((level, index) => index > 0 && level > headingLevels[index - 1]! + 1);
  if (skippedHeading >= 0)
    issues.push({
      rule: 'heading-hierarchy',
      path,
      message: `heading level jumps from H${headingLevels[skippedHeading - 1]} to H${headingLevels[skippedHeading]}`,
    });

  const robots = metaContent(html, 'robots');
  if (robots.length !== 1 || !/^(?:index|noindex),\s*follow$/i.test(robots[0] ?? ''))
    issues.push({
      rule: 'robots-meta',
      path,
      message: 'expected one robots meta with index, follow or noindex, follow',
    });

  const canonicals = linkHref(html, 'canonical');
  if (canonicals.length !== 1 || !/^https:\/\//.test(canonicals[0] ?? ''))
    issues.push({ rule: 'canonical', path, message: 'expected exactly one absolute HTTPS canonical URL' });
  else {
    const canonicalUrl = new URL(canonicals[0]!);
    const expectedPath = path === 'index.html' ? '/' : `/${path.replace(/\.html$/, '')}`;
    if (
      normalizedPath(canonicalUrl.pathname) !== normalizedPath(expectedPath) ||
      canonicalUrl.search ||
      canonicalUrl.hash
    )
      issues.push({ rule: 'canonical', path, message: `canonical must self-reference ${expectedPath}` });
  }

  const missingAlt = [...html.matchAll(/<img\b[^>]*>/gi)].filter((match) => !attribute(match[0], 'alt')?.trim()).length;
  if (missingAlt)
    issues.push({
      rule: 'image-alt',
      path,
      message: `${missingAlt} ${missingAlt === 1 ? 'image has' : 'images have'} missing or empty alt text`,
    });

  const descriptions = metaContent(html, 'description');
  if (descriptions.length !== 1) {
    issues.push({
      rule: 'meta-description',
      path,
      message: `found ${descriptions.length} meta descriptions; expected exactly 1`,
    });
  } else {
    const length = [...descriptions[0]!].length;
    if (length < 140 || length > 160)
      issues.push({
        rule: 'meta-description-length',
        path,
        message: `${length} characters; expected 140–160`,
      });
  }

  const socialFields = [
    ...['og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt'].map((property) => ({
      field: property,
      values: propertyContent(html, property),
    })),
    ...['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt'].map((name) => ({
      field: name,
      values: metaContent(html, name),
    })),
  ];
  const missingSocial = socialFields.filter(({ values: items }) => items.length !== 1 || !items[0]?.trim());
  if (missingSocial.length)
    issues.push({
      rule: 'social-metadata',
      path,
      message: `missing or duplicate fields: ${missingSocial.map(({ field }) => field).join(', ')}`,
    });
  else if (
    propertyContent(html, 'og:title')[0] !== titles[0] ||
    propertyContent(html, 'og:description')[0] !== descriptions[0] ||
    propertyContent(html, 'og:url')[0] !== canonicals[0] ||
    metaContent(html, 'twitter:title')[0] !== titles[0] ||
    metaContent(html, 'twitter:description')[0] !== descriptions[0]
  )
    issues.push({
      rule: 'social-metadata',
      path,
      message: 'social title, description, or URL differs from canonical metadata',
    });

  const jsonLd = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const parsed: unknown[] = [];
  let invalidJson = 0;
  for (const match of jsonLd) {
    try {
      parsed.push(JSON.parse(match[1]!));
    } catch {
      invalidJson += 1;
    }
  }
  const types = parsed.flatMap(structuredTypes);
  const objects = parsed.flatMap(structuredObjects);
  if (invalidJson || !types.includes('Organization') || !types.includes('WebSite'))
    issues.push({
      rule: 'structured-data',
      path,
      message: `expected valid JSON-LD with Organization and WebSite; found ${invalidJson} invalid block(s)`,
    });
  const organization = objects.find((item) => item['@type'] === 'Organization');
  if (
    organization?.sameAs !== undefined &&
    (!Array.isArray(organization.sameAs) ||
      !organization.sameAs.every((item) => typeof item === 'string' && /^https?:\/\//.test(item)))
  )
    issues.push({ rule: 'entity-links', path, message: 'Organization sameAs entries must be absolute HTTP URLs' });

  if (/^scenarios\/[^/]+\/[^/]+\.html$/.test(path)) {
    const howTo = objects.find((item) => item['@type'] === 'HowTo');
    if (!howTo?.author || typeof howTo.datePublished !== 'string' || typeof howTo.dateModified !== 'string')
      issues.push({
        rule: 'scenario-structured-data',
        path,
        message: 'Scenario pages require HowTo schema with author, datePublished, and dateModified',
      });
  }

  const hrefs = [...html.matchAll(/<a\b[^>]*>/gi)].map((match) => attribute(match[0], 'href'));
  const missingTrustLinks = ['/about', '/contact', '/privacy', '/terms'].filter((href) => !hrefs.includes(href));
  if (missingTrustLinks.length)
    issues.push({ rule: 'trust-links', path, message: `missing links: ${missingTrustLinks.join(', ')}` });
  return issues;
}

async function auditSite(pages: Array<{ path: string; html: string }>): Promise<Issue[]> {
  const issues: Issue[] = [];
  const requiredFile = async (path: string) => {
    try {
      return await readFile(join(site, path), 'utf8');
    } catch {
      issues.push({ rule: path.replace('.', '-'), path, message: 'required file is missing' });
      return '';
    }
  };
  const [robots, sitemap, llms] = await Promise.all([
    requiredFile('robots.txt'),
    requiredFile('sitemap.xml'),
    requiredFile('llms.txt'),
  ]);

  if (/^\s*Disallow:\s*\/\s*$/im.test(robots) || !/^\s*Allow:\s*\/\s*$/im.test(robots))
    issues.push({ rule: 'crawler-access', path: 'robots.txt', message: 'root crawling must be allowed' });
  if (!/^\s*Sitemap:\s*https:\/\/[^\s]+\/sitemap\.xml\s*$/im.test(robots))
    issues.push({
      rule: 'crawler-access',
      path: 'robots.txt',
      message: 'absolute HTTPS sitemap declaration is missing',
    });

  const sitemapUrls = new Set(
    [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((match) => decodeHtml(match[1]!.trim())),
  );
  if (!sitemapUrls.size || [...sitemapUrls].some((url) => !/^https:\/\//.test(url)))
    issues.push({ rule: 'sitemap', path: 'sitemap.xml', message: 'expected absolute HTTPS page URLs' });

  for (const { path, html } of pages) {
    if (/http-equiv=["']refresh["']/i.test(html)) continue;
    const robotsMeta = metaContent(html, 'robots')[0] ?? '';
    if (/noindex/i.test(robotsMeta)) continue;
    const canonical = linkHref(html, 'canonical')[0];
    if (canonical && !sitemapUrls.has(canonical))
      issues.push({ rule: 'sitemap', path, message: `indexable canonical is missing from sitemap: ${canonical}` });
  }

  const llmsLinks = [...llms.matchAll(/\[[^\]]+\]\((https:\/\/[^)]+)\)/g)].map((match) => match[1]!);
  if (!/^#\s+\S+/m.test(llms) || !/^>\s+\S+/m.test(llms) || llmsLinks.length < 3)
    issues.push({
      rule: 'llms-txt',
      path: 'llms.txt',
      message: 'expected a title, summary, and at least three absolute HTTPS links',
    });
  return issues;
}

try {
  const paths = (await htmlFiles(site)).sort();
  const pages = await Promise.all(
    paths.map(async (path) => ({ path, html: await readFile(join(site, path), 'utf8') })),
  );
  const auditedPages = pages.filter(({ html }) => !/http-equiv=["']refresh["']/i.test(html));
  const issues = [...pages.flatMap(({ path, html }) => auditPage(path, html)), ...(await auditSite(pages))];

  if (issues.length) {
    for (const issue of issues) process.stderr.write(`[ERROR] ${issue.rule} ${issue.path}: ${issue.message}\n`);
    process.stderr.write(`SEO lint failed: ${issues.length} ${issues.length === 1 ? 'issue' : 'issues'}\n`);
    process.exitCode = 1;
  } else {
    const skipped = pages.length - auditedPages.length;
    process.stdout.write(
      `SEO lint passed: ${auditedPages.length} ${auditedPages.length === 1 ? 'page' : 'pages'}${skipped ? ` (${skipped} redirects skipped)` : ''}\n`,
    );
  }
} catch (error) {
  process.stderr.write(`SEO lint failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
