import type { z } from 'zod';
import type { scenarioLocaleSchema, scenarioSharedSchema } from './scenario';
import { validateScenarioPageReferences } from './scenario-page';
import { scenarioPath } from './routes';

type Shared = z.infer<typeof scenarioSharedSchema>;
type Locale = z.infer<typeof scenarioLocaleSchema>;

export type StructuredScenarioRecord = { id: string; shared: Shared; locale: Locale };

/**
 * The formal route and scale benchmark share this manifest boundary. A record
 * cannot become a static route until all stable Tool/Scenario references pass.
 */
export function createScenarioRouteManifest(scenarios: StructuredScenarioRecord[], availableToolIds: Set<string>) {
  const scenarioIds = new Set<string>();
  const slugs = new Set<string>();
  const relatedScenarioIdsByTool = new Map<string, string[]>();

  for (const scenario of scenarios) {
    if (scenarioIds.has(scenario.id)) throw new Error(`Duplicate Scenario ID "${scenario.id}"`);
    if (slugs.has(scenario.locale.slug)) throw new Error(`Duplicate Scenario slug "${scenario.locale.slug}"`);
    scenarioIds.add(scenario.id);
    slugs.add(scenario.locale.slug);
  }

  const routes = scenarios.map((scenario) => {
    validateScenarioPageReferences(scenario.id, scenario.shared, scenario.locale, availableToolIds, scenarioIds);
    for (const toolId of scenario.shared.toolIds) {
      const related = relatedScenarioIdsByTool.get(toolId) ?? [];
      related.push(scenario.id);
      relatedScenarioIdsByTool.set(toolId, related);
    }
    return {
      id: scenario.id,
      slug: scenario.locale.slug,
      path: scenarioPath(scenario.shared.category.primary, scenario.locale.slug),
      scenario,
    };
  });

  return { routes, relatedScenarioIdsByTool };
}
