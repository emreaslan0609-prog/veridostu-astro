import { getCollection } from 'astro:content';
import type { z } from 'zod';
import type { scenarioLocaleSchema, scenarioSharedSchema } from './scenario';
import {
  toolPageContentSchema,
  validateToolAlternativeReferences,
  type toolLocaleSchema,
  type toolSharedSchema,
} from './tool';
import { visibleStatus } from './routes';

type Entry<T> = { id: string; data: T };
type ToolShared = z.infer<typeof toolSharedSchema>;
type ToolLocale = z.infer<typeof toolLocaleSchema>;
type ScenarioShared = z.infer<typeof scenarioSharedSchema>;
type ScenarioLocale = z.infer<typeof scenarioLocaleSchema>;

export type ToolRecord = { id: string; shared: ToolShared; locale: ToolLocale };
export type ScenarioRecord = { id: string; shared: ScenarioShared; locale: ScenarioLocale };

export type RelatedScenarioControl = {
  strategy: 'shared-category' | 'shared-tools' | 'hybrid';
  limit: number;
  pinnedScenarioIds: string[];
};

export type RelatedToolControl = {
  strategy: 'scenario-tools';
  limit: number;
  pinnedToolIds: string[];
};

function unique(values: string[], message: (value: string) => string) {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) throw new Error(message(value));
    seen.add(value);
  }
}

function ordered<T>(pinned: string[], candidates: T[], id: (value: T) => string) {
  const rank = new Map(pinned.map((value, index) => [value, index]));
  const candidateOrder = new Map(candidates.map((value, index) => [id(value), index]));
  return [...candidates].sort((left, right) => {
    const leftRank = rank.get(id(left));
    const rightRank = rank.get(id(right));
    if (leftRank !== undefined || rightRank !== undefined)
      return (leftRank ?? Number.MAX_SAFE_INTEGER) - (rightRank ?? Number.MAX_SAFE_INTEGER);
    return candidateOrder.get(id(left))! - candidateOrder.get(id(right))!;
  });
}

export function createContentGraph(
  toolSharedEntries: Entry<ToolShared>[],
  toolLocaleEntries: Entry<ToolLocale>[],
  scenarioSharedEntries: Entry<ScenarioShared>[],
  scenarioLocaleEntries: Entry<ScenarioLocale>[],
) {
  const toolLocaleById = new Map(toolLocaleEntries.map((entry) => [entry.id, entry.data]));
  const scenarioLocaleById = new Map(scenarioLocaleEntries.map((entry) => [entry.id, entry.data]));
  const allToolSharedById = new Map(toolSharedEntries.map((entry) => [entry.id, entry.data]));

  unique(
    toolSharedEntries.map((entry) => entry.data.id),
    (id) => `Duplicate Tool ID "${id}"`,
  );
  unique(
    scenarioSharedEntries.map((entry) => entry.data.id),
    (id) => `Duplicate Scenario ID "${id}"`,
  );
  for (const entry of toolSharedEntries)
    if (entry.id !== entry.data.id)
      throw new Error(`Tool entry ${entry.id} declares a different stable ID: ${entry.data.id}`);
  for (const entry of scenarioSharedEntries)
    if (entry.id !== entry.data.id)
      throw new Error(`Scenario entry ${entry.id} declares a different stable ID: ${entry.data.id}`);

  const tools = toolSharedEntries.flatMap((entry) => {
    if (!visibleStatus(entry.data.workflow.status)) return [];
    const locale = toolLocaleById.get(entry.id);
    if (!locale) throw new Error(`Display-eligible Tool ${entry.id} is missing its English locale record`);
    if (!entry.data.factGroups || entry.data.facts.some((fact) => !fact.id || !fact.groupId)) {
      throw new Error(`Display-eligible Tool ${entry.id} must use stable fact groups and fact IDs`);
    }
    toolPageContentSchema.parse({ shared: entry.data, locale });
    return [{ id: entry.id, shared: entry.data, locale }];
  });
  const scenarios = scenarioSharedEntries.flatMap((entry) => {
    if (!visibleStatus(entry.data.workflow.status)) return [];
    const locale = scenarioLocaleById.get(entry.id);
    if (!locale) throw new Error(`Display-eligible Scenario ${entry.id} is missing its English locale record`);
    return [{ id: entry.id, shared: entry.data, locale }];
  });

  unique(
    tools.map((entry) => entry.locale.slug),
    (slug) => `Duplicate Tool slug "${slug}"`,
  );
  unique(
    scenarios.map((entry) => entry.locale.slug),
    (slug) => `Duplicate Scenario slug "${slug}"`,
  );

  const toolById = new Map(tools.map((entry) => [entry.id, entry]));
  const scenarioById = new Map(scenarios.map((entry) => [entry.id, entry]));
  const scenarioOrder = new Map(scenarios.map((entry, index) => [entry.id, index]));
  for (const scenario of scenarios) {
    unique(
      scenario.shared.toolIds,
      (toolId) => `Scenario ${scenario.id} contains a duplicate Tool reference: ${toolId}`,
    );
    for (const toolId of scenario.shared.toolIds) {
      if (!allToolSharedById.has(toolId) || !toolLocaleById.has(toolId))
        throw new Error(`Scenario ${scenario.id} references missing Tool record: ${toolId}`);
      if (!toolById.has(toolId))
        throw new Error(`Scenario ${scenario.id} references Tool that is not display eligible: ${toolId}`);
    }
  }

  const relatedScenarioIdsByTool = new Map<string, string[]>();
  const scenarioIdsByPrimaryCategory = new Map<string, string[]>();
  const coOccurrence = new Map<string, Map<string, number>>();
  for (const scenario of scenarios) {
    const categoryScenarios = scenarioIdsByPrimaryCategory.get(scenario.shared.category.primary) ?? [];
    categoryScenarios.push(scenario.id);
    scenarioIdsByPrimaryCategory.set(scenario.shared.category.primary, categoryScenarios);
    for (const toolId of scenario.shared.toolIds) {
      const related = relatedScenarioIdsByTool.get(toolId) ?? [];
      related.push(scenario.id);
      relatedScenarioIdsByTool.set(toolId, related);
      const scores = coOccurrence.get(toolId) ?? new Map<string, number>();
      for (const otherToolId of scenario.shared.toolIds) {
        if (otherToolId !== toolId) scores.set(otherToolId, (scores.get(otherToolId) ?? 0) + 1);
      }
      coOccurrence.set(toolId, scores);
    }
  }

  for (const tool of tools) {
    validateToolAlternativeReferences(tool.id, tool.shared, new Set(toolById.keys()));
  }

  const relatedScenarios = (toolId: string) =>
    (relatedScenarioIdsByTool.get(toolId) ?? []).map((id) => scenarioById.get(id)!);
  const alternatives = (toolId: string) => {
    const tool = toolById.get(toolId);
    if (!tool) return [];
    const control = tool.shared.relations?.alternatives;
    const strategy = control?.strategy ?? 'co-occurrence';
    const scores = coOccurrence.get(toolId) ?? new Map<string, number>();
    const coOccurringIds = [...scores.entries()]
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
      .map(([id]) => id);
    const explicitIds = control?.explicitToolIds ?? [];
    const candidateIds =
      strategy === 'explicit'
        ? explicitIds
        : strategy === 'hybrid'
          ? [...explicitIds, ...coOccurringIds]
          : coOccurringIds;
    const candidates = [...new Set([...(control?.pinnedToolIds ?? []), ...candidateIds])].flatMap(
      (id) => toolById.get(id) ?? [],
    );
    return ordered(control?.pinnedToolIds ?? [], candidates, (entry) => entry.id).slice(0, control?.limit ?? 6);
  };

  const relatedScenariosFor = (scenarioId: string, control: RelatedScenarioControl) => {
    const current = scenarioById.get(scenarioId);
    if (!current) return [];
    unique(
      control.pinnedScenarioIds,
      (id) => `Scenario ${scenarioId} contains a duplicate pinned Scenario reference: ${id}`,
    );
    for (const id of control.pinnedScenarioIds) {
      if (id === scenarioId) throw new Error(`Scenario ${scenarioId} cannot pin itself as related`);
      if (!scenarioById.has(id))
        throw new Error(`Scenario ${scenarioId} pins a Scenario that is not display eligible: ${id}`);
    }
    const candidateIds = new Set<string>();
    if (control.strategy === 'shared-category' || control.strategy === 'hybrid') {
      for (const id of scenarioIdsByPrimaryCategory.get(current.shared.category.primary) ?? []) candidateIds.add(id);
    }
    if (control.strategy === 'shared-tools' || control.strategy === 'hybrid') {
      for (const toolId of current.shared.toolIds) {
        for (const id of relatedScenarioIdsByTool.get(toolId) ?? []) candidateIds.add(id);
      }
    }
    candidateIds.delete(scenarioId);
    const candidates = [...candidateIds]
      .sort((left, right) => scenarioOrder.get(left)! - scenarioOrder.get(right)!)
      .map((id) => scenarioById.get(id)!);
    const pinned = control.pinnedScenarioIds.flatMap((id) => scenarioById.get(id) ?? []);
    return ordered(
      control.pinnedScenarioIds,
      [...new Map([...pinned, ...candidates].map((entry) => [entry.id, entry])).values()],
      (entry) => entry.id,
    ).slice(0, control.limit);
  };

  const relatedToolsFor = (scenarioId: string, control: RelatedToolControl) => {
    const current = scenarioById.get(scenarioId);
    if (!current) return [];
    unique(control.pinnedToolIds, (id) => `Scenario ${scenarioId} contains a duplicate pinned Tool reference: ${id}`);
    for (const id of control.pinnedToolIds) {
      if (!current.shared.toolIds.includes(id))
        throw new Error(`Scenario ${scenarioId} pins Tool outside its shared references: ${id}`);
    }
    const candidates = current.shared.toolIds.map((id) => toolById.get(id)!);
    return ordered(control.pinnedToolIds, candidates, (entry) => entry.id).slice(0, control.limit);
  };

  return {
    tools,
    scenarios,
    toolById,
    scenarioById,
    relatedScenarios,
    alternatives,
    relatedScenariosFor,
    relatedToolsFor,
  };
}

async function loadContentGraph() {
  const [toolShared, toolLocales, scenarioShared, scenarioLocales] = await Promise.all([
    getCollection('toolShared'),
    getCollection('toolLocales'),
    getCollection('scenarioShared'),
    getCollection('scenarioLocales'),
  ]);
  return createContentGraph(toolShared, toolLocales, scenarioShared, scenarioLocales);
}

let productionGraph: ReturnType<typeof loadContentGraph> | undefined;

export function contentGraph() {
  if (!import.meta.env.PROD) return loadContentGraph();
  productionGraph ??= loadContentGraph();
  return productionGraph;
}
