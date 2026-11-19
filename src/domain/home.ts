import { z } from 'zod';

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const homeInputSchema = z.object({
  hero: z.object({ eyebrow: z.string().min(1), title: z.string().min(1), summary: z.string().min(1) }),
  featuredScenarioIds: z.array(slugSchema),
  categories: z.array(
    z.object({
      primary: z.string().min(1),
      description: z.string().min(1),
      seo: z.enum(['index', 'noindex']),
      secondary: z.array(z.object({ name: z.string().min(1), description: z.string().min(1) })).min(1),
    }),
  ),
});

export const homeLocaleSchema = homeInputSchema.extend({
  locale: z.literal('en'),
  revision: z.number().int().positive(),
  status: z.enum(['candidate', 'approved']),
  approvedRevision: z.number().int().positive().optional(),
});
