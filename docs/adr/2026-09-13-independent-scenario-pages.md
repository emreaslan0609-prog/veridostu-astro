# Independent Astro scenario pages

Status: superseded for the production content path by `2026-09-14-structured-scenario-rendering.md`. Retained as migration history.

Each scenario owns `src/scenario-pages/<stable-id>.astro`: markup, section order and optional scoped styles/scripts. Shared chrome lives in `ScenarioPageLayout.astro`. The dynamic route remains a publication gate and dispatcher, not the body template; URLs, category membership, tool references, SEO and candidate isolation stay unchanged.

Legacy YML remains the current structured content source for 13 pages. Those pages explicitly select their blocks by ID; authors can replace any section with custom Astro markup. The former MDX pilot now stores metadata/widgets in `en.yml` with `format: astro`; its body exists only in its Astro page. The previous MDX file is archived internally. MDX dependencies remain temporarily for existing CLI/tests, not current page rendering.

LegacyFallback supports unmigrated external content fixtures/new legacy candidates only. Every current repository scenario must have an independent page. Do not silently regenerate or overwrite custom pages when editing data.

Astro source is trusted developer code, not sandboxed editorial content. Changes through the content skill must use the code-change path: inspect the scenario page, preserve shared tool references, run Astro checks/builds, check generated routes/anchors and visually review desktop/mobile before claiming visual acceptance. Content approval does not authorize deployment or Git operations.
