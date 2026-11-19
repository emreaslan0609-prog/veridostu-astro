# Tool pricing plans

Status: accepted.

Tool pricing uses an ordered `pricingPlans[]` collection rather than one representative price. A Tool can expose several plans with different prices, billing terms, limits and audiences; reducing them to one number hides information that changes the user's decision.

Each plan has a stable ID. Price state, numeric value, billing period, official source and verification date live in the shared Tool record. Reader-facing plan name, description, billing note and decision-relevant highlights live in the locale record. The shared and localized arrays must reference the same plan IDs, and the combined page validator rejects missing, unknown or duplicate IDs.

A price is explicitly `free`, `known`, `custom` or `unknown`. Known prices require an amount, currency and billing period. Region-dependent or inaccessible prices remain unknown instead of being inferred. Content records include only the limits and capabilities needed to distinguish plans, not the provider's complete marketing feature matrix.

Tool pages render pricing immediately after Features and before Limits. Records without verified public plan data use an empty array and show an unverified-price fallback. The former single `pricing` field is not part of the canonical contract; Git history preserves its earlier values.
