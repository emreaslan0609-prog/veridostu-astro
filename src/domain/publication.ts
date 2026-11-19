import { z } from 'zod';

export const seoDecisionSchema = z.object({
  status: z.enum(['index', 'noindex', 'pending']),
  rationale: z.string().min(1),
});
export const approvalInputSchema = z.object({
  revision: z.number().int().positive(),
  seo: seoDecisionSchema,
  independentValue: z.string().min(1),
});
export const approvalRecordSchema = approvalInputSchema.extend({
  approvedAt: z.union([z.iso.datetime(), z.date().transform((value) => value.toISOString())]),
});
export const batchApprovalSchema = z.object({
  items: z
    .array(
      approvalInputSchema.extend({
        kind: z.enum(['tool', 'scenario']),
        id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      }),
    )
    .min(1),
});
