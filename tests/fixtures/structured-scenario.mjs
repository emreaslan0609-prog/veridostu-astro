export function structuredScenarioLocale({
  title,
  slug,
  summary = 'A focused workflow for a concrete task.',
  toolIds,
  alternatives = [],
  trial,
  blocks,
  ...overrides
}) {
  const contentBlocks = blocks?.length
    ? blocks
    : [
        {
          id: 'guide',
          type: 'Callout',
          title: 'Start here',
          tone: 'note',
          text: 'Review the result before using it.',
        },
      ];
  return {
    locale: 'en',
    format: 'structured',
    title,
    slug,
    summary,
    seo: { description: summary },
    hero: {
      title: [{ parts: [{ text: title, highlight: true }] }],
      summary,
      cta: { label: 'Start', target: `#${contentBlocks[0].id}` },
    },
    audience: 'People completing this task.',
    inputPreparation: ['Prepare permitted source material.'],
    primaryApproach: {
      toolIds: [toolIds[0]],
      steps: ['Create a draft.'],
      resultChecks: ['Review the result.'],
      trial: trial ?? {
        evidence: 'synthetic-test',
        testedAt: '2026-09-14',
        inputSummary: 'Fixture input.',
        outputSummary: 'Fixture output.',
        checks: ['Checked.'],
        note: 'Fixture only.',
      },
    },
    alternatives,
    limitations: ['Review before sharing.'],
    blocks: contentBlocks,
    ...overrides,
  };
}
