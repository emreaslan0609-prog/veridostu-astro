# Unified structured scenario rendering

Status: accepted. Supersedes `2026-09-13-independent-scenario-pages.md` for the production content path.

Scenario identity, categories, Tool references, cover selection, workflow and publication state remain in `_shared.yml`. English URL, SEO metadata, visual Hero copy and ordered body blocks live in `en.yml`. Every Scenario declares `format: structured`; the production collection accepts no legacy Astro or MDX content format.

The body is an ordered union of registered blocks. Every block has a stable `id` and may have a visible `title`, a `navLabel`, and a type-specific controlled `variant`. A `navLabel` opts that existing block into the page navigation, so navigation, reading and keyboard order all follow the body order without a second section list. Hero calls to action must target an existing block ID. The renderer selects only by block type and controlled variant; Scenario IDs are not rendering inputs.

The first production benchmark is the meeting-notes Scenario. Its complete Hero, decision guide, comparison, Tool details, workflow, Example, Template, FAQ and related-content controls travel from the Content Collection through the shared renderer to the formal `/scenarios/` route.

RichText is processed Markdown data rather than executable page code. Template records own their body, helper text, copy labels and related checklist; generic client behavior is supplied by the registered renderer. New visual or interactive forms require a developer to add a reusable block and a finite variant before content can select it.

## Compatibility removal

The independent-page dispatcher, `LegacyFallback`, Astro/MDX content formats and migration-only block aliases were removed after all of the following became true:

- every production Scenario locale validates as `format: structured` and renders through the unified entry;
- the meeting-notes benchmark has equivalent Hero, navigation, sections, anchors, responsive behavior and accessibility from structured content;
- the content Skill creates and revises the same structured contract and reports invalid blocks and references before saving;
- formal route, search, sitemap, static build and representative browser checks pass without an independent Scenario body;
- repository search confirms no production caller depends on the compatibility path.

Historical ADRs and review evidence remain as records after their implementation paths are removed.
