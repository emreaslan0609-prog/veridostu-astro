import { contentGraph } from './content-graph';
import { contentAssetUrl } from './content-assets';
import { slugify } from './routes';

export type ToolDirectoryItem = {
  name: string;
  slug: string;
  summary: string;
  icon?: string;
  categorySlug: string;
};

export type ToolDirectoryCategory = {
  name: string;
  slug: string;
  count: number;
};

export async function toolDirectory() {
  const graph = await contentGraph();
  const tools = graph.tools
    .map((entry): ToolDirectoryItem => {
      const capture = entry.shared.assets?.candidate ?? entry.shared.assets?.approved;
      return {
        name: entry.locale.name,
        slug: entry.locale.slug,
        summary: entry.locale.summary,
        icon: capture?.favicon?.path ? contentAssetUrl(`tools/${capture.favicon.path}`) : undefined,
        categorySlug: slugify(entry.shared.category),
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name));
  const categories: ToolDirectoryCategory[] = [
    ...new Map(
      graph.tools.map((tool) => [
        tool.shared.category,
        {
          name: tool.shared.category,
          slug: slugify(tool.shared.category),
          count: graph.tools.filter((item) => item.shared.category === tool.shared.category).length,
        },
      ]),
    ).values(),
  ];
  const byCategory = Object.fromEntries(
    categories.map((category) => [category.slug, tools.filter((tool) => tool.categorySlug === category.slug)]),
  ) as Record<string, ToolDirectoryItem[]>;

  return { tools, categories, byCategory };
}
