# Performance and SEO measurements

The [homepage measurement data](homepage-lighthouse.json) records a local Lighthouse audit on 2026-11-19. The target was the Astro production preview at `http://127.0.0.1:4321/`, using the bundled content and images. The JSON records the final mobile and desktop runs, measured sequentially after optimization with Lighthouse 13.5.0 and headless Chrome. Mobile used Lighthouse defaults; desktop used `--preset=desktop`. Both used simulated throttling. Exact browser, viewport, throttling settings and timestamps are in the JSON file.

These measurements cover the homepage only. They do not include production hosting latency or represent real-user data. A single run can vary with local machine load. No INP or real-user Core Web Vitals pass is claimed.

[PageSpeed Insights uses Lighthouse for its lab diagnostics and CrUX for real-user data](https://developers.google.com/speed/docs/insights/v5/about). The hosted PageSpeed API returned a daily-quota error during this measurement, so no hosted PSI result is reported. To measure a deployed copy, submit its public URL to [PageSpeed Insights](https://pagespeed.web.dev/).

## Reproduce

Install the project dependencies, then build and start the production preview:

```sh
bun run build
bun run preview --host 127.0.0.1 --port 4321
```

With Chrome installed, run these commands sequentially in another terminal. Lighthouse is pinned to the version used for this measurement; it is not an application dependency.

```sh
bunx lighthouse@13.5.0 http://127.0.0.1:4321/ --chrome-flags='--headless' --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=/tmp/aigotools-lighthouse-mobile.json
bunx lighthouse@13.5.0 http://127.0.0.1:4321/ --chrome-flags='--headless' --preset=desktop --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=/tmp/aigotools-lighthouse-desktop.json
bun run lint:seo
```

## Reading the results

Scores are out of 100. FCP, LCP and Speed Index are shown in seconds; TBT is in milliseconds; CLS is unitless. The JSON preserves the underlying numeric measurements and failed binary audits.

The recorded mobile and desktop runs scored 100 in performance, accessibility, best practices and SEO. Scores can vary across runs and deployments.

The implementation generates responsive AVIF card thumbnails and small WebP tool icons while preserving the original assets. It preloads the responsive first card cover and loads it eagerly, defers the decorative hero image, removes the decorative font preload, and inlines build-time CSS to avoid render-blocking stylesheet requests. Intercepted detail navigation loads and deduplicates inline styles. The homepage search shortcut uses the muted-text token, and rotating headline text keeps full contrast during its movement.

The project SEO check passed for 289 pages and skipped 259 redirect pages. This is separate from Lighthouse's homepage SEO score. Neither check establishes search ranking or verifies every aspect of SEO.
