# Canonical Scenario title

Status: accepted.

Each Scenario has one canonical reader-facing `title`. Cards, breadcrumbs, document metadata, and structured data use that value. `seo` retains only `description`; it does not carry an independent title.

Directory cards present two levels without introducing another authored title: the Hero's single highlighted part is the Scenario Name and serves as the card heading, while the complete canonical `title` remains visible directly below it as the content title and remains the Pagefind title. The card may show the referenced Tool icons between those two levels. This replaces the generic “N tools compared” footer without changing the canonical title or adding a locale field.

The Hero may split the canonical title into styled parts, but their text must concatenate exactly to `title` and exactly one meaningful part is highlighted. This keeps visual emphasis without creating a second editorial title.

Before authoring, production selects one of the eight English title candidates registered on the source catalog record and locks its variant, `title_style`, and `year_strategy` in the local Scenario production state. Counts in a selected title must equal the validated Tool target. Year-bearing and year-free titles must comply with the catalog strategy; production does not invent a ninth template.

The existing published Scenarios are migrated to their first registered English candidate. Future title changes require selecting and validating another registered candidate rather than independently editing the card, Hero, or metadata title.
