import { z } from 'zod';

const capturedAtSchema = z.union([z.iso.datetime(), z.date().transform((value) => value.toISOString())]);
export const sensitiveActionSchema = z.enum([
  'pay',
  'consume-paid-quota',
  'publish',
  'send-message',
  'delete',
  'change-account-settings',
]);

const scopeSchema = z.object({
  channel: z.enum(['browser-plugin', 'operator-submitted', 'unavailable']),
  account: z.object({ service: z.string().min(1), label: z.string().min(1), loginHandledBy: z.literal('operator') }),
  task: z.object({ objective: z.string().min(1), testDataScope: z.string().min(1) }),
  capturedAt: capturedAtSchema,
  requestedActions: z.array(sensitiveActionSchema),
  authorizations: z.array(
    z.object({
      action: sensitiveActionSchema,
      confirmedBy: z.literal('operator'),
      confirmedAt: capturedAtSchema,
      reference: z.string().min(1),
    }),
  ),
  screenshots: z.array(
    z.object({
      path: z.string().min(1),
      sourceUrl: z.url({ protocol: /^https?$/ }),
      capturedAt: capturedAtSchema,
      pageTitle: z.string().min(1),
    }),
  ),
});

const observedFields = {
  inputSummary: z.string().min(1),
  steps: z.array(z.object({ action: z.string().min(1), observation: z.string().min(1) })).min(1),
  outputSummary: z.string().min(1),
  checks: z.array(z.string().min(1)).min(1),
};

export const experienceEvidenceInputSchema = z.intersection(
  scopeSchema,
  z.discriminatedUnion('classification', [
    z.object({ classification: z.literal('task-run'), ...observedFields }),
    z.object({ classification: z.literal('interface-check'), ...observedFields }),
    z.object({ classification: z.literal('gap'), gap: z.string().min(1) }),
  ]),
);

export const storedScreenshotSchema = z.object({
  path: z.string().regex(/^[a-z0-9][a-z0-9._/-]*$/),
  sourceUrl: z.url({ protocol: /^https?$/ }),
  capturedAt: capturedAtSchema,
  pageTitle: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  format: z.string().min(1),
  bytes: z.number().int().positive(),
  visibility: z.literal('internal'),
});
