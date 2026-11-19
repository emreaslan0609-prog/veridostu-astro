import { z } from 'zod';
import { approvalRecordSchema } from './publication';

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const nonEmptyList = z.array(z.string().min(1)).min(1);
const markdownContentSchema = z
  .string()
  .min(1)
  .refine((value) => !/<\/?[a-z][^>]*>/i.test(value), 'RichText does not accept HTML');
const testedAtSchema = z.union([z.iso.date(), z.date().transform((value) => value.toISOString().slice(0, 10))]);
const timestampSchema = z.union([z.iso.datetime(), z.date().transform((value) => value.toISOString())]);
export const aspectRatioSchema = z.string().regex(/^[1-9]\d*(?:\.\d+)?:[1-9]\d*(?:\.\d+)?$/);
export const focalPointSchema = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });
const generatedCoverAuditShape = {
  promptVersion: z.literal('scenario-cover-v2'),
  humanPresence: z.enum(['none', 'contextual-exception']),
  humanExceptionReason: z.string().min(1).optional(),
  finalPrompt: z.string().min(1),
  visualInspection: z.object({
    status: z.literal('passed'),
    checkedAt: timestampSchema,
    attempt: z.number().int().min(1).max(3),
    notes: z.string().min(1),
  }),
};
function validateHumanPresence(
  value: { humanPresence?: 'none' | 'contextual-exception'; humanExceptionReason?: string },
  context: z.RefinementCtx,
) {
  if (value.humanPresence === 'contextual-exception' && !value.humanExceptionReason)
    context.addIssue({
      code: 'custom',
      path: ['humanExceptionReason'],
      message: 'A contextual human exception requires a concrete reason',
    });
  if (value.humanPresence === 'none' && value.humanExceptionReason)
    context.addIssue({
      code: 'custom',
      path: ['humanExceptionReason'],
      message: 'A no-human cover cannot declare a human exception reason',
    });
}
function validateStoredGeneratedCoverAudit(
  value: {
    promptVersion?: 'scenario-cover-v2';
    humanPresence?: 'none' | 'contextual-exception';
    humanExceptionReason?: string;
    finalPrompt?: string;
    visualInspection?: unknown;
  },
  context: z.RefinementCtx,
) {
  const requiredAuditFields = ['promptVersion', 'humanPresence', 'finalPrompt', 'visualInspection'] as const;
  const hasAuditData = [...requiredAuditFields, 'humanExceptionReason' as const].some(
    (field) => value[field] !== undefined,
  );
  if (hasAuditData) {
    for (const field of requiredAuditFields) {
      if (value[field] === undefined)
        context.addIssue({
          code: 'custom',
          path: [field],
          message: 'Generated-cover v2 audit fields must be stored together',
        });
    }
  }
  validateHumanPresence(value, context);
}
const generatedCoverBaseSchema = z.object({
  kind: z.literal('generated'),
  generator: z.string().min(1),
  theme: z.string().min(1),
  createdAt: timestampSchema,
});
export const auditedGeneratedCoverProvenanceSchema = generatedCoverBaseSchema
  .extend(generatedCoverAuditShape)
  .superRefine(validateHumanPresence);
export const coverProvenanceSchema = z.discriminatedUnion('kind', [
  generatedCoverBaseSchema
    .extend({
      promptVersion: generatedCoverAuditShape.promptVersion.optional(),
      humanPresence: generatedCoverAuditShape.humanPresence.optional(),
      humanExceptionReason: generatedCoverAuditShape.humanExceptionReason,
      finalPrompt: generatedCoverAuditShape.finalPrompt.optional(),
      visualInspection: generatedCoverAuditShape.visualInspection.optional(),
    })
    .superRefine(validateStoredGeneratedCoverAudit),
  z.object({ kind: z.literal('owned'), owner: z.string().min(1), usageBasis: z.string().min(1) }),
  z.object({
    kind: z.literal('external'),
    sourceUrl: z.url({ protocol: /^https?$/ }),
    licenseBasis: z.string().min(1),
  }),
  z.object({
    kind: z.literal('tool-approved-screenshot'),
    toolId: slugSchema,
    captureId: slugSchema,
    usageBasis: z.string().min(1),
  }),
]);
export const coverCandidateSchema = z.object({
  candidateId: slugSchema,
  src: z.string().regex(/^[a-z0-9][a-z0-9._/-]*$/),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  aspectRatio: aspectRatioSchema,
  focalPoint: focalPointSchema.default({ x: 0.5, y: 0.5 }),
  provenance: coverProvenanceSchema,
  review: z.discriminatedUnion('status', [
    z.object({ status: z.literal('candidate') }),
    z.object({ status: z.literal('approved'), reviewedAt: timestampSchema }),
    z.object({ status: z.literal('rejected'), reason: z.string().min(1), reviewedAt: timestampSchema }),
  ]),
});

export const scenarioTrialSchema = z.discriminatedUnion('evidence', [
  z.object({
    evidence: z.literal('operator-submitted'),
    testedAt: testedAtSchema,
    inputSummary: z.string().min(1),
    outputSummary: z.string().min(1),
    checks: nonEmptyList,
  }),
  z.object({
    evidence: z.literal('synthetic-test'),
    testedAt: testedAtSchema,
    inputSummary: z.string().min(1),
    outputSummary: z.string().min(1),
    checks: nonEmptyList,
    note: z.string().min(1),
  }),
]);

const blockBase = { id: slugSchema, title: z.string().min(1).optional(), navLabel: z.string().min(1).optional() };
const exampleInputSchema = z.object({ speaker: z.string().min(1).optional(), body: z.string().min(1) }).strict();
const exampleResultSchema = z
  .object({
    type: z.string().min(1),
    body: z.string().min(1),
    supplementary: z.string().min(1).optional(),
    status: z.enum(['confirmed', 'pending']).default('confirmed'),
    pending: z.string().min(1).optional(),
  })
  .strict()
  .superRefine((result, context) => {
    if (result.status === 'pending' && !result.pending)
      context.addIssue({ code: 'custom', path: ['pending'], message: 'Pending results require an explanation' });
    if (result.status === 'confirmed' && result.pending)
      context.addIssue({
        code: 'custom',
        path: ['pending'],
        message: 'Confirmed results cannot include a pending explanation',
      });
  });
const quickPickItemSchema = z
  .object({ toolId: slugSchema, label: z.string().min(1), reason: z.string().min(1) })
  .strict();
const quickPickGroupSchema = z
  .object({
    id: slugSchema,
    title: z.string().min(1),
    toolIds: z.array(slugSchema).min(1),
  })
  .strict();
const comparisonValueSchema = z
  .object({
    value: z.string().min(1),
    source: z.url({ protocol: /^https?$/ }).optional(),
  })
  .strict();
const comparisonDimensionSchema = z
  .object({
    id: slugSchema.optional(),
    label: z.string().min(1),
    values: z.record(slugSchema, z.string().min(1)).optional(),
  })
  .strict();
const toolDetailItemSchema = z
  .object({
    toolId: slugSchema,
    summary: z.string().min(1),
    bestFor: z.string().min(1).optional(),
    limitations: nonEmptyList.optional(),
  })
  .strict();
export const scenarioBlockSchema = z.discriminatedUnion('type', [
  z
    .object({
      ...blockBase,
      type: z.literal('Steps'),
      variant: z.enum(['numbered', 'timeline', 'editorial']).optional(),
      items: z.array(z.object({ heading: z.string().min(1), body: z.string().min(1) }).strict()).min(1),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('Workflow'),
      variant: z.enum(['linear', 'handoff']).optional(),
      stages: z
        .array(
          z
            .object({
              heading: z.string().min(1),
              toolId: slugSchema,
              input: z.string().min(1),
              output: z.string().min(1),
              instruction: z.string().min(1),
            })
            .strict(),
        )
        .min(1),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('Example'),
      variant: z.enum(['prompt', 'worked', 'before-after']).default('before-after'),
      inputLabel: z.string().min(1),
      inputItems: z.array(exampleInputSchema).min(1),
      outputLabel: z.string().min(1),
      results: z.array(exampleResultSchema).min(1),
      explanation: z.string().min(1).optional(),
      disclosure: z.string().min(1).optional(),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('RichText'),
      variant: z.enum(['prose', 'columns']).optional(),
      markdown: markdownContentSchema.optional(),
      paragraphs: nonEmptyList.optional(),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('QuickPicks'),
      variant: z.enum(['cards', 'rows', 'grouped']).optional(),
      items: z.array(quickPickItemSchema).min(1).optional(),
      groups: z.array(quickPickGroupSchema).min(1).optional(),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('ToolDetails'),
      variant: z.enum(['editorial', 'compact', 'showcase']).optional(),
      items: z.array(toolDetailItemSchema).min(1).optional(),
      toolIds: z.array(slugSchema).min(1).optional(),
      caption: z.string().min(1).optional(),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('ComparisonTable'),
      variant: z.enum(['table', 'grouped', 'decision']).optional(),
      toolIds: z.array(slugSchema).min(1),
      dimensions: z.array(comparisonDimensionSchema).min(1),
      caption: z.string().min(1).optional(),
      views: z
        .array(
          z.object({ id: slugSchema, label: z.string().min(1), dimensionIds: z.array(slugSchema).min(1) }).strict(),
        )
        .min(1)
        .optional(),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('DecisionGuide'),
      variant: z.enum(['list', 'matrix']).optional(),
      choices: z
        .array(
          z
            .object({
              condition: z.string().min(1),
              recommendation: z.string().min(1),
              toolIds: z.array(slugSchema).min(1),
            })
            .strict(),
        )
        .min(1),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('Checklist'),
      variant: z.enum(['static', 'interactive']).optional(),
      items: nonEmptyList,
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('FAQ'),
      variant: z.enum(['expanded', 'accordion', 'flat']).optional(),
      items: z.array(z.object({ question: z.string().min(1), answer: z.string().min(1) }).strict()).min(1),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('RelatedScenarios'),
      variant: z.enum(['cards', 'links']).optional(),
      pinnedScenarioIds: z.array(slugSchema).default([]),
      strategy: z.enum(['shared-category', 'shared-tools', 'hybrid']).default('shared-category'),
      limit: z.number().int().positive().max(12).default(3),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('RelatedTools'),
      variant: z.enum(['cards', 'links']).optional(),
      pinnedToolIds: z.array(slugSchema).default([]),
      strategy: z.literal('scenario-tools').default('scenario-tools'),
      limit: z.number().int().positive().max(12).default(6),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('Callout'),
      variant: z.enum(['inline', 'panel']).optional(),
      tone: z.enum(['note', 'tip', 'warning']),
      text: z.string().min(1),
    })
    .strict(),
  z
    .object({
      ...blockBase,
      type: z.literal('Template'),
      variant: z.enum(['copyable', 'review']).optional(),
      body: z.string().min(1),
      helperText: z.string().min(1).optional(),
      copy: z.object({ label: z.string().min(1), successMessage: z.string().min(1) }).strict(),
      checklist: z
        .object({ title: z.string().min(1), items: nonEmptyList })
        .strict()
        .optional(),
    })
    .strict(),
]);
const scenarioBlocksSchema = z
  .array(scenarioBlockSchema)
  .min(1)
  .superRefine((blocks, context) => {
    const seen = new Set<string>();
    blocks.forEach((block, index) => {
      if (seen.has(block.id))
        context.addIssue({ code: 'custom', path: [index, 'id'], message: `Duplicate block id: ${block.id}` });
      seen.add(block.id);
      if (block.type === 'RichText' && !block.markdown && !block.paragraphs)
        context.addIssue({ code: 'custom', path: [index], message: 'RichText requires Markdown content' });
      if (
        block.type === 'Example' &&
        block.variant === 'before-after' &&
        block.inputItems.length !== block.results.length
      )
        context.addIssue({
          code: 'custom',
          path: [index, 'results'],
          message: 'Before-after Example requires one result for each input item',
        });
      if (block.type === 'QuickPicks' && !block.items && !block.groups)
        context.addIssue({ code: 'custom', path: [index], message: 'QuickPicks requires items or groups' });
      if (block.type === 'QuickPicks' && block.items && block.groups)
        context.addIssue({ code: 'custom', path: [index], message: 'QuickPicks cannot define both items and groups' });
      if (block.type === 'ToolDetails' && !block.items && !block.toolIds)
        context.addIssue({ code: 'custom', path: [index], message: 'ToolDetails requires items or toolIds' });
      if (block.type === 'ToolDetails' && block.items && block.toolIds)
        context.addIssue({
          code: 'custom',
          path: [index],
          message: 'ToolDetails cannot define both items and toolIds',
        });
      if (block.type === 'ComparisonTable')
        block.dimensions.forEach((dimension, dimensionIndex) => {
          if (!dimension.values && !dimension.id)
            context.addIssue({
              code: 'custom',
              path: [index, 'dimensions', dimensionIndex],
              message: 'Comparison dimensions without inline values require a stable ID',
            });
        });
    });
  });

export const scenarioRecommendationSchema = z
  .object({
    toolId: slugSchema,
    choiceReason: z.string().min(1),
    applicability: z.string().min(1),
    limitation: z.string().min(1),
    workflowRole: z.string().min(1),
    startingCheck: z.string().min(1),
    comparisonValues: z.record(slugSchema, comparisonValueSchema),
  })
  .strict();

const scenarioContentFields = {
  format: z.literal('structured'),
  title: z.string().min(1),
  slug: slugSchema,
  summary: z.string().min(1),
  seo: z.object({ description: z.string().min(1) }).strict(),
  hero: z
    .object({
      eyebrow: z.string().min(1).optional(),
      title: z
        .array(
          z
            .object({
              parts: z
                .array(
                  z
                    .object({
                      text: z.string().min(1),
                      emphasis: z.boolean().default(false),
                      highlight: z.boolean().default(false),
                    })
                    .strict(),
                )
                .min(1),
            })
            .strict(),
        )
        .min(1),
      summary: z.string().min(1),
      cta: z.object({ label: z.string().min(1), target: z.string().regex(/^#[a-z0-9]+(?:-[a-z0-9]+)*$/) }).strict(),
    })
    .strict(),
  audience: z.string().min(1),
  inputPreparation: nonEmptyList,
  primaryApproach: z.object({
    toolIds: z.array(slugSchema).min(1),
    steps: nonEmptyList,
    resultChecks: nonEmptyList,
    trial: scenarioTrialSchema.optional(),
  }),
  alternatives: z.array(
    z.object({
      toolId: slugSchema,
      bestFor: z.string().min(1),
      differences: z.string().min(1),
      switchWhen: z.string().min(1),
    }),
  ),
  limitations: nonEmptyList,
  layout: z.enum(['guide', 'comparison', 'decision']).default('guide'),
  recommendations: z.array(scenarioRecommendationSchema).optional(),
  blocks: scenarioBlocksSchema,
};

function validateStructuredPage(
  data: {
    title?: string;
    seo?: unknown;
    hero?: {
      title: { parts: { text: string; highlight: boolean }[] }[];
      cta: { target: string };
    };
    blocks: { id: string }[];
  },
  context: z.RefinementCtx,
) {
  if (data.hero && !data.blocks.some((block) => `#${block.id}` === data.hero?.cta.target))
    context.addIssue({
      code: 'custom',
      path: ['hero', 'cta', 'target'],
      message: 'Hero CTA target must reference an existing block',
    });
  if (data.title && data.hero) {
    const heroTitle = data.hero.title
      .flatMap((line) => line.parts)
      .map((part) => part.text)
      .join('');
    if (heroTitle !== data.title)
      context.addIssue({
        code: 'custom',
        path: ['hero', 'title'],
        message: 'Hero title parts must concatenate to the Scenario title exactly',
      });
    const highlights = data.hero.title.flatMap((line) => line.parts).filter((part) => part.highlight);
    if (highlights.length !== 1)
      context.addIssue({
        code: 'custom',
        path: ['hero', 'title'],
        message: 'Hero title must contain exactly one highlighted part',
      });
  }
}

export const newScenarioInputSchema = z
  .object({
    ...scenarioContentFields,
    format: z.literal('structured').default('structured'),
    locale: z.literal('en').default('en'),
    category: z.object({ primary: z.string().min(1), secondary: z.string().min(1) }),
    sourceRecordId: slugSchema.optional(),
    toolIds: z.array(slugSchema).min(1),
  })
  .strict()
  .superRefine(validateStructuredPage);

export const scenarioSharedSchema = z.object({
  id: slugSchema,
  sourceRecordId: slugSchema.optional(),
  category: z.object({ primary: z.string().min(1), secondary: z.string().min(1) }),
  toolIds: z.array(slugSchema).min(1),
  workflow: z.object({
    status: z.enum(['candidate', 'rejected', 'approved', 'published']),
    revision: z.number().int().positive(),
    rejectionReason: z.string().min(1).optional(),
  }),
  cover: z.object({ candidates: z.array(coverCandidateSchema), selectedCandidateId: slugSchema.optional() }).optional(),
  review: approvalRecordSchema.optional(),
  publishedAt: timestampSchema.optional(),
});

export const scenarioLocaleSchema = z
  .object({
    locale: z.literal('en'),
    ...scenarioContentFields,
    cover: z.object({ alts: z.record(slugSchema, z.string().min(1)) }).optional(),
  })
  .strict()
  .superRefine(validateStructuredPage);

export const generatedCoverInputSchema = z.object({
  theme: z.string().min(1),
  alt: z.string().min(1),
  aspectRatio: aspectRatioSchema.default('16:9'),
  focalPoint: focalPointSchema.default({ x: 0.5, y: 0.5 }),
});
export const importedCoverInputSchema = z.object({
  path: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string().min(1),
  aspectRatio: aspectRatioSchema.default('16:9'),
  focalPoint: focalPointSchema.default({ x: 0.5, y: 0.5 }),
  provenance: z.union([
    auditedGeneratedCoverProvenanceSchema,
    coverProvenanceSchema.refine((value) => value.kind !== 'generated', {
      message: 'New generated covers require scenario-cover-v2 prompt and visual-inspection provenance',
    }),
  ]),
});
