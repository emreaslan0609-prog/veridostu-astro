import { z } from 'zod';
import { approvalRecordSchema } from './publication';

const contentIdSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const verifiedDateSchema = z
  .union([z.iso.date(), z.date().transform((value) => value.toISOString().slice(0, 10))])
  .refine((value) => value <= new Date().toISOString().slice(0, 10), 'verifiedAt cannot be in the future');

export const toolFactSchema = z.object({
  id: contentIdSchema.optional(),
  groupId: contentIdSchema.optional(),
  key: z.string().min(1),
  value: z.string().min(1),
  source: z.url({ protocol: /^https?$/ }),
  sourceTitle: z.string().min(1),
  verifiedAt: verifiedDateSchema,
});

export const toolFactGroupSchema = z.object({
  id: contentIdSchema,
});

export const editorToolFactGroupSchema = toolFactGroupSchema
  .extend({
    label: z.string().min(1),
    summary: z.string().min(1).optional(),
  })
  .strict();

export const localizedToolFactGroupSchema = z.object({
  id: contentIdSchema,
  label: z.string().min(1),
  summary: z.string().min(1).optional(),
});

export const localizedToolFactLabelSchema = z.object({
  id: contentIdSchema,
  label: z.string().min(1),
});

export const toolFaqSchema = z
  .object({
    id: contentIdSchema,
    question: z.string().min(1),
    factIds: z.array(contentIdSchema).min(1).optional(),
    answer: z.string().min(1).optional(),
  })
  .refine((item) => item.factIds !== undefined || item.answer !== undefined, {
    message: 'FAQ must reference at least one fact or provide an answer',
  });

export const editorialNoteSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  author: z.string().min(1),
});

export const toolPlanPriceSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('free') }).strict(),
  z.object({ status: z.literal('unknown') }).strict(),
  z.object({ status: z.literal('custom') }).strict(),
  z
    .object({
      status: z.literal('known'),
      amount: z.number().positive(),
      currency: z.string().min(1),
      billingPeriod: z.string().min(1),
    })
    .strict(),
]);

export const toolPricingPlanSchema = z
  .object({
    id: contentIdSchema,
    price: toolPlanPriceSchema,
    source: z.url({ protocol: /^https?$/ }),
    sourceTitle: z.string().min(1),
    verifiedAt: verifiedDateSchema,
  })
  .strict();

export const localizedToolPricingPlanSchema = z
  .object({
    id: contentIdSchema,
    name: z.string().min(1),
    description: z.string().min(1),
    billingNote: z.string().min(1).optional(),
    highlights: z.array(z.string().min(1)).min(1),
  })
  .strict();

export const editorToolPricingPlanSchema = toolPricingPlanSchema
  .extend({
    name: z.string().min(1),
    description: z.string().min(1),
    billingNote: z.string().min(1).optional(),
    highlights: z.array(z.string().min(1)).min(1),
  })
  .strict();

const toolAlternativesSchema = z
  .object({
    strategy: z.enum(['co-occurrence', 'explicit', 'hybrid']).default('co-occurrence'),
    explicitToolIds: z.array(contentIdSchema).default([]),
    pinnedToolIds: z.array(contentIdSchema).default([]),
    limit: z.number().int().positive().max(12).default(6),
  })
  .strict();

const toolRelationsSchema = z.object({ alternatives: toolAlternativesSchema.optional() }).strict();

export const capturedAssetSchema = z.object({
  path: z.string().regex(/^[a-z0-9][a-z0-9._/-]*$/),
  format: z.string().min(1),
  mimeType: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  bytes: z.number().int().positive(),
  sourceUrl: z
    .url({ protocol: /^https?$/ })
    .or(z.string().startsWith('data:image'))
    .optional(),
});

export const assetCaptureSchema = z
  .object({
    captureId: z.string().regex(/^[a-z0-9-]+$/),
    status: z.enum(['complete', 'partial', 'failed']),
    exitCode: z.number().int().min(0),
    url: z.url({ protocol: /^https?$/ }),
    finalUrl: z.url({ protocol: /^https?$/ }).nullable(),
    capturedAt: z.union([z.iso.datetime(), z.date().transform((value) => value.toISOString())]),
    cli: z
      .object({
        package: z.literal('@junpenn/screenshot-cli'),
        version: z.literal('0.1.2'),
        command: z.enum(['capture', 'screenshot', 'favicon']),
        params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
      })
      .optional(),
    manual: z
      .object({
        provider: z.literal('cua'),
        browser: z.string().min(1),
        note: z.string().min(1),
      })
      .optional(),
    screenshot: capturedAssetSchema.optional(),
    favicon: capturedAssetSchema.optional(),
    errors: z.array(z.object({ artifact: z.string().optional(), message: z.string().min(1) })),
    visualReview: z.object({ status: z.literal('pending'), note: z.string().min(1) }),
  })
  .refine((capture) => Boolean(capture.cli) !== Boolean(capture.manual), {
    message: 'Asset capture requires exactly one provenance record: cli or manual',
  });

export const toolSharedSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    website: z.url({ protocol: /^https?$/ }),
    category: z.string().min(1),
    factGroups: z.array(toolFactGroupSchema).min(1).optional(),
    facts: z.array(toolFactSchema).min(1),
    pricingPlans: z.array(toolPricingPlanSchema).default([]),
    relations: toolRelationsSchema.optional(),
    editorialNotes: z.array(editorialNoteSchema).optional(),
    workflow: z.object({
      status: z.enum(['candidate', 'rejected', 'approved', 'published']),
      revision: z.number().int().positive(),
      rejectionReason: z.string().min(1).optional(),
    }),
    assets: z.object({ candidate: assetCaptureSchema.optional(), approved: assetCaptureSchema.optional() }).optional(),
    review: approvalRecordSchema.optional(),
    publishedAt: z.union([z.iso.datetime(), z.date().transform((value) => value.toISOString())]).optional(),
  })
  .superRefine((tool, context) => {
    const pricingPlanIds = new Set<string>();
    tool.pricingPlans.forEach((plan, index) => {
      if (pricingPlanIds.has(plan.id))
        context.addIssue({
          code: 'custom',
          path: ['pricingPlans', index, 'id'],
          message: `Duplicate pricing plan ID "${plan.id}"`,
        });
      pricingPlanIds.add(plan.id);
    });

    const structured =
      tool.factGroups !== undefined || tool.facts.some((fact) => fact.id !== undefined || fact.groupId !== undefined);
    if (!structured) return;

    if (!tool.factGroups) {
      context.addIssue({ code: 'custom', path: ['factGroups'], message: 'Structured facts require factGroups' });
      return;
    }

    const groupIds = new Set<string>();
    tool.factGroups.forEach((group, index) => {
      if (groupIds.has(group.id))
        context.addIssue({
          code: 'custom',
          path: ['factGroups', index, 'id'],
          message: `Duplicate fact group ID "${group.id}"`,
        });
      groupIds.add(group.id);
    });

    const factIds = new Set<string>();
    tool.facts.forEach((fact, index) => {
      if (!fact.id)
        context.addIssue({
          code: 'custom',
          path: ['facts', index, 'id'],
          message: 'Structured fact requires a stable ID',
        });
      else if (factIds.has(fact.id))
        context.addIssue({ code: 'custom', path: ['facts', index, 'id'], message: `Duplicate fact ID "${fact.id}"` });
      else factIds.add(fact.id);

      if (!fact.groupId)
        context.addIssue({
          code: 'custom',
          path: ['facts', index, 'groupId'],
          message: 'Structured fact requires a group ID',
        });
      else if (!groupIds.has(fact.groupId))
        context.addIssue({
          code: 'custom',
          path: ['facts', index, 'groupId'],
          message: `Unknown fact group ID "${fact.groupId}"`,
        });
    });
  });

export function validateToolAlternativeReferences(
  id: string,
  shared: z.infer<typeof toolSharedSchema>,
  availableToolIds: Set<string>,
) {
  const control = shared.relations?.alternatives;
  const unique = (values: string[], kind: 'explicit' | 'pinned') => {
    const seen = new Set<string>();
    for (const toolId of values) {
      if (seen.has(toolId)) throw new Error(`Tool ${id} contains a duplicate ${kind} Alternative reference: ${toolId}`);
      seen.add(toolId);
    }
  };
  unique(control?.explicitToolIds ?? [], 'explicit');
  unique(control?.pinnedToolIds ?? [], 'pinned');
  const referenced = new Set([...(control?.explicitToolIds ?? []), ...(control?.pinnedToolIds ?? [])]);
  for (const toolId of referenced) {
    if (toolId === id) throw new Error(`Tool ${id} cannot reference itself as an Alternative`);
    if (!availableToolIds.has(toolId))
      throw new Error(`Tool ${id} references Alternative that is not display eligible: ${toolId}`);
  }
}

export const toolLocaleSchema = z
  .object({
    locale: z.literal('en'),
    name: z.string().min(1),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    summary: z.string().min(1),
    factGroups: z.array(localizedToolFactGroupSchema).min(1).optional(),
    factLabels: z.array(localizedToolFactLabelSchema).min(1).optional(),
    pricingPlans: z.array(localizedToolPricingPlanSchema).default([]),
    faq: z.array(toolFaqSchema).min(1).optional(),
  })
  .superRefine((tool, context) => {
    for (const [field, items] of [
      ['factGroups', tool.factGroups],
      ['factLabels', tool.factLabels],
      ['pricingPlans', tool.pricingPlans],
      ['faq', tool.faq],
    ] as const) {
      const ids = new Set<string>();
      items?.forEach((item, index) => {
        if (ids.has(item.id))
          context.addIssue({
            code: 'custom',
            path: [field, index, 'id'],
            message: `Duplicate ${field} ID "${item.id}"`,
          });
        ids.add(item.id);
      });
    }
  });

export const toolPageContentSchema = z
  .object({
    shared: toolSharedSchema,
    locale: toolLocaleSchema,
  })
  .superRefine(({ shared, locale }, context) => {
    const sharedGroups = new Set(shared.factGroups?.map((group) => group.id) ?? []);
    const sharedFacts = new Set(shared.facts.flatMap((fact) => (fact.id ? [fact.id] : [])));
    const localizedGroups = new Set(locale.factGroups?.map((group) => group.id) ?? []);
    const localizedFacts = new Set(locale.factLabels?.map((fact) => fact.id) ?? []);
    const sharedPricingPlans = new Set(shared.pricingPlans.map((plan) => plan.id));
    const localizedPricingPlans = new Set(locale.pricingPlans.map((plan) => plan.id));

    if (shared.factGroups) {
      for (const groupId of sharedGroups) {
        if (!localizedGroups.has(groupId))
          context.addIssue({
            code: 'custom',
            path: ['locale', 'factGroups'],
            message: `Missing localized label for fact group ID "${groupId}"`,
          });
      }
      for (const groupId of localizedGroups) {
        if (!sharedGroups.has(groupId))
          context.addIssue({
            code: 'custom',
            path: ['locale', 'factGroups'],
            message: `Localized label references unknown fact group ID "${groupId}"`,
          });
      }
      for (const factId of sharedFacts) {
        if (!localizedFacts.has(factId))
          context.addIssue({
            code: 'custom',
            path: ['locale', 'factLabels'],
            message: `Missing localized label for fact ID "${factId}"`,
          });
      }
      for (const factId of localizedFacts) {
        if (!sharedFacts.has(factId))
          context.addIssue({
            code: 'custom',
            path: ['locale', 'factLabels'],
            message: `Localized label references unknown fact ID "${factId}"`,
          });
      }
    } else if (locale.factGroups || locale.factLabels) {
      context.addIssue({
        code: 'custom',
        path: ['locale'],
        message: 'Localized fact structure requires structured shared facts',
      });
    }

    for (const planId of sharedPricingPlans) {
      if (!localizedPricingPlans.has(planId))
        context.addIssue({
          code: 'custom',
          path: ['locale', 'pricingPlans'],
          message: `Missing localized content for pricing plan ID "${planId}"`,
        });
    }
    for (const planId of localizedPricingPlans) {
      if (!sharedPricingPlans.has(planId))
        context.addIssue({
          code: 'custom',
          path: ['locale', 'pricingPlans'],
          message: `Localized pricing plan references unknown ID "${planId}"`,
        });
    }
    if (
      shared.pricingPlans.length === locale.pricingPlans.length &&
      shared.pricingPlans.some((plan, index) => plan.id !== locale.pricingPlans[index]?.id)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['locale', 'pricingPlans'],
        message: 'Localized pricing plan order must match shared pricing plan order',
      });
    }

    locale.faq?.forEach((faq, faqIndex) => {
      faq.factIds?.forEach((factId, factIndex) => {
        if (!sharedFacts.has(factId))
          context.addIssue({
            code: 'custom',
            path: ['locale', 'faq', faqIndex, 'factIds', factIndex],
            message: `FAQ "${faq.id}" references unknown fact ID "${factId}"`,
          });
      });
    });
  });

export const newToolInputSchema = z
  .object({
    locale: z.literal('en').default('en'),
    website: z.url({ protocol: /^https?$/ }),
    category: z.string().min(1),
    name: z.string().min(1),
    slug: contentIdSchema.optional(),
    summary: z.string().min(1),
    factGroups: z.array(editorToolFactGroupSchema).min(1).optional(),
    facts: z.array(toolFactSchema).min(1),
    factLabels: z.array(localizedToolFactLabelSchema).min(1).optional(),
    faq: z.array(toolFaqSchema).min(1).optional(),
    pricingPlans: z.array(editorToolPricingPlanSchema).default([]),
    relations: toolRelationsSchema.optional(),
  })
  .strict();

const toolSharedPatchSchema = z
  .object({
    website: z.url({ protocol: /^https?$/ }).optional(),
    category: z.string().min(1).optional(),
    factGroups: z.array(toolFactGroupSchema).min(1).optional(),
    facts: z.array(toolFactSchema).min(1).optional(),
    pricingPlans: z.array(toolPricingPlanSchema).optional(),
    relations: toolRelationsSchema.optional(),
    editorialNotes: z.array(editorialNoteSchema).optional(),
  })
  .strict();

const toolLocalePatchSchema = z
  .object({
    locale: z.literal('en').optional(),
    name: z.string().min(1).optional(),
    slug: contentIdSchema.optional(),
    summary: z.string().min(1).optional(),
    factGroups: z.array(localizedToolFactGroupSchema).min(1).optional(),
    factLabels: z.array(localizedToolFactLabelSchema).min(1).optional(),
    pricingPlans: z.array(localizedToolPricingPlanSchema).optional(),
    faq: z.array(toolFaqSchema).min(1).optional(),
  })
  .strict();

export const reviseToolInputSchema = z
  .object({
    shared: toolSharedPatchSchema.optional(),
    locale: toolLocalePatchSchema.optional(),
  })
  .strict()
  .refine((value) => value.shared !== undefined || value.locale !== undefined, {
    message: 'Tool revision requires shared or locale changes',
  });
