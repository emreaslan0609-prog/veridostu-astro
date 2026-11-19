# Simple content publication lifecycle

Status: accepted.

Tool and Scenario records use one canonical YML representation. Creating or revising content produces a `candidate` revision; approval binds review and SEO decisions to that exact revision; publishing moves it to `published`.

Unpublishing moves a `published` record back to `approved`, removes `publishedAt`, and preserves its revision and approval. The same approved revision can be published again. Editing an approved or published record increments the revision, returns it to `candidate`, and clears stale approval and publication metadata.

The content workflow does not create immutable revision directories, change manifests, or restore commands. Git history is the only mechanism for comparing and recovering previous content. Static release artifacts may remain immutable for deployment integrity; they are not content-history storage.
