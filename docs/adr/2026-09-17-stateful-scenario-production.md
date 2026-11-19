# Stateful Scenario production before authoring

Status: accepted.

New Scenario production and full Scenario rewrites use a local per-Scenario JSON checkpoint under `.local-content/scenario-production/`. The checkpoint records the selected Scenario, decided Tool count and rationale, candidate acceptance or rejection, official-research status, validated Tool records, and the authorization to begin Scenario writing. It is resumable execution state, not canonical content, and is excluded from Git.

Scenario authoring begins only after the target number of net-new Tool candidates have passed official-source research and their saved Tool profiles meet the content gate: at least six sourced Feature facts, detailed current base-plan pricing, at least six FAQ entries, and selected complete screenshot/favicon assets. Existing local Tools and candidates whose official information cannot be obtained are recorded as rejected and replaced until the target is met. Operator-pinned existing Tools are not silently replaced.

The state helper validates the actual Tool YAML and selected asset files, then records the exact authorized Tool IDs. The completed Scenario must reference that same set. This checkpoint supplements the existing schema, render, cover, review, and publication validations; it does not become a second content source or authorize publication.
