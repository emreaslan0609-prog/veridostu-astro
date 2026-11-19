import { execFileSync } from 'node:child_process';
import test from 'node:test';

const project = new URL('..', import.meta.url).pathname;

test('new ImageGen covers require complete v2 prompt and human-presence audit provenance', () => {
  const source = String.raw`
    import { coverProvenanceSchema, importedCoverInputSchema } from './src/domain/scenario';

    const legacy = {
      kind: 'generated',
      generator: 'OpenAI ImageGen',
      theme: 'A checked task artifact in a bright workspace',
      createdAt: '2026-09-17T08:00:00.000Z',
    };
    const imported = {
      path: '/tmp/cover.webp',
      width: 1254,
      height: 1254,
      alt: 'A task artifact in a bright workspace.',
      provenance: legacy,
    };
    const inspection = {
      status: 'passed',
      checkedAt: '2026-09-17T08:01:00.000Z',
      attempt: 1,
      notes: 'No people or human fragments are visible; required crops remain clear.',
    };
    const expectFailure = (schema, value, pattern) => {
      const result = schema.safeParse(value);
      if (result.success || !pattern.test(result.error.message))
        throw new Error('Expected validation failure: ' + pattern + '\n' + (result.success ? '' : result.error.message));
    };

    coverProvenanceSchema.parse(legacy);
    expectFailure(importedCoverInputSchema, imported, /scenario-cover-v2/);
    expectFailure(
      coverProvenanceSchema,
      { ...legacy, promptVersion: 'scenario-cover-v2' },
      /must be stored together/,
    );

    const noHuman = {
      ...legacy,
      promptVersion: 'scenario-cover-v2',
      humanPresence: 'none',
      finalPrompt: 'A complete object-led editorial ImageGen prompt with explicit no-human exclusions.',
      visualInspection: inspection,
    };
    importedCoverInputSchema.parse({ ...imported, provenance: noHuman });
    expectFailure(
      importedCoverInputSchema,
      { ...imported, provenance: { ...noHuman, humanExceptionReason: 'Not needed.' } },
      /cannot declare a human exception reason/,
    );

    const exception = { ...noHuman, humanPresence: 'contextual-exception' };
    expectFailure(
      importedCoverInputSchema,
      { ...imported, provenance: exception },
      /requires a concrete reason/,
    );
    importedCoverInputSchema.parse({
      ...imported,
      provenance: {
        ...exception,
        humanExceptionReason: 'The task is live interpersonal coaching, and removing both participants would misrepresent the interaction being compared.',
      },
    });
  `;
  execFileSync('node_modules/.bin/tsx', ['--eval', source], { cwd: project, stdio: 'pipe' });
});
