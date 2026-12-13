import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { absoluteSiteUrl } from '../domain/site';
import { scenarioPath, toolPath, categoryPath, toolCategoryPath } from '../domain/routes';
export const GET: APIRoute = async ({ site }) => {
  const [scenarios, scenarioLocales, tools, toolLocales] = await Promise.all([
    getCollection('scenarioShared'),
    getCollection('scenarioLocales'),
    getCollection('toolShared'),
    getCollection('toolLocales'),
  ]);
  const scenarioById = new Map(scenarios.map((s) => [s.id, s.data]));
  const toolById = new Map(tools.map((t) => [t.id, t.data]));
  const paths = [
    '/',
    '/tools',
    '/araclar',
    '/modeller',
    '/fiyatlar',
    '/rehber',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/kaynaklar',
  ];
  for (const entry of scenarioLocales) {
    const shared = scenarioById.get(entry.id);
    if (shared?.workflow.status === 'published' && shared.review?.seo.status === 'index') {
      paths.push(scenarioPath(shared.category.primary, entry.data.slug), categoryPath(shared.category.primary));
    }
  }
  for (const entry of toolLocales) {
    const shared = toolById.get(entry.id);
    if (shared?.workflow.status === 'published' && shared.review?.seo.status === 'index') {
      paths.push(toolPath(shared.category, entry.data.slug));
    }
  }
  // Category landing pages keep their own index eligibility rules.
  for (const category of new Set(
    tools.filter((t) => t.data.workflow.status === 'published').map((t) => t.data.category),
  )) {
    paths.push(toolCategoryPath(category));
  }
  const urls = [...new Set(paths.map((path) => absoluteSiteUrl(path, site)))];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((url) => `<url><loc>${url.replace(/&/g, '&amp;')}</loc></url>`).join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
