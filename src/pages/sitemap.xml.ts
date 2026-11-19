import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { categoryPath, scenarioPath, toolCategoryPath, toolPath } from '../domain/routes';

export const GET: APIRoute = async ({ site }) => {
  const base = site ?? new URL('https://example.com');
  const [scenarioShared, scenarioLocales, toolShared, toolLocales, homes] = await Promise.all([
    getCollection('scenarioShared'),
    getCollection('scenarioLocales'),
    getCollection('toolShared'),
    getCollection('toolLocales'),
    getCollection('homeLocales'),
  ]);
  const scenarioById = new Map(scenarioShared.map((entry) => [entry.id, entry.data]));
  const toolById = new Map(toolShared.map((entry) => [entry.id, entry.data]));
  const home = homes.find((entry) => entry.id === 'en')?.data;
  const categoryUrls =
    home?.status === 'approved'
      ? home.categories
          .filter((category) => category.seo === 'index')
          .map((category) => new URL(categoryPath(category.primary), base).href)
      : [];
  const publishedToolCategories = new Set(
    toolShared.filter((entry) => entry.data.workflow.status === 'published').map((entry) => entry.data.category),
  );
  const toolCategoryUrls =
    home?.status === 'approved'
      ? home.categories
          .filter((category) => category.seo === 'index' && publishedToolCategories.has(category.primary))
          .map((category) => new URL(toolCategoryPath(category.primary), base).href)
      : [];
  const urls = [
    new URL('/', base).href,
    ...['/about', '/contact', '/privacy', '/terms'].map((path) => new URL(path, base).href),
    ...scenarioLocales.flatMap((entry) => {
      const shared = scenarioById.get(entry.id);
      return shared?.workflow.status === 'published' && shared.review?.seo.status === 'index'
        ? [new URL(scenarioPath(shared.category.primary, entry.data.slug), base).href]
        : [];
    }),
    ...toolLocales.flatMap((entry) => {
      const shared = toolById.get(entry.id);
      if (shared?.workflow.status !== 'published' || shared.review?.seo.status !== 'index') return [];
      return [new URL(toolPath(shared.category, entry.data.slug), base).href];
    }),
    ...categoryUrls.filter((url) =>
      scenarioShared.some(
        (entry) =>
          entry.data.workflow.status === 'published' &&
          new URL(categoryPath(entry.data.category.primary), base).href === url,
      ),
    ),
    ...toolCategoryUrls,
  ];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((url) => `<url><loc>${url}</loc></url>`).join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
