import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { toolLocaleSchema, toolSharedSchema } from './domain/tool';
import { scenarioLocaleSchema, scenarioSharedSchema } from './domain/scenario';
import { homeLocaleSchema } from './domain/home';

// Tool locale records include localized pricing-plan content from the shared Tool schema contract.
const contentRoot = process.env.CONTENT_ROOT ?? './src/content/tools';
const scenarioRoot =
  process.env.CONTENT_SCENARIO_ROOT ??
  (process.env.CONTENT_ROOT ? './tests/fixtures/empty-scenarios' : './src/content/scenarios');
const homeRoot = process.env.HOME_CONTENT_ROOT ?? './src/content/home';

const toolShared = defineCollection({
  loader: glob({
    pattern: '**/_shared.yml',
    base: contentRoot,
    generateId: ({ entry }) => entry.split('/')[0] ?? entry,
  }),
  schema: toolSharedSchema,
});

const toolLocales = defineCollection({
  loader: glob({ pattern: '**/en.yml', base: contentRoot, generateId: ({ entry }) => entry.split('/')[0] ?? entry }),
  schema: toolLocaleSchema,
});

const scenarioShared = defineCollection({
  loader: glob({
    pattern: '**/_shared.yml',
    base: scenarioRoot,
    generateId: ({ entry }) => entry.split('/')[0] ?? entry,
  }),
  schema: scenarioSharedSchema,
});

const scenarioLocales = defineCollection({
  loader: glob({ pattern: '**/en.yml', base: scenarioRoot, generateId: ({ entry }) => entry.split('/')[0] ?? entry }),
  schema: scenarioLocaleSchema,
});

const homeLocales = defineCollection({
  loader: glob({ pattern: 'en.yml', base: homeRoot, generateId: () => 'en' }),
  schema: homeLocaleSchema,
});

export const collections = { toolShared, toolLocales, scenarioShared, scenarioLocales, homeLocales };
