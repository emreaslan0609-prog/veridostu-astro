import { getCollection } from 'astro:content';
import { slugify } from './routes';
import { getCategoryPresentation } from './category-presentation';
import { contentGraph } from './content-graph';

export async function directory() {
  const [graph, homes] = await Promise.all([contentGraph(), getCollection('homeLocales')]);
  const scenarios = graph.scenarios;
  const home = homes.find((entry) => entry.id === 'en')?.data;
  const names = [...new Set(scenarios.map((item) => item.shared.category.primary))];
  const categories = names.map((name) => ({
    name,
    slug: slugify(name),
    count: scenarios.filter((item) => item.shared.category.primary === name).length,
    seo:
      home?.status === 'approved'
        ? (home.categories.find((item) => item.primary === name)?.seo ?? 'noindex')
        : 'noindex',
    description:
      home?.categories.find((item) => item.primary === name)?.description ?? getCategoryPresentation(name).description,
  }));
  return { scenarios, categories, tools: graph.tools, home };
}
