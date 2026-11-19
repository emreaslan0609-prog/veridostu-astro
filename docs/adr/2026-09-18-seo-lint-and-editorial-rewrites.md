# SEO lint and editorial rewrites

Status: accepted.

Production SEO uses one rendered-output lint with no legacy baseline or second rule set. The lint is read-only: it may fail with the route, current value, and measured length, but it must not truncate, append, or rewrite a page title.

Rendered titles longer than 65 Unicode characters fail the gate. Remediation belongs to the model-assisted content workflow, where the title can be rewritten with the page intent, registered Scenario title candidates, Hero text, metadata, and structured data considered together. The result must then pass the same deterministic lint. CI does not silently accept or mutate a title because a model is unavailable.

The lint may enforce deterministic GEO signals visible in the build, including crawler access, indexability, canonical URLs, language, heading structure, JSON-LD types and provenance fields, social metadata, sitemap membership, `llms.txt`, trust links, image alt text, and metadata lengths. Subjective claims such as answer quality, citation strength, statistical density, authority, and genuine usefulness remain model/editorial review concerns rather than hard-coded scores.
