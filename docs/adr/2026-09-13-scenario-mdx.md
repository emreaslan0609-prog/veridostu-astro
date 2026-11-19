# Scenario MDX pilot

Status: superseded for the production content path by `2026-09-14-structured-scenario-rendering.md`. Retained as experiment history; MDX is no longer an accepted content format.

Use `_shared.yml` for cross-language metadata and `en.mdx` for localized frontmatter plus Markdown prose. The page owns cover, breadcrumbs and the level-two heading directory. No legacy `layout` or `blocks` in MDX. Five approved widgets supplement prose: ToolCard, ComparisonTable, Callout, FAQ and RelatedScenarios. Structured widget data belongs to the locale frontmatter. Tool facts remain in the Tool collection.

Content expressions, arbitrary imports and executable HTML are forbidden by an AST validation pass. Inert HTML, external images and sandboxed HTTPS embeds remain available. Missing component data, tools, related scenarios and local images stop compilation. This is a constrained authoring language, not a sandbox for arbitrary MDX code.

Internal review history is kept outside public content collections. Local CONTENT_PREVIEW builds expose test candidates at normal routes and to Pagefind; production still filters by workflow and defaults test material to noindex. This migration is not publication or deployment authorization.

Legacy YML scenarios continue to render during the pilot. Remove that adapter only after explicit pilot acceptance and batch migration. MDX production approval remains outside this first pilot; content create/revise/preview and cover operations support MDX.

Dependencies: @astrojs/mdx and the unified Markdown processor; @mdx-js/mdx and remark-frontmatter validate authored content in CLI. No React integration or browser MDX compiler is introduced.
