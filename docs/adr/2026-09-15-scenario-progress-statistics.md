# Scenario progress statistics

Status: accepted.

Scenario progress is measured against the immutable planning catalog. A catalog record counts as complete only when a local Scenario explicitly links to it through `sourceRecordId` and has workflow status `published`. Every other catalog record counts as unfinished.

The next candidate is computed independently for each primary category. Existing candidate or approved work comes first, followed by the saved proposal order, then remaining records ordered by P1 before P2 and by source row. Rejected records are excluded from next-candidate selection but remain unfinished.

The statistics branch is read-only. It does not infer identity from titles or categories, change content state, approve proposals, or publish content.
