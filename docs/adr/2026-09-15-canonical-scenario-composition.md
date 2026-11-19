# Canonical Scenario composition

Status: accepted. Extends `2026-09-14-structured-scenario-rendering.md`.

All production Scenario pages use the presentation established by `productivity-meeting-notes`. A category or Scenario ID does not select a renderer. The shared page renders the choice, comparison and Tool-detail sequence with the meeting-notes composition whenever those registered blocks are present.

New Scenarios use the benchmark's ordered content shape: a before/after Example, grouped QuickPicks, a decision ComparisonTable with views, showcase ToolDetails backed by Scenario Recommendations, editorial Steps, a review Template with checklist, flat FAQ, and optional related Scenario cards. Copy, evidence, Tool count, comparison dimensions and workflow details remain specific to the task.

Existing structured records with item-based QuickPicks or ToolDetails remain readable while they are migrated. The renderer normalizes those compatibility shapes into the canonical visual composition. They are not valid examples for future authoring.

This removes the previous all-or-nothing variant gate where the same `ComparisonTable: decision` block could render differently because a neighboring QuickPicks block used another variant. Presentation is now consistent across production Scenario routes.
