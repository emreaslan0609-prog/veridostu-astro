import { z } from 'zod';

const sourceRecordId = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const catalogSchema = z.looseObject({
  categories: z.array(z.looseObject({ name: z.string().min(1), subcategories: z.array(z.string().min(1)) })),
  records: z.array(
    z.looseObject({
      source_record_id: sourceRecordId,
      source: z.object({ sheet: z.string().min(1), row: z.number().int().positive() }),
      phase: z.string().min(1),
      category: z.string().min(1),
      subcategory: z.string().min(1),
      scenario: z.object({ en: z.string().min(1), 'zh-CN': z.string().min(1) }),
      title_candidates: z
        .array(z.object({ variant: z.number().int().positive(), en: z.string().min(1), 'zh-CN': z.string().min(1) }))
        .min(1),
      recommended_count: z.number().int().positive(),
    }),
  ),
});

export const launchSelectionSchema = z.object({
  candidates: z
    .array(
      z.object({
        sourceRecordId,
        rationale: z.string().min(10),
        riskDisposition: z.enum(['general', 'education', 'information']),
      }),
    )
    .min(1),
});

export const taxonomyChangeSchema = z.discriminatedUnion('operation', [
  z.object({
    operation: z.literal('move-scenario'),
    sourceRecordId,
    toCategory: z.string().min(1),
    toSubcategory: z.string().min(1),
  }),
  z.object({ operation: z.literal('delete-scenario'), sourceRecordId, rationale: z.string().min(10) }),
  z.object({
    operation: z.literal('merge-scenarios'),
    sourceRecordIds: z.array(sourceRecordId).min(2),
    targetSourceRecordId: sourceRecordId,
    rationale: z.string().min(10),
  }),
]);
