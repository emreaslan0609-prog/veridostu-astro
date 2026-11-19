import type { z } from 'zod';
import type { scenarioBlockSchema, scenarioLocaleSchema, scenarioSharedSchema } from './scenario';

export type ScenarioBlock = z.infer<typeof scenarioBlockSchema>;

export type ScenarioNavigationItem = {
  id: string;
  label: string;
};

/**
 * Navigation is an editorial property of an existing block, never a second list
 * of page sections. This keeps visual, reading, and keyboard order identical.
 */
export function scenarioNavigation(blocks: ScenarioBlock[]): ScenarioNavigationItem[] {
  return blocks.flatMap((block) => (block.navLabel ? [{ id: block.id, label: block.navLabel }] : []));
}

type ScenarioLocale = z.infer<typeof scenarioLocaleSchema>;
type ScenarioShared = z.infer<typeof scenarioSharedSchema>;

function unique(values: string[], message: string) {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) throw new Error(`${message}: ${value}`);
    seen.add(value);
  }
}

/**
 * Cross-record validation belongs at the page boundary: a Content Collection
 * entry can validate its own shape, but only the route has all Tool and Scenario
 * records required to prove that stable references resolve.
 */
export function validateScenarioPageReferences(
  id: string,
  shared: ScenarioShared,
  locale: ScenarioLocale,
  availableToolIds: Set<string>,
  availableScenarioIds: Set<string>,
) {
  unique(shared.toolIds, `Scenario ${id} contains a duplicate Tool reference`);
  const allowedTools = new Set(shared.toolIds);
  for (const toolId of shared.toolIds) {
    if (!availableToolIds.has(toolId)) throw new Error(`Scenario ${id} references missing Tool record: ${toolId}`);
  }

  const recommendations = locale.recommendations ?? [];
  if (recommendations.length > 0) {
    unique(
      recommendations.map((item) => item.toolId),
      `Scenario ${id} contains a duplicate recommendation`,
    );
    const recommendationTools = new Set(recommendations.map((item) => item.toolId));
    for (const toolId of shared.toolIds) {
      if (!recommendationTools.has(toolId))
        throw new Error(`Scenario ${id} is missing a recommendation for Tool: ${toolId}`);
    }
    for (const toolId of recommendationTools) {
      if (!allowedTools.has(toolId))
        throw new Error(`Scenario ${id} recommendation is not a shared Tool reference: ${toolId}`);
    }
  }

  const validateTools = (location: string, toolIds: string[]) => {
    unique(toolIds, `Scenario ${id} ${location} contains a duplicate Tool reference`);
    for (const toolId of toolIds) {
      if (!allowedTools.has(toolId))
        throw new Error(`Scenario ${id} ${location} references Tool outside shared.toolIds: ${toolId}`);
    }
  };

  validateTools('primary approach', locale.primaryApproach.toolIds);
  validateTools(
    'alternatives',
    locale.alternatives.map((alternative) => alternative.toolId),
  );
  unique(
    [...locale.primaryApproach.toolIds, ...locale.alternatives.map((alternative) => alternative.toolId)],
    `Scenario ${id} repeats a Tool between its primary approach and alternatives`,
  );

  for (const block of locale.blocks) {
    if (block.type === 'QuickPicks') {
      const toolIds = block.items?.map((item) => item.toolId) ?? block.groups?.flatMap((group) => group.toolIds) ?? [];
      validateTools(`block ${block.id}`, toolIds);
      if (block.groups)
        unique(
          block.groups.map((group) => group.id),
          `Scenario ${id} block ${block.id} contains a duplicate group ID`,
        );
    }
    if (block.type === 'ComparisonTable') validateTools(`block ${block.id}`, block.toolIds);
    if (block.type === 'RelatedTools') validateTools(`block ${block.id} pinned Tools`, block.pinnedToolIds);
    if (block.type === 'ToolDetails')
      validateTools(`block ${block.id}`, block.items?.map((item) => item.toolId) ?? block.toolIds ?? []);
    if (block.type === 'Workflow')
      validateTools(
        `block ${block.id}`,
        block.stages.map((stage) => stage.toolId),
      );
    if (block.type === 'DecisionGuide')
      validateTools(
        `block ${block.id}`,
        block.choices.flatMap((choice) => choice.toolIds),
      );
    if (block.type === 'RelatedScenarios') {
      unique(
        block.pinnedScenarioIds,
        `Scenario ${id} block ${block.id} contains a duplicate pinned Scenario reference`,
      );
      for (const scenarioId of block.pinnedScenarioIds) {
        if (scenarioId === id) throw new Error(`Scenario ${id} block ${block.id} cannot reference itself`);
        if (!availableScenarioIds.has(scenarioId))
          throw new Error(
            `Scenario ${id} block ${block.id} references a Scenario that is not display eligible: ${scenarioId}`,
          );
      }
    }
    if (block.type === 'ComparisonTable') {
      const dimensionIds = block.dimensions.flatMap((dimension) => (dimension.id ? [dimension.id] : []));
      unique(dimensionIds, `Scenario ${id} block ${block.id} contains a duplicate dimension ID`);
      for (const dimension of block.dimensions) {
        if (!dimension.values) continue;
        const valueTools = Object.keys(dimension.values);
        if (
          valueTools.length !== block.toolIds.length ||
          block.toolIds.some((toolId) => !valueTools.includes(toolId))
        ) {
          throw new Error(
            `Scenario ${id} comparison dimension ${dimension.label} must define exactly the ordered Tools`,
          );
        }
      }
      if (recommendations.length > 0 && dimensionIds.length === block.dimensions.length) {
        const expected = new Set(dimensionIds);
        for (const toolId of block.toolIds) {
          const recommendation = recommendations.find((item) => item.toolId === toolId);
          if (!recommendation)
            throw new Error(`Scenario ${id} comparison references Tool without a recommendation: ${toolId}`);
          const actual = Object.keys(recommendation.comparisonValues);
          if (actual.length !== expected.size || actual.some((dimensionId) => !expected.has(dimensionId))) {
            throw new Error(
              `Scenario ${id} recommendation ${toolId} must define every comparison dimension exactly once`,
            );
          }
        }
      }
      for (const view of block.views ?? []) {
        for (const dimensionId of view.dimensionIds) {
          if (!dimensionIds.includes(dimensionId))
            throw new Error(`Scenario ${id} comparison view ${view.id} references missing dimension: ${dimensionId}`);
        }
      }
    }
  }
}
